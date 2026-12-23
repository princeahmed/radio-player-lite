<?php
/**
 * Now Playing metadata engine.
 *
 * Returns one normalized track object per station, using provider adapters
 * (Icecast, Shoutcast v1/v2, AzuraCast, Radio.co, custom JSON, ICY), a cleanup
 * pipeline, per-track artwork, server-side caching with a stampede lock, and
 * track-change detection that feeds the track history.
 *
 * @since 3.0.0
 */

defined( 'ABSPATH' ) || exit();

class Radio_Player_Metadata {

	/**
	 * Set while the stream tester runs: cover lookups can take half a minute for a title
	 * no service knows, which made the check time out and report a live stream as offline.
	 *
	 * @var bool
	 */
	public static $skip_artwork_lookup = false;

	/**
	 * Registered providers: id => [ label, callback ].
	 */
	public static function providers(): array {
		$providers = [
			'azuracast' => [ 'label' => 'AzuraCast', 'callback' => [ __CLASS__, 'provider_azuracast' ] ],
			'radioco'   => [ 'label' => 'Radio.co', 'callback' => [ __CLASS__, 'provider_radioco' ] ],
			'icecast'   => [ 'label' => 'Icecast', 'callback' => [ __CLASS__, 'provider_icecast' ] ],
			'shoutcast' => [ 'label' => 'Shoutcast', 'callback' => [ __CLASS__, 'provider_shoutcast' ] ],
			'custom'    => [ 'label' => __( 'Custom JSON URL', 'radio-player' ), 'callback' => [ __CLASS__, 'provider_custom' ] ],
			'icy'       => [ 'label' => __( 'In-stream (ICY)', 'radio-player' ), 'callback' => [ __CLASS__, 'provider_icy' ] ],
		];

		/**
		 * Register additional metadata providers.
		 *
		 * Each callback receives the station array and returns a raw track array
		 * (title, artist, album, art, duration, elapsed, listeners, show, next, history) or null.
		 */
		return (array) apply_filters( 'radio_player/metadata_providers', $providers );
	}

	/**
	 * Get now playing for a station (array with at least 'stream').
	 *
	 * @param array $station Station config.
	 * @param bool  $force       Skip the cache.
	 * @param bool  $cached_only Never contact the station: answer from the cache or the last known track.
	 *
	 * @return array Normalized track.
	 */
	public static function get_now_playing( array $station, bool $force = false, bool $cached_only = false ): array {
		$stream = isset( $station['stream'] ) ? trim( (string) $station['stream'] ) : '';
		$uid    = isset( $station['uid'] ) ? (string) $station['uid'] : '';

		if ( '' === $stream || 'local' === ( $station['source_type'] ?? 'stream' ) || 'none' === ( $station['metadata_source'] ?? 'auto' ) ) {
			return self::empty_track( $uid );
		}

		$key       = md5( $uid . '|' . $stream . '|' . ( $station['metadata_source'] ?? '' ) . '|' . ( $station['metadata_url'] ?? '' ) );
		$cache_key = 'rp_np_' . $key;
		$stale_key = 'rp_np_stale_' . $key;
		$lock_key  = 'rp_np_lock_' . $key;

		$ttl = radio_player_metadata_cache_ttl();

		// Every value carries the time it was stored and is checked here, so song info never
		// outlives its window even where the site's cache doesn't expire transients reliably
		// (some object caches and database cleanup plugins). Without this a fetch that was cut
		// off could leave the lock behind and freeze a station on one song.
		if ( ! $force ) {
			$cached = self::fresh( get_transient( $cache_key ), $ttl );
			if ( null !== $cached ) {
				return $cached;
			}

			// Another request is already fetching, or the caller only wants what is known: serve the last known value.
			if ( $cached_only || null !== self::fresh( get_transient( $lock_key ), 90 ) ) {
				$stale = self::fresh( get_transient( $stale_key ), HOUR_IN_SECONDS );

				return null !== $stale ? $stale : self::empty_track( $uid );
			}
		}

		// Held for as long as a slow station can take (several providers plus artwork lookups), so
		// overlapping requests answer from the last known track instead of each starting a lookup of their own.
		set_transient( $lock_key, [ 'at' => time(), 'data' => 1 ], 90 );

		$raw   = self::fetch( $station );
		$track = self::normalize( $raw, $station );

		// Ignored track (jingle/ad/station id): keep showing the previous track.
		if ( ! empty( $track['ignored'] ) ) {
			$stale = self::fresh( get_transient( $stale_key ), HOUR_IN_SECONDS );
			// The last known track may itself be on the list (it was stored before the list changed,
			// or the stream sends nothing else): then show nothing rather than the ignored title.
			if ( is_array( $stale ) && ! empty( $stale['title'] ) && ! self::is_ignored( $stale + [ 'artist' => '', 'title' => '' ], $station ) ) {
				$stale['listeners'] = $track['listeners'] ?? ( $stale['listeners'] ?? null );
				$track              = $stale;
			} else {
				$track = self::empty_track( $uid );
			}
		}

		$track = self::detect_change( $track, $station );

		if ( ! empty( $raw['history'] ) && class_exists( 'Radio_Player_Track_History' ) && $uid && ! empty( $station['history'] ) ) {
			Radio_Player_Track_History::import_native( $uid, self::clean_history( $raw['history'], $station ) );
		}

		$track = (array) apply_filters( 'radio_player/now_playing', $track, $station );

		set_transient( $cache_key, [ 'at' => time(), 'data' => $track ], $ttl );
		set_transient( $stale_key, [ 'at' => time(), 'data' => $track ], HOUR_IN_SECONDS );
		delete_transient( $lock_key );

		return $track;
	}

	/**
	 * A stored value, or null when it is missing, in an older format, or older than $max_age seconds.
	 *
	 * @param mixed $stored  What get_transient() returned: [ 'at' => timestamp, 'data' => value ].
	 * @param int   $max_age Seconds.
	 * @return mixed|null
	 */
	private static function fresh( $stored, int $max_age ) {
		if ( ! is_array( $stored ) || ! isset( $stored['at'], $stored['data'] ) ) {
			return null;
		}

		$age = time() - (int) $stored['at'];

		return $age >= 0 && $age <= $max_age ? $stored['data'] : null;
	}

	/**
	 * Run providers in order until one returns a title.
	 */
	public static function fetch( array $station ): array {
		$source    = $station['metadata_source'] ?? 'auto';
		$providers = self::providers();
		$order     = 'auto' === $source || empty( $providers[ $source ] ) ? self::detect_order( $station ) : [ $source, 'icy' ];
		$result    = [];
		$extras    = [];

		foreach ( array_unique( $order ) as $id ) {
			if ( empty( $providers[ $id ]['callback'] ) || ! is_callable( $providers[ $id ]['callback'] ) ) {
				continue;
			}

			try {
				$data = call_user_func( $providers[ $id ]['callback'], $station );
			} catch ( \Throwable $e ) {
				$data = null;
			}

			if ( ! is_array( $data ) ) {
				continue;
			}

			$data = array_filter( $data, static function ( $v ) {
				return null !== $v && '' !== $v && [] !== $v;
			} );

			if ( ! empty( $data['title'] ) ) {
				$result           = array_merge( $extras, $data );
				$result['source'] = $id;
				break;
			}

			// Keep extra info (e.g. listeners) from a provider that had no title.
			$extras = array_merge( $data, $extras );
		}

		if ( empty( $result ) ) {
			$result = $extras;
		}

		// Nothing found from this server (for example the host blocks the
		// stream's port): let add-ons such as Radio Player Proxy look it up.
		if ( empty( $result['title'] ) && ! empty( $station['stream'] ) ) {
			$relayed = apply_filters( 'radio_player/stream_data', [], (string) $station['stream'] );

			if ( is_array( $relayed ) && ! empty( $relayed['title'] ) && is_string( $relayed['title'] ) ) {
				foreach ( [ 'title', 'artist', 'album', 'art' ] as $field ) {
					if ( ! empty( $relayed[ $field ] ) && is_string( $relayed[ $field ] ) ) {
						$result[ $field ] = $relayed[ $field ];
					}
				}
				$result['source'] = 'relay';
			}
		}

		return $result;
	}

	/**
	 * Guess the best provider order for a stream URL.
	 */
	public static function detect_order( array $station ): array {
		$url   = $station['stream'];
		$host  = strtolower( (string) wp_parse_url( $url, PHP_URL_HOST ) );
		$path  = (string) wp_parse_url( $url, PHP_URL_PATH );
		$order = [];

		if ( ! empty( $station['metadata_url'] ) ) {
			$order[] = 'custom';
		}

		if ( preg_match( '#/listen/[^/]+/#', $path ) || preg_match( '#^/radio/\d+/#', $path ) || false !== strpos( $host, 'azuracast' ) ) {
			$order[] = 'azuracast';
		}

		if ( preg_match( '/(^|\.)radio\.co$/', $host ) || preg_match( '/(^|\.)radioca\.st$/', $host ) ) {
			$order[] = 'radioco';
		}

		$type = Radio_Player_Stream_Data::instance( $url )->get_stream_type();

		if ( 'icecast' === $type ) {
			$order[] = 'icecast';
		} elseif ( 'shoutcast' === $type ) {
			$order[] = 'shoutcast';
		}

		$order[] = 'icy';

		return $order;
	}

	/*--------------------------------------------------------------
	# Providers
	--------------------------------------------------------------*/

	public static function provider_icy( array $station ): ?array {
		$data = Radio_Player_Stream_Data::instance( $station['stream'] )->fetch_stream_data( $station['stream'] );

		if ( empty( $data['title'] ) ) {
			return null;
		}

		return [
			'title'  => $data['title'],
			'artist' => $data['artist'] ?? '',
		];
	}

	public static function provider_icecast( array $station ): ?array {
		$base = self::base_url( $station['stream'] );
		$json = self::get_json( $base . '/status-json.xsl' );

		if ( empty( $json['icestats'] ) ) {
			return null;
		}

		$sources = $json['icestats']['source'] ?? [];
		if ( isset( $sources['listenurl'] ) || isset( $sources['title'] ) ) {
			$sources = [ $sources ];
		}

		if ( ! is_array( $sources ) || empty( $sources ) ) {
			return null;
		}

		$path   = rtrim( (string) wp_parse_url( $station['stream'], PHP_URL_PATH ), '/' );
		$source = null;

		foreach ( $sources as $s ) {
			$listen = rtrim( (string) wp_parse_url( $s['listenurl'] ?? '', PHP_URL_PATH ), '/' );
			if ( $listen && $listen === $path ) {
				$source = $s;
				break;
			}
		}

		if ( ! $source ) {
			if ( count( $sources ) > 1 ) {
				// Several mounts and none matched: pick the first that has a title.
				foreach ( $sources as $s ) {
					if ( ! empty( $s['title'] ) ) {
						$source = $s;
						break;
					}
				}
			} else {
				$source = $sources[0];
			}
		}

		if ( ! is_array( $source ) ) {
			return null;
		}

		$title  = isset( $source['title'] ) ? (string) $source['title'] : '';
		$artist = isset( $source['artist'] ) ? (string) $source['artist'] : '';

		return [
			'title'     => $title,
			'artist'    => $artist,
			'listeners' => isset( $source['listeners'] ) ? (int) $source['listeners'] : null,
		];
	}

	public static function provider_shoutcast( array $station ): ?array {
		$url  = $station['stream'];
		$base = self::base_url( $url );
		$sid  = 1;

		if ( preg_match( '/[?&]sid=(\d+)/', $url, $m ) || preg_match( '/stream\/(\d+)/', $url, $m ) ) {
			$sid = (int) $m[1];
		}

		// Shoutcast v2
		$json = self::get_json( $base . '/stats?sid=' . $sid . '&json=1' );

		if ( ! empty( $json ) && isset( $json['songtitle'] ) ) {
			$result = [
				'title'     => (string) $json['songtitle'],
				'listeners' => isset( $json['currentlisteners'] ) ? (int) $json['currentlisteners'] : null,
			];

			$played = self::get_json( $base . '/played?sid=' . $sid . '&type=json' );
			if ( ! empty( $played ) && isset( $played[0] ) ) {
				$result['history'] = array_map( static function ( $row ) {
					return [
						'title'     => (string) ( $row['title'] ?? '' ),
						'played_at' => isset( $row['playedat'] ) ? (int) $row['playedat'] : 0,
					];
				}, array_slice( $played, 0, 20 ) );
			}

			return $result;
		}

		// Shoutcast v1: /7.html => listeners,status,peak,max,unique,bitrate,songtitle
		$body = self::get_body( $base . '/7.html' );
		if ( $body ) {
			$body  = wp_strip_all_tags( $body );
			$parts = explode( ',', $body, 7 );
			if ( count( $parts ) === 7 ) {
				return [
					'title'     => trim( $parts[6] ),
					'listeners' => (int) $parts[0],
				];
			}
		}

		// Legacy endpoint
		$title = self::get_body( $base . '/currentsong?sid=' . $sid );
		if ( $title ) {
			return [ 'title' => trim( wp_strip_all_tags( $title ) ) ];
		}

		return null;
	}

	public static function provider_azuracast( array $station ): ?array {
		$url  = $station['stream'];
		$base = self::base_url( preg_replace( '#:\d+(/|$)#', '$1', $url ) ); // API lives on the web port
		$path = (string) wp_parse_url( $url, PHP_URL_PATH );
		$data = null;

		if ( preg_match( '#/listen/([^/]+)/#', $path, $m ) ) {
			$data = self::get_json( $base . '/api/nowplaying/' . rawurlencode( $m[1] ) );
		}

		if ( empty( $data['now_playing'] ) ) {
			$list = self::get_json( $base . '/api/nowplaying' );
			if ( isset( $list[0] ) ) {
				foreach ( $list as $item ) {
					foreach ( (array) ( $item['station']['mounts'] ?? [] ) as $mount ) {
						$mount_path = (string) wp_parse_url( $mount['url'] ?? '', PHP_URL_PATH );
						if ( $mount_path && $mount_path === $path ) {
							$data = $item;
							break 2;
						}
					}
				}

				if ( empty( $data['now_playing'] ) && count( $list ) === 1 ) {
					$data = $list[0];
				}
			}
		}

		if ( empty( $data['now_playing']['song'] ) ) {
			return null;
		}

		$song = $data['now_playing']['song'];
		$art  = $song['art'] ?? '';

		// Ignore AzuraCast's generic placeholder art.
		if ( $art && false !== strpos( $art, 'generic_song' ) ) {
			$art = '';
		}

		$show = '';
		if ( ! empty( $data['live']['is_live'] ) && ! empty( $data['live']['streamer_name'] ) ) {
			$show = $data['live']['streamer_name'];
		}

		$history = [];
		foreach ( (array) ( $data['song_history'] ?? [] ) as $row ) {
			$history[] = [
				'title'     => $row['song']['title'] ?? '',
				'artist'    => $row['song']['artist'] ?? '',
				'album'     => $row['song']['album'] ?? '',
				'art'       => ( isset( $row['song']['art'] ) && false === strpos( $row['song']['art'], 'generic_song' ) ) ? $row['song']['art'] : '',
				'played_at' => (int) ( $row['played_at'] ?? 0 ),
				'duration'  => (int) ( $row['duration'] ?? 0 ),
			];
		}

		$next = '';
		if ( ! empty( $data['playing_next']['song'] ) ) {
			$n    = $data['playing_next']['song'];
			$next = trim( ( $n['artist'] ?? '' ) . ' - ' . ( $n['title'] ?? '' ), ' -' );
		}

		return [
			'title'     => $song['title'] ?? '',
			'artist'    => $song['artist'] ?? '',
			'album'     => $song['album'] ?? '',
			'art'       => $art,
			'duration'  => (int) ( $data['now_playing']['duration'] ?? 0 ),
			'elapsed'   => (int) ( $data['now_playing']['elapsed'] ?? 0 ),
			'listeners' => isset( $data['listeners']['current'] ) ? (int) $data['listeners']['current'] : null,
			'show'      => $show,
			'next'      => $next,
			'history'   => $history,
		];
	}

	public static function provider_radioco( array $station ): ?array {
		$path = trim( (string) wp_parse_url( $station['stream'], PHP_URL_PATH ), '/' );
		$id   = '';

		foreach ( explode( '/', $path ) as $segment ) {
			if ( preg_match( '/^s[0-9a-f]{6,}$/i', $segment ) ) {
				$id = $segment;
				break;
			}
		}

		if ( ! $id ) {
			return null;
		}

		$json = self::get_json( 'https://public.radio.co/stations/' . rawurlencode( $id ) . '/status' );

		if ( empty( $json['current_track']['title'] ) ) {
			return null;
		}

		$history = [];
		foreach ( (array) ( $json['history'] ?? [] ) as $row ) {
			if ( ! empty( $row['title'] ) ) {
				$history[] = [ 'title' => $row['title'], 'played_at' => 0 ];
			}
		}

		return [
			'title'   => $json['current_track']['title'],
			'art'     => $json['current_track']['artwork_url_large'] ?? ( $json['current_track']['artwork_url'] ?? '' ),
			'history' => $history,
		];
	}

	public static function provider_custom( array $station ): ?array {
		$url = $station['metadata_url'] ?? '';

		if ( ! $url ) {
			return null;
		}

		$json = self::get_json( $url );

		if ( empty( $json ) ) {
			return null;
		}

		$path = static function ( $key, $default ) use ( $station, $json ) {
			$p = trim( (string) ( $station[ $key ] ?? '' ) );

			return self::get_path( $json, '' !== $p ? $p : $default );
		};

		$listeners = $path( 'metadata_listeners_path', 'listeners' );

		return [
			'title'     => (string) $path( 'metadata_title_path', 'title' ),
			'artist'    => (string) $path( 'metadata_artist_path', 'artist' ),
			'art'       => (string) $path( 'metadata_art_path', 'art' ),
			'album'     => (string) $path( 'metadata_album_path', 'album' ),
			'listeners' => is_numeric( $listeners ) ? (int) $listeners : null,
		];
	}

	/**
	 * Check a station's Custom JSON URL for the player builder: what was read, or why not.
	 *
	 * @return array { ok, error, title, artist, art, album, listeners, keys }
	 */
	public static function test_custom( array $station ): array {
		$url    = trim( (string) ( $station['metadata_url'] ?? '' ) );
		$report = [ 'ok' => false, 'error' => '', 'keys' => [] ];

		if ( '' === $url ) {
			$report['error'] = __( 'Enter the URL of your JSON file first.', 'radio-player' );
			return $report;
		}

		if ( ! Radio_Player_Safe_HTTP::is_safe_url( $url ) ) {
			$report['error'] = __( 'This URL can’t be used: it must be a public http(s) address that resolves on the internet. Addresses that point to this server’s private or local network are blocked for security.', 'radio-player' );
			return $report;
		}

		$body = self::get_body( $url );

		if ( false === $body ) {
			$status = Radio_Player_Safe_HTTP::$last_status;

			switch ( Radio_Player_Safe_HTTP::$last_error ) {
				case 'redirects':
					$report['error'] = __( 'The URL redirects too many times. Use the final address of the file.', 'radio-player' );
					break;
				case 'too_large':
					$report['error'] = __( 'The file is larger than 1 MB. Send only the current song.', 'radio-player' );
					break;
				case 'status':
					/* translators: %d: HTTP status code */
					$report['error'] = sprintf( __( 'The server answered with HTTP %d instead of the file. Check that the URL opens in a browser.', 'radio-player' ), $status );
					break;
				default:
					$report['error'] = __( 'The URL could not be reached from your server (timeout or connection error).', 'radio-player' );
			}

			return $report;
		}

		$json = json_decode( self::clean_json( (string) $body ), true );

		if ( ! is_array( $json ) ) {
			/* translators: %s: the first characters of the response */
			$report['error'] = sprintf( __( 'The URL doesn’t return valid JSON. It starts with: %s', 'radio-player' ), mb_substr( trim( preg_replace( '/\s+/', ' ', wp_strip_all_tags( (string) $body ) ) ), 0, 80 ) );
			return $report;
		}

		$report['keys'] = array_slice( array_map( 'strval', array_keys( $json ) ), 0, 15 );

		$data = self::provider_custom( $station ) ?: [];
		foreach ( [ 'title', 'artist', 'art', 'album', 'listeners' ] as $field ) {
			$report[ $field ] = isset( $data[ $field ] ) && '' !== $data[ $field ] ? $data[ $field ] : '';
		}

		if ( '' === $report['title'] ) {
			$path = trim( (string) ( $station['metadata_title_path'] ?? '' ) );
			/* translators: 1: title path, 2: list of fields found */
			$report['error'] = sprintf( __( 'No song title found at “%1$s”. Fields at the top of your JSON: %2$s. Set the Title path to the field that holds the song, e.g. now_playing.title.', 'radio-player' ), '' !== $path ? $path : 'title', implode( ', ', $report['keys'] ) ?: '—' );
			return $report;
		}

		$report['ok'] = true;

		return $report;
	}

	/*--------------------------------------------------------------
	# Normalization
	--------------------------------------------------------------*/

	public static function empty_track( string $uid = '' ): array {
		return [
			'station'    => $uid,
			'title'      => '',
			'artist'     => '',
			'album'      => '',
			'art'        => '',
			'duration'   => 0,
			'elapsed'    => 0,
			'listeners'  => null,
			'show'       => '',
			'next'       => '',
			'source'     => '',
			'track_id'   => '',
			'changed_at' => 0,
			'fetched_at' => time(),
		];
	}

	/**
	 * Clean up a raw provider result into a normalized track.
	 */
	public static function normalize( array $raw, array $station ): array {
		$track = array_merge( self::empty_track( (string) ( $station['uid'] ?? '' ) ), array_intersect_key( $raw, self::empty_track() ) );

		list( $artist, $title ) = self::split_title( (string) $track['artist'], (string) $track['title'], $station );

		$track['title']  = $title;
		$track['artist'] = $artist;
		$track['album']  = self::clean_text( (string) $track['album'] );

		if ( '' === $track['title'] ) {
			return $track;
		}

		if ( self::is_ignored( $track, $station ) ) {
			$track['ignored'] = true;

			return $track;
		}

		if ( empty( $track['art'] ) && ! self::$skip_artwork_lookup ) {
			$track['art'] = Radio_Player_Artwork::find( $track['artist'], $track['title'] );
		}

		$track['art']      = $track['art'] ? esc_url_raw( $track['art'] ) : '';
		$track['track_id'] = self::track_id( $track['artist'], $track['title'] );

		return $track;
	}

	/**
	 * Split "Artist - Title" and clean both parts.
	 *
	 * @return array [ artist, title ]
	 */
	public static function split_title( string $artist, string $title, array $station = [] ): array {
		$artist = self::clean_text( $artist );
		$title  = self::clean_text( $title );

		$separator = isset( $station['metadata_separator'] ) && '' !== $station['metadata_separator'] ? (string) $station['metadata_separator'] : ' - ';

		if ( '' === $artist && '' !== $title && false !== strpos( $title, $separator ) ) {
			list( $artist, $title ) = array_map( 'trim', explode( $separator, $title, 2 ) );
		}

		if ( ! empty( $station['metadata_swap'] ) ) {
			list( $artist, $title ) = [ $title, $artist ];
		}

		if ( '' === $title && '' !== $artist ) {
			$title  = $artist;
			$artist = '';
		}

		return [ $artist, $title ];
	}

	public static function clean_text( string $text ): string {
		if ( '' === $text ) {
			return '';
		}

		if ( function_exists( 'mb_check_encoding' ) && ! mb_check_encoding( $text, 'UTF-8' ) ) {
			$text = mb_convert_encoding( $text, 'UTF-8', 'ISO-8859-1' );
		}

		$text = html_entity_decode( $text, ENT_QUOTES | ENT_HTML5, 'UTF-8' );
		$text = wp_strip_all_tags( $text );

		$patterns = (array) apply_filters( 'radio_player/metadata_strip_patterns', [
			'/\s*\[(explicit|clean)\]/i',
			'/\s*\(\s*\d{2,3}\s*kbps\s*\)/i',
			'/\s*\[\s*\d{2,3}\s*kbps\s*\]/i',
		] );

		$text = preg_replace( $patterns, '', $text );
		$text = preg_replace( '/\s+/u', ' ', (string) $text );

		return trim( (string) $text, " \t\n\r\0\x0B-|" );
	}

	/**
	 * Jingles, ads, station IDs: global + per-station ignore lists, and titles equal to the station name.
	 */
	public static function is_ignored( array $track, array $station ): bool {
		$haystack = strtolower( trim( $track['artist'] . ' - ' . $track['title'], ' -' ) );

		$station_title = strtolower( trim( (string) ( $station['title'] ?? '' ) ) );
		if ( $station_title && ( strtolower( $track['title'] ) === $station_title || $haystack === $station_title ) ) {
			return true;
		}

		// Common ad / break markers sent by stream servers.
		$defaults = (array) apply_filters( 'radio_player/metadata_ignore_defaults', [ 'advertisement', 'adbreak', 'ad break', 'commercial break', 'spot block' ] );

		$list = implode( "\n", $defaults ) . "\n" . (string) radio_player_get_setting( 'metadataIgnore', '' ) . "\n" . (string) ( $station['metadata_ignore'] ?? '' );

		foreach ( preg_split( '/[\r\n,]+/', $list ) as $word ) {
			$word = strtolower( trim( $word ) );
			if ( '' !== $word && false !== strpos( $haystack, $word ) ) {
				return true;
			}
		}

		return false;
	}

	public static function track_id( string $artist, string $title ): string {
		$normalize = static function ( $s ) {
			$s = function_exists( 'mb_strtolower' ) ? mb_strtolower( $s ) : strtolower( $s );

			return trim( preg_replace( '/[^\p{L}\p{N}]+/u', ' ', $s ) );
		};

		return substr( md5( $normalize( $artist ) . '|' . $normalize( $title ) ), 0, 16 );
	}

	/**
	 * Detect a track change for a station; set changed_at and record history.
	 */
	private static function detect_change( array $track, array $station ): array {
		$uid = (string) ( $station['uid'] ?? '' );

		if ( empty( $track['track_id'] ) ) {
			return $track;
		}

		$option = 'radio_player_last_track_' . ( $uid ?: md5( $station['stream'] ) );
		$last   = get_transient( $option );

		if ( is_array( $last ) && ( $last['track_id'] ?? '' ) === $track['track_id'] ) {
			$track['changed_at'] = (int) $last['changed_at'];

			// History may have been switched on mid-song: log the current song once.
			if ( $uid && ! empty( $station['history'] ) && class_exists( 'Radio_Player_Track_History' ) ) {
				$flag = 'radio_player_rec_' . md5( $uid . $track['track_id'] );
				if ( ! get_transient( $flag ) ) {
					set_transient( $flag, 1, HOUR_IN_SECONDS );
					Radio_Player_Track_History::record( $uid, $track );
				}
			}

			return $track;
		}

		$track['changed_at'] = ! empty( $track['elapsed'] ) ? time() - (int) $track['elapsed'] : time();

		set_transient( $option, [ 'track_id' => $track['track_id'], 'changed_at' => $track['changed_at'] ], DAY_IN_SECONDS );

		if ( $uid && ! empty( $station['history'] ) && class_exists( 'Radio_Player_Track_History' ) ) {
			set_transient( 'radio_player_rec_' . md5( $uid . $track['track_id'] ), 1, HOUR_IN_SECONDS );
			Radio_Player_Track_History::record( $uid, $track );
		}

		do_action( 'radio_player/track_changed', $track, $station );

		return $track;
	}

	private static function clean_history( array $history, array $station ): array {
		$clean = [];

		foreach ( $history as $row ) {
			list( $artist, $title ) = self::split_title( (string) ( $row['artist'] ?? '' ), (string) ( $row['title'] ?? '' ), $station );

			if ( '' === $title ) {
				continue;
			}

			$item = [
				'title'     => $title,
				'artist'    => $artist,
				'album'     => self::clean_text( (string) ( $row['album'] ?? '' ) ),
				'art'       => (string) ( $row['art'] ?? '' ),
				'played_at' => (int) ( $row['played_at'] ?? 0 ),
				'duration'  => (int) ( $row['duration'] ?? 0 ),
			];

			if ( self::is_ignored( $item, $station ) ) {
				continue;
			}

			$item['track_id'] = self::track_id( $artist, $title );
			$clean[]          = $item;
		}

		return $clean;
	}

	/*--------------------------------------------------------------
	# Helpers
	--------------------------------------------------------------*/

	public static function base_url( string $url ): string {
		$p = wp_parse_url( $url );

		if ( empty( $p['host'] ) ) {
			return '';
		}

		return ( $p['scheme'] ?? 'http' ) . '://' . $p['host'] . ( isset( $p['port'] ) ? ':' . $p['port'] : '' );
	}

	public static function get_json( string $url ) {
		$body = self::get_body( $url );

		if ( ! $body ) {
			return [];
		}

		$data = json_decode( self::clean_json( $body ), true );

		return is_array( $data ) ? $data : [];
	}

	/**
	 * PHP scripts often send a UTF-8 byte order mark or blank lines before the JSON,
	 * which makes json_decode() fail. Strip them.
	 */
	public static function clean_json( string $body ): string {
		$body = trim( $body );

		if ( 0 === strpos( $body, "\xEF\xBB\xBF" ) ) {
			$body = trim( substr( $body, 3 ) );
		}

		return $body;
	}

	public static function get_body( string $url ) {
		if ( ! $url || ! Radio_Player_Safe_HTTP::is_safe_url( $url ) ) {
			return false;
		}

		// Follow a few redirects (http to https, www, trailing slash): each hop is checked again.
		$response = Radio_Player_Safe_HTTP::request_follow( $url, 'GET', 6, [ 'Accept: application/json, text/html;q=0.9, */*;q=0.8' ] );

		return $response ? $response['body'] : false;
	}

	/**
	 * Read a dot path (e.g. "data.now.title" or "songs.0.title") from an array.
	 */
	public static function get_path( $data, string $path ) {
		foreach ( explode( '.', $path ) as $segment ) {
			if ( is_array( $data ) && array_key_exists( $segment, $data ) ) {
				$data = $data[ $segment ];
			} else {
				return null;
			}
		}

		return is_scalar( $data ) ? $data : null;
	}
}
