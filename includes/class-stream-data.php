<?php
defined( 'ABSPATH' ) || exit();

/**
 * Radio_Player_Stream_Data
 *
 * Responsibilities:
 *  - detect stream type (shoutcast / icecast / unknown)
 *  - fetch current title/artist from shoutcast/icecast or directly from stream ICY metadata
 *  - find artwork for track
 *
 * Improvements:
 *  - 30s transient caching of full stream data
 *  - public-IP-pinned HTTP transport for all metadata requests
 *  - per-URL instance caching (multiple URLs supported)
 *  - better null/array checks and early returns
 *  - small performance and readability improvements
 */
class Radio_Player_Stream_Data {

	/** @var array<string, self> instances indexed by url */
	private static $instances = [];

	/** @var string Stream url */
	private $url;

	/** Construct with a stream URL */
	public function __construct( string $url ) {
		$this->url = $url;
	}

	/**
	 * Validate user-provided stream URLs before making server-side requests.
	 */
	public static function is_safe_stream_url( string $url ): bool {
		return Radio_Player_Safe_HTTP::is_safe_url( $url );
	}

	/**
	 * Get (and cache for 30 seconds) stream data array.
	 *
	 * @return array{title?:string,artist?:string,art?:string}
	 */
	public function get_stream_data(): array {
		if ( ! self::is_safe_stream_url( $this->url ) ) {
			return [];
		}

		// transient key per-stream URL (hashed to avoid length issues)
		$key    = 'radio_player_stream_data_' . md5( $this->url );
		$cached = get_transient( $key );

		if ( is_array( $cached ) ) {
			/**
			 * Allow external code to alter cached copy too.
			 * Still return early to avoid extra network calls.
			 */
			return (array) apply_filters( 'radio_player/stream_data', $cached, $this->url );
		}

		$stream_type = $this->get_stream_type();
		$stream_data = [];

		// Shoutcast: try /currentsong?sid=N
		if ( 'shoutcast' === $stream_type ) {
			$sid = 1;
			if ( preg_match( '/stream\/(\d+)/', $this->url, $m ) ) {
				$sid = (int) $m[1];
			}

			$shoutcast_url = $this->get_shoutcast_base_url() . "/currentsong?sid=$sid";
			$title         = $this->get_remote_response( $shoutcast_url );
			if ( $title ) {
				$stream_data['title'] = trim( wp_strip_all_tags( $title ) );
			}
		} elseif ( 'icecast' === $stream_type ) {
			$icecast_url =  $this->get_icecast_base_url() . '/status-json.xsl';
			$meta        = $this->fetch_and_decode( $icecast_url );

			if ( is_array( $meta ) && isset( $meta['icestats'] ) ) {
				$source = $meta['icestats']['source'] ?? null;
				// single source => associative; multiple => numeric array
				if ( is_array( $source ) ) {
					// single source structure
					if ( isset( $source['title'] ) && ! empty( $source['title'] ) ) {
						$stream_data['title'] = $source['title'];
					} else {
						// multiple sources: try to match listenurl
						$matched = [];
						foreach ( $source as $s ) {
							if ( isset( $s['listenurl'] ) && str_contains( $s['listenurl'], $this->url ) ) {
								$matched[] = $s;
							}
						}
						if ( ! empty( $matched ) && isset( $matched[0]['title'] ) ) {
							$stream_data['title'] = $matched[0]['title'];
						} else {
							// fallback: any source with a title
							foreach ( $source as $s ) {
								if ( ! empty( $s['title'] ) ) {
									$stream_data['title'] = $s['title'];
									break;
								}
							}
						}
					}
				}
			}
		}

		// If still empty, try ICY metadata / direct stream probing
		if ( empty( $stream_data['title'] ) ) {
			$found = $this->fetch_stream_data( $this->url );

			if ( is_array( $found ) && ! empty( $found['title'] ) ) {
				$stream_data = array_merge( $stream_data, $found );
			}
		}

		// try artwork if we have artist/title
		if ( empty( $stream_data['art'] ) ) {
			$art = $this->find_track_artwork( $stream_data['artist'] ?? '', $stream_data['title'] ?? '' );

			if ( $art ) {
				$stream_data['art'] = $art;
			}
		}

		$stream_data = (array) apply_filters( 'radio_player/stream_data', $stream_data, $this->url );

		// Store a short-lived cache to prevent frequent remote calls (30 sec)
		set_transient( $key, $stream_data, 30 );

		return $stream_data;
	}

	/**
	 * Probe a stream with cURL and parse ICY metadata (streaming read).
	 *
	 * Returns null if nothing found or not supported, or an array with 'title' and optional 'artist'.
	 *
	 * @param string $streamUrl
	 * @param int $timeout
	 *
	 * @return array|null
	 */
	public function fetch_stream_data( string $streamUrl, int $timeout = 8, int $redirects = 0 ): ?array {
		if ( empty( $streamUrl ) || ! self::is_safe_stream_url( $streamUrl ) ) {
			return null;
		}

		$metaInt        = null;
		$bytesUntilMeta = null;
		$found          = null;
		$redirect       = null;
		$status         = 0;
		$metaRemaining  = null;
		$metaBuffer     = '';
		$headerBytes    = 0;
		$bodyBytes      = 0;

		$ch = Radio_Player_Safe_HTTP::create_handle( $streamUrl, $timeout, [ 'Icy-MetaData: 1' ] );
		if ( ! $ch ) {
			return null;
		}

		// Security options and DNS pinning are owned by the shared transport.

		// Capture headers (icy-metaint)
		$headers_configured = curl_setopt( $ch, CURLOPT_HEADERFUNCTION, function ( $ch, $header ) use ( &$metaInt, &$bytesUntilMeta, &$redirect, &$status, &$headerBytes ) {
			$len = strlen( $header );
			$headerBytes += $len;
			if ( $headerBytes > 65536 ) {
				return 0;
			}
			$h   = strtolower( $header );
			if ( preg_match( '/^(?:HTTP\/\S+|ICY)\s+(\d+)/i', $header, $match ) ) {
				$status = (int) $match[1];
				$redirect = null;
				$metaInt = null;
				$bytesUntilMeta = null;
			}
			if ( stripos( $h, 'location:' ) === 0 ) {
				$redirect = trim( substr( $header, 9 ) );
			}
			if ( stripos( $h, 'icy-metaint:' ) === 0 && (int) trim( substr( $header, 12 ) ) > 0 ) {
				$metaInt        = (int) trim( substr( $header, 12 ) );
				$bytesUntilMeta = $metaInt;
			}

			return $len;
		} );

		// Stream the body and parse the first metadata block we can extract
		$body_configured = curl_setopt( $ch, CURLOPT_WRITEFUNCTION, function ( $ch, $chunk ) use ( &$metaInt, &$bytesUntilMeta, &$found, &$metaRemaining, &$metaBuffer, &$status, &$bodyBytes ) {
			$len    = strlen( $chunk );
			$offset = 0;
			$bodyBytes += $len;
			if ( $bodyBytes > 1048576 ) {
				return 0;
			}

			if ( $status < 200 || $status >= 300 ) {
				return 0;
			}

			// If server didn't send metaint, read a limited amount then give up
			if ( $metaInt === null ) {
				static $seen = 0;
				$seen += $len;
				if ( $seen > 65536 ) { // ~64KB
					return 0;
				}

				return $len;
			}

			while ( $offset < $len ) {
				$need  = $bytesUntilMeta;
				$avail = $len - $offset;

				if ( $need > 0 ) {
					$take           = min( $need, $avail );
					$offset         += $take;
					$bytesUntilMeta -= $take;
					if ( $bytesUntilMeta > 0 ) {
						continue;
					}
				}

				// Keep partial metadata blocks until the next network chunk arrives.
				if ( $metaRemaining === null ) {
					if ( $offset >= $len ) {
						break;
					}
					$metaRemaining = ord( $chunk[ $offset++ ] ) * 16;
					$metaBuffer = '';
				}

				$take = min( $metaRemaining, $len - $offset );
				$metaBuffer .= substr( $chunk, $offset, $take );
				$offset += $take;
				$metaRemaining -= $take;
				if ( $metaRemaining > 0 ) {
					continue;
				}

				if ( $metaBuffer !== '' ) {
					$raw = $metaBuffer;

					if ( preg_match( "/StreamTitle='(.*?)';/i", $raw, $m ) ) {
						$titleFull = trim( $m[1] );
						if ( $titleFull !== '' ) {
							$artist = null;
							$title  = $titleFull;
							if ( strpos( $titleFull, ' - ' ) !== false ) {
								[ $artist, $title ] = array_map( 'trim', explode( ' - ', $titleFull, 2 ) );
							}
							$found = [
								'title'  => $title ?: $titleFull,
								'artist' => $artist,
							];

							// stop cURL immediately
							return 0;
						}
					}
				}

				// reset for next metadata block
				$metaRemaining = null;
				$metaBuffer = '';
				$bytesUntilMeta = $metaInt;
			}

			return $len;
		} );

		if ( ! $headers_configured || ! $body_configured ) {
			curl_close( $ch );
			return null;
		}
		curl_exec( $ch );
		curl_close( $ch );

		// Live365's public stream URLs redirect to a CDN edge. Validate every hop
		// rather than enabling automatic redirects for arbitrary stream URLs.
		$host = strtolower( (string) wp_parse_url( $streamUrl, PHP_URL_HOST ) );
		$is_live365 = $host === 'streaming.live365.com'
			|| (bool) preg_match( '/^das-edge[a-z0-9-]+-live365-[a-z0-9-]+\.cdnstream\.com$/', $host );
		if ( $is_live365 && $redirects < 5 && in_array( $status, [ 301, 302, 303, 307, 308 ], true ) && $redirect ) {
			$target = WP_Http::make_absolute_url( $redirect, $streamUrl );
			if ( self::is_safe_stream_url( $target ) ) {
				return $this->fetch_stream_data( $target, $timeout, $redirects + 1 );
			}
		}

		return is_array( $found ) ? $found : null;
	}

	/**
	 * Compatibility wrapper using the same bounded, pinned ICY reader.
	 *
	 * @param string $stream_url
	 *
	 * @return string
	 */
	public function fetch_stream_title( string $stream_url ): string {
		$data = $this->fetch_stream_data( $stream_url, 6 );
		if ( empty( $data['title'] ) ) {
			return '';
		}
		return empty( $data['artist'] ) ? $data['title'] : $data['artist'] . ' - ' . $data['title'];
	}

	/**
	 * Try to find artwork for a track (iTunes -> MusicBrainz/CAA fallback).
	 *
	 * @param string $artist
	 * @param string $title
	 * @param int $timeout
	 *
	 * @return string|null
	 */
	public function find_track_artwork( $artist, $title, int $timeout = 6 ): ?string {
		$artist = trim( (string) $artist );
		$title  = trim( (string) $title );

		if ( $title === '' && $artist === '' ) {
			return null;
		}

		$term = trim( $artist !== '' ? "$artist $title" : $title );

		// iTunes
		$url = 'https://itunes.apple.com/search?' . http_build_query( [
				'term'    => $term,
				'entity'  => 'song',
				'limit'   => 1,
				'country' => 'US',
				'media'   => 'music',
			] );

		$json = $this->curl_get_json( $url, $timeout );
		if ( ! empty( $json['results'][0]['artworkUrl100'] ) ) {
			$art = $json['results'][0]['artworkUrl100'];
			$hi  = preg_replace( '/\/\d+x\d+bb(\.[a-z]+)(\?.*)?$/i', '/1200x1200bb$1$2', $art );

			return $hi ?: $art;
		}

		// MusicBrainz + Cover Art Archive fallback
		$mbQuery = sprintf(
			'recording:(%s)%s',
			mb_strtolower( $this->_mbq( $title ) ),
			$artist !== '' ? ' AND artist:(' . mb_strtolower( $this->_mbq( $artist ) ) . ')' : ''
		);

		$mbUrl = 'https://musicbrainz.org/ws/2/recording/?' . http_build_query( [
				'query' => $mbQuery,
				'fmt'   => 'json',
				'limit' => 1,
			] );

		$mb = $this->curl_get_json( $mbUrl, $timeout, [
			'User-Agent: SoftLab-ArtworkFetcher/1.0 (contact: your-email@example.com)',
		] );

		if ( ! empty( $mb['recordings'][0]['releases'][0]['id'] ) ) {
			$releaseId = $mb['recordings'][0]['releases'][0]['id'];
			$caa       = $this->curl_get_json( "https://coverartarchive.org/release/$releaseId", $timeout, [
				'User-Agent: SoftLab-ArtworkFetcher/1.0 (contact: your-email@example.com)',
			] );
			if ( ! empty( $caa['images'] ) && is_array( $caa['images'] ) ) {
				foreach ( $caa['images'] as $img ) {
					if ( ! empty( $img['front'] ) && ! empty( $img['image'] ) ) {
						return $img['image'];
					}
				}
				if ( ! empty( $caa['images'][0]['image'] ) ) {
					return $caa['images'][0]['image'];
				}
			}
		}

		return null;
	}

	/**
	 * Minimal cURL JSON helper.
	 *
	 * @return array
	 */
	public function curl_get_json( string $url, int $timeout = 6, array $headers = [] ): array {
		$response = Radio_Player_Safe_HTTP::request( $url, 'GET', $timeout, array_merge( [ 'Accept: application/json' ], $headers ) );
		if ( false === $response ) {
			return [];
		}
		$data = json_decode( $response['body'], true );
		return is_array( $data ) ? $data : [];
	}

	/**
	 * Escape for MusicBrainz Lucene query
	 */
	public function _mbq( string $s ): string {
		return preg_replace( '/([+\-!(){}\[\]^"~*?:\/\\\\])/', '\\\\$1', $s );
	}

	/**
	 * Fetch JSON and decode or return null.
	 *
	 * @param string $url
	 *
	 * @return array|null
	 */
	public function fetch_and_decode( string $url ): ?array {
		$response = $this->get_remote_response( $url );
		if ( $response ) {
			$decoded = json_decode( $response, true );

			return is_array( $decoded ) ? $decoded : null;
		}

		return null;
	}

	/**
	 * Use the pinned public-network transport to get a response body or false.
	 *
	 * @param string $url
	 *
	 * @return string|false
	 */
	public function get_remote_response( string $url ) {
		$response = Radio_Player_Safe_HTTP::request( $url, 'GET', 8, [ 'Accept: application/json' ] );
		return false !== $response && 200 === $response['status'] ? $response['body'] : false;
	}

	/**
	 * Detect stream type using cached per-URL transient (7d).
	 *
	 * @return string 'shoutcast'|'icecast'|'unknown'
	 */
	public function get_stream_type(): string {
		$urls = (array) get_transient( 'radio_player_stream_urls' );

		if ( isset( $urls[ $this->url ] ) ) {
			return $urls[ $this->url ];
		}

		$type = 'unknown';
		if ( $this->is_shoutcast_url() ) {
			$type = 'shoutcast';
		} elseif ( $this->is_icecast_url() ) {
			$type = 'icecast';
		}

		$urls[ $this->url ] = $type;
		set_transient( 'radio_player_stream_urls', $urls, 7 * DAY_IN_SECONDS );

		return $type;
	}

	/**
	 * Determine Shoutcast by checking server headers (uses a pinned HTTP HEAD request).
	 *
	 * @return bool
	 */
	public function is_shoutcast_url(): bool {
		if ( ! self::is_safe_stream_url( $this->url ) ) {
			return false;
		}

		try {
			$res = Radio_Player_Safe_HTTP::request( $this->url, 'HEAD', 3 );
			if ( false === $res ) {
				return false;
			}
			$headers = $res['headers'];
			if ( ! $headers ) {
				return false;
			}
			// iterate through header values looking for 'shoutcast'
			foreach ( (array) $headers as $k => $v ) {
				$values = is_array( $v ) ? $v : [ $v ];
				foreach ( $values as $val ) {
					if ( stripos( (string) $val, 'shoutcast' ) !== false ) {
						return true;
					}
				}
			}
		} catch ( Exception $e ) {
			// ignore and return false
		}

		return false;
	}

	/**
	 * Determine Icecast by checking server headers (uses a pinned HTTP HEAD request).
	 *
	 * @return bool
	 */
	public function is_icecast_url(): bool {
		if ( ! self::is_safe_stream_url( $this->url ) ) {
			return false;
		}

		try {
			$res = Radio_Player_Safe_HTTP::request( $this->url, 'HEAD', 3 );
			if ( false === $res ) {
				return false;
			}
			$headers = $res['headers'];
			if ( ! $headers ) {
				return false;
			}
			foreach ( (array) $headers as $k => $v ) {
				$values = is_array( $v ) ? $v : [ $v ];
				foreach ( $values as $val ) {
					if ( stripos( (string) $val, 'ice-audio-info' ) !== false || stripos( (string) $val, 'icecast' ) !== false ) {
						return true;
					}
				}
			}
		} catch ( Exception $e ) {
			// ignore
		}

		return false;
	}

	/**
	 * Derive shoutcast base from the URL (scheme + host + optional port).
	 *
	 * @return string|false
	 */
	public function get_shoutcast_base_url() {
		$parsed = wp_parse_url( $this->url );
		if ( empty( $parsed['scheme'] ) || empty( $parsed['host'] ) ) {
			return false;
		}
		$port = isset( $parsed['port'] ) ? ':' . $parsed['port'] : ( strpos( $this->url, '/radio' ) !== false ? ':8000' : '' );
		return $parsed['scheme'] . '://' . $parsed['host'] . $port;
	}

	/**
	 * Derive icecast base from URL.
	 *
	 * @return string
	 */
	public function get_icecast_base_url(): string {
		$parsed = wp_parse_url( $this->url );
		$scheme = $parsed['scheme'] ?? 'http';
		$host   = $parsed['host'] ?? '';
		$port   = isset( $parsed['port'] ) ? ':' . $parsed['port'] : '';

		return $scheme . '://' . $host . $port;
	}

	/**
	 * Instance accessor (per-URL cached instance).
	 *
	 * @param string $url
	 *
	 * @return self
	 */
	public static function instance( string $url ): self {
		$key = (string) $url;
		if ( empty( self::$instances[ $key ] ) ) {
			self::$instances[ $key ] = new self( $url );
		}

		return self::$instances[ $key ];
	}
}
