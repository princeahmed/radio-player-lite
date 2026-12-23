<?php
/**
 * Resolves playlist files (.pls, .m3u, .xspf, .asx) to direct stream URLs.
 *
 * HLS playlists (.m3u8) are playable directly and are never resolved.
 *
 * @since 3.0.0
 */

defined( 'ABSPATH' ) || exit();

class Radio_Player_Playlist_Resolver {

	/**
	 * Whether a URL looks like a playlist file that needs resolving.
	 */
	public static function is_playlist_url( string $url ): bool {
		$path = strtolower( (string) wp_parse_url( $url, PHP_URL_PATH ) );

		if ( '' === $path || substr( $path, -5 ) === '.m3u8' ) {
			return false;
		}

		return (bool) preg_match( '/\.(pls|m3u|xspf|asx)$/', $path );
	}

	/**
	 * Resolve a playlist URL to the first stream URL it contains.
	 *
	 * @return string|null Direct stream URL, or null when nothing was found.
	 */
	public static function resolve( string $url ): ?string {
		if ( ! self::is_playlist_url( $url ) || ! Radio_Player_Safe_HTTP::is_safe_url( $url ) ) {
			return null;
		}

		$cache_key = 'radio_player_pls_' . md5( $url );
		$cached    = get_transient( $cache_key );

		if ( is_string( $cached ) ) {
			return $cached ?: null;
		}

		$response = Radio_Player_Safe_HTTP::request( $url, 'GET', 8, [ 'Accept: */*' ] );
		$stream   = $response ? self::parse( $response['body'], $url ) : null;

		set_transient( $cache_key, (string) $stream, $stream ? DAY_IN_SECONDS : 10 * MINUTE_IN_SECONDS );

		return $stream;
	}

	/**
	 * Parse playlist contents.
	 */
	public static function parse( string $body, string $base_url = '' ): ?string {
		$body = trim( $body );

		if ( '' === $body ) {
			return null;
		}

		$candidates = [];

		// PLS: File1=http://...
		if ( preg_match_all( '/^\s*File\d+\s*=\s*(\S+)/mi', $body, $m ) ) {
			$candidates = $m[1];
		} elseif ( preg_match_all( '/<location>\s*([^<]+?)\s*<\/location>/i', $body, $m ) ) {
			// XSPF
			$candidates = $m[1];
		} elseif ( preg_match_all( '/<ref\s+href\s*=\s*["\']([^"\']+)["\']/i', $body, $m ) ) {
			// ASX
			$candidates = $m[1];
		} else {
			// M3U: first non-comment line
			foreach ( preg_split( '/\r\n|\r|\n/', $body ) as $line ) {
				$line = trim( $line );
				if ( '' !== $line && '#' !== $line[0] ) {
					$candidates[] = $line;
				}
			}
		}

		foreach ( $candidates as $candidate ) {
			$candidate = html_entity_decode( trim( $candidate ) );

			if ( $base_url && ! preg_match( '#^https?://#i', $candidate ) ) {
				$candidate = WP_Http::make_absolute_url( $candidate, $base_url );
			}

			if ( preg_match( '#^https?://#i', $candidate ) ) {
				return esc_url_raw( $candidate );
			}
		}

		return null;
	}
}
