<?php
/**
 * Track artwork lookup with a per-track cache.
 *
 * Chain: iTunes -> Deezer -> MusicBrainz / Cover Art Archive. Each track is looked up
 * once; hits are cached for 30 days, misses for 1 day.
 *
 * @since 3.0.0
 */

defined( 'ABSPATH' ) || exit();

class Radio_Player_Artwork {

	/**
	 * Find artwork for a track.
	 */
	public static function find( $artist, $title ): string {
		$artist = trim( (string) $artist );
		$title  = trim( (string) $title );

		if ( '' === $title ) {
			return '';
		}

		if ( ! radio_player_get_setting( 'artworkLookup', true ) ) {
			return '';
		}

		$key    = 'radio_player_art_' . md5( strtolower( $artist . '|' . $title ) );
		$cached = get_transient( $key );

		if ( false !== $cached ) {
			return (string) $cached;
		}

		// Avoid many parallel visitors looking up the same track.
		$lock = $key . '_lock';
		if ( get_transient( $lock ) ) {
			return '';
		}
		set_transient( $lock, 1, 20 );

		$art = self::lookup( $artist, $title );
		$art = (string) apply_filters( 'radio_player/track_artwork', $art, $artist, $title );

		set_transient( $key, $art, $art ? 30 * DAY_IN_SECONDS : DAY_IN_SECONDS );
		delete_transient( $lock );

		return $art;
	}

	private static function lookup( string $artist, string $title ): string {
		$term = trim( $artist . ' ' . $title );

		// iTunes
		$json = self::get_json( 'https://itunes.apple.com/search?' . http_build_query( [
				'term'   => $term,
				'entity' => 'song',
				'limit'  => 1,
				'media'  => 'music',
			] ) );

		if ( ! empty( $json['results'][0]['artworkUrl100'] ) ) {
			$art = $json['results'][0]['artworkUrl100'];

			return preg_replace( '/\/\d+x\d+bb(\.[a-z]+)(\?.*)?$/i', '/600x600bb$1$2', $art ) ?: $art;
		}

		// Deezer
		$query = '' !== $artist ? sprintf( 'artist:"%s" track:"%s"', $artist, $title ) : $title;
		$json  = self::get_json( 'https://api.deezer.com/search?' . http_build_query( [ 'q' => $query, 'limit' => 1 ] ) );

		if ( ! empty( $json['data'][0]['album']['cover_big'] ) ) {
			return $json['data'][0]['album']['cover_big'];
		}

		// MusicBrainz + Cover Art Archive
		$escape  = static function ( $s ) {
			return preg_replace( '/([+\-!(){}\[\]^"~*?:\/\\\\])/', '\\\\$1', $s );
		};
		$mbquery = sprintf( 'recording:(%s)%s', $escape( $title ), '' !== $artist ? ' AND artist:(' . $escape( $artist ) . ')' : '' );
		$headers = [ 'User-Agent: ' . self::user_agent() ];
		$mb      = self::get_json( 'https://musicbrainz.org/ws/2/recording/?' . http_build_query( [
				'query' => $mbquery,
				'fmt'   => 'json',
				'limit' => 1,
			] ), $headers );

		if ( ! empty( $mb['recordings'][0]['releases'][0]['id'] ) ) {
			$release = $mb['recordings'][0]['releases'][0]['id'];
			$caa     = self::get_json( 'https://coverartarchive.org/release/' . rawurlencode( $release ), $headers );

			foreach ( (array) ( $caa['images'] ?? [] ) as $img ) {
				if ( ! empty( $img['front'] ) ) {
					return $img['thumbnails']['500'] ?? $img['thumbnails']['large'] ?? $img['image'] ?? '';
				}
			}
		}

		return '';
	}

	/**
	 * MusicBrainz requires an identifying User-Agent with a contact.
	 */
	private static function user_agent(): string {
		return sprintf( 'RadioPlayer/%s ( %s )', RADIO_PLAYER_VERSION, home_url( '/' ) );
	}

	private static function get_json( string $url, array $headers = [] ): array {
		$response = Radio_Player_Safe_HTTP::request( $url, 'GET', 6, array_merge( [ 'Accept: application/json' ], $headers ) );

		if ( ! $response ) {
			return [];
		}

		$data = json_decode( $response['body'], true );

		return is_array( $data ) ? $data : [];
	}
}
