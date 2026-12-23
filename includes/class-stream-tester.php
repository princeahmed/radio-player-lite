<?php
/**
 * Stream tester: checks a stream URL and reports what the player can do with it.
 *
 * @since 3.0.0
 */

defined( 'ABSPATH' ) || exit();

class Radio_Player_Stream_Tester {

	/**
	 * Test a stream.
	 *
	 * @param array $station Station config (stream, metadata_source, ...).
	 */
	public static function test( array $station ): array {
		$url    = trim( (string) ( $station['stream'] ?? '' ) );
		$report = [
			'url'          => $url,
			'resolved'     => '',
			'reachable'    => false,
			'status'       => 0,
			'content_type' => '',
			'format'       => '',
			'bitrate'      => '',
			'name'         => '',
			'genre'        => '',
			'server'       => '',
			'server_type'  => '',
			'cors'         => false,
			'icy_metadata' => false,
			'is_hls'       => false,
			'mixed'        => false,
			'now_playing'  => null,
			'provider'     => '',
			'warnings'     => [],
			'errors'       => [],
		];

		if ( '' === $url ) {
			$report['errors'][] = __( 'Enter a stream URL.', 'radio-player' );

			return $report;
		}

		if ( ! Radio_Player_Safe_HTTP::is_safe_url( $url ) ) {
			$report['errors'][] = __( 'This URL is not allowed. Use a public http(s) stream URL.', 'radio-player' );

			return $report;
		}

		if ( Radio_Player_Playlist_Resolver::is_playlist_url( $url ) ) {
			$resolved = Radio_Player_Playlist_Resolver::resolve( $url );

			if ( ! $resolved ) {
				$report['errors'][] = __( 'This is a playlist file, but no stream URL could be found inside it.', 'radio-player' );

				return $report;
			}

			$report['resolved'] = $resolved;
			$url                = $resolved;
		}

		$report['is_hls'] = (bool) preg_match( '/\.m3u8(\?|$)/i', $url );
		$report['mixed']  = is_ssl() && 0 === stripos( $url, 'http://' );

		$headers = self::probe( $url );

		// One slow answer or dropped connection should not mark a live stream as offline: try again.
		for ( $try = 0; $try < 2 && empty( $headers['_status'] ); $try ++ ) {
			usleep( 400000 );
			$headers = self::probe( $url );
		}

		$report['status']    = $headers['_status'] ?? 0;
		$report['reachable'] = $report['status'] >= 200 && $report['status'] < 400;

		if ( ! $report['reachable'] ) {
			// No answer at all: the builder then checks the stream from the browser.
			$report['unreached'] = ! $report['status'];
			$report['errors'][] = $report['status']
				? sprintf( __( 'The server answered with HTTP %d.', 'radio-player' ), $report['status'] )
				: __( 'The stream could not be reached from your server. It may be offline, or block server requests.', 'radio-player' );
		}

		$h = static function ( $name ) use ( $headers ) {
			return isset( $headers[ $name ] ) ? trim( (string) end( $headers[ $name ] ) ) : '';
		};

		$report['content_type'] = $h( 'content-type' );
		$report['bitrate']      = $h( 'icy-br' ) ?: self::bitrate_from_audio_info( $h( 'ice-audio-info' ) );
		$report['name']         = $h( 'icy-name' );
		$report['genre']        = $h( 'icy-genre' );
		$report['server']       = $h( 'server' );
		$report['cors']         = '' !== $h( 'access-control-allow-origin' );
		$report['icy_metadata'] = '' !== $h( 'icy-metaint' );
		$report['format']       = self::format_from_type( $report['content_type'], $url );
		$report['server_type']  = Radio_Player_Stream_Data::instance( $url )->get_stream_type();

		if ( $report['reachable'] && $report['content_type'] && ! $report['is_hls'] && ! preg_match( '#^(audio|application/ogg|video/mp2t|application/octet-stream)#i', $report['content_type'] ) ) {
			$report['warnings'][] = sprintf( __( 'The URL returns "%s", which does not look like an audio stream. Check that this is the direct stream URL, not a web page.', 'radio-player' ), $report['content_type'] );
		}

		if ( $report['mixed'] ) {
			$report['warnings'][] = __( 'This is an HTTP stream on an HTTPS site. Browsers block it unless you use an HTTPS stream URL or the Proxy add-on.', 'radio-player' );
		}

		$station['stream'] = $url;
		// The check only needs the title: skip the cover lookup, and don't store the cover-less result.
		Radio_Player_Metadata::$skip_artwork_lookup = true;
		$track                                      = Radio_Player_Metadata::normalize( Radio_Player_Metadata::fetch( $station ), $station );
		Radio_Player_Metadata::$skip_artwork_lookup = false;

		$report['now_playing'] = $track;
		$report['provider']    = $track['source'] ?? '';

		if ( $report['reachable'] && empty( $track['title'] ) ) {
			$report['warnings'][] = __( 'No song metadata was found. Set a fallback title, or choose a metadata source manually.', 'radio-player' );
		}

		return $report;
	}

	/**
	 * Read the response headers of a stream (and stop after a few KB).
	 */
	private static function probe( string $url ): array {
		$headers = [];
		$status  = 0;
		$handle  = Radio_Player_Safe_HTTP::create_handle( $url, 8, [ 'Icy-MetaData: 1' ] );

		if ( ! $handle ) {
			return [];
		}

		$read = 0;
		curl_setopt( $handle, CURLOPT_HEADERFUNCTION, static function ( $ch, $line ) use ( &$headers, &$status ) {
			if ( preg_match( '/^(?:HTTP\/\S+|ICY)\s+(\d+)/i', $line, $m ) ) {
				$status  = (int) $m[1];
				$headers = [];
			} elseif ( strpos( $line, ':' ) !== false ) {
				list( $name, $value ) = explode( ':', $line, 2 );
				$headers[ strtolower( trim( $name ) ) ][] = trim( $value );
			}

			return strlen( $line );
		} );
		curl_setopt( $handle, CURLOPT_WRITEFUNCTION, static function ( $ch, $chunk ) use ( &$read ) {
			// The headers are all the check needs: stop at the first audio bytes.
			$read += strlen( $chunk );

			return 0;
		} );

		curl_exec( $handle );
		curl_close( $handle );

		$headers['_status'] = $status;

		return $headers;
	}

	private static function bitrate_from_audio_info( string $info ): string {
		if ( preg_match( '/(?:ice-)?bitrate=(\d+)/i', $info, $m ) ) {
			return $m[1];
		}

		return '';
	}

	private static function format_from_type( string $type, string $url ): string {
		$type = strtolower( $type );

		if ( preg_match( '/\.m3u8(\?|$)/i', $url ) || false !== strpos( $type, 'mpegurl' ) ) {
			return 'HLS';
		}
		if ( false !== strpos( $type, 'aac' ) || false !== strpos( $type, 'aacp' ) ) {
			return 'AAC';
		}
		if ( false !== strpos( $type, 'mpeg' ) || false !== strpos( $type, 'mp3' ) ) {
			return 'MP3';
		}
		if ( false !== strpos( $type, 'ogg' ) ) {
			return 'Ogg';
		}
		if ( false !== strpos( $type, 'opus' ) ) {
			return 'Opus';
		}
		if ( false !== strpos( $type, 'flac' ) ) {
			return 'FLAC';
		}

		return '';
	}
}
