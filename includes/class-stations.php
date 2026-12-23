<?php
/**
 * Station helpers: stable station IDs (uids), lookups and config normalization.
 *
 * @since 3.0.0
 */

defined( 'ABSPATH' ) || exit();

class Radio_Player_Stations {

	/** @var array|null uid => station (with player_id + index) */
	private static $map = null;

	/**
	 * Generate a short stable station uid.
	 */
	public static function generate_uid(): string {
		return 'st_' . strtolower( wp_generate_password( 10, false, false ) );
	}

	/**
	 * Make sure every station in a player config has a unique uid.
	 *
	 * @param array $config Player config.
	 *
	 * @return array
	 */
	public static function ensure_uids( array $config ): array {
		if ( empty( $config['stations'] ) || ! is_array( $config['stations'] ) ) {
			return $config;
		}

		$seen = [];
		foreach ( $config['stations'] as $index => $station ) {
			if ( ! is_array( $station ) ) {
				continue;
			}

			$uid = isset( $station['uid'] ) ? sanitize_key( $station['uid'] ) : '';

			if ( empty( $uid ) || isset( $seen[ $uid ] ) ) {
				$uid = self::generate_uid();
			}

			$seen[ $uid ]                            = true;
			$config['stations'][ $index ]['uid'] = $uid;
		}

		$config['stations'] = array_values( $config['stations'] );

		return $config;
	}

	/**
	 * All stations of all active players, keyed by uid.
	 *
	 * @param bool $active_only Only stations of enabled players.
	 *
	 * @return array
	 */
	public static function all( bool $active_only = true ): array {
		if ( null !== self::$map && $active_only ) {
			return self::$map;
		}

		$map = [];

		foreach ( (array) radio_player_get_players() as $player ) {
			if ( $active_only && empty( $player['status'] ) ) {
				continue;
			}

			$stations = $player['config']['stations'] ?? [];
			if ( ! is_array( $stations ) ) {
				continue;
			}

			foreach ( $stations as $index => $station ) {
				if ( ! is_array( $station ) || empty( $station['uid'] ) ) {
					continue;
				}

				$station['player_id']      = (int) $player['id'];
				$station['index']          = (int) $index;
				$station['history']        = self::player_has_history( $player['config'] );
				$map[ $station['uid'] ] = $station;
			}
		}

		if ( $active_only ) {
			self::$map = $map;
		}

		return $map;
	}

	/**
	 * Find a configured station by uid.
	 */
	public static function get( string $uid ): ?array {
		$all = self::all();

		return $all[ $uid ] ?? null;
	}

	/**
	 * Whether track history is enabled for a player config (PRO only).
	 */
	public static function player_has_history( $config ): bool {
		if ( ! radio_player()->is_pro_active() ) {
			return false;
		}

		return ! empty( $config['show_history'] );
	}

	/**
	 * Map a legacy skin to the 3.0 layout.
	 */
	public static function skin_to_layout( string $skin ): string {
		$map = [
			'skin1'  => 'bar',
			'skin2'  => 'bar',
			'skin5'  => 'bar',
			'skin3'  => 'card',
			'skin4'  => 'card',
			'skin6'  => 'card',
			'skin9'  => 'card',
			'skin7'  => 'hero',
			'skin8'  => 'hero',
			'skin12' => 'hero',
			'skin10' => 'button',
			'skin11' => 'button',
		];

		return $map[ $skin ] ?? 'bar';
	}

	/**
	 * Fill 3.0 config keys from legacy keys without overwriting explicit values.
	 */
	public static function normalize_config( array $config ): array {
		if ( empty( $config['layout'] ) ) {
			$config['layout'] = self::skin_to_layout( $config['skin'] ?? 'skin1' );
		}

		$defaults = [
			'show_stations'  => isset( $config['playlist_icon'] ) ? (bool) $config['playlist_icon'] : true,
			'show_history'   => false,
			'history_limit'  => 10,
			'show_info'      => true,
			'show_share'     => true,
			'show_sleep'     => true,
			'show_links'     => true,
			'show_lyrics'    => false,
			'show_favorites' => false,
			'show_cast'      => false,
			'show_quality'   => true,
			'show_listeners' => false,
			'show_album'     => false,
			'show_visualizer' => in_array( $config['skin'] ?? '', [ 'skin7', 'skin8' ], true ),
			'theme_mode'     => 'light',
			'accent_color'   => '',
			'density'        => 'comfortable',
		];

		foreach ( $defaults as $key => $value ) {
			if ( ! array_key_exists( $key, $config ) ) {
				$config[ $key ] = $value;
			}
		}

		return $config;
	}

	/**
	 * Reset the static cache (after saving players).
	 */
	public static function flush() {
		self::$map = null;
	}
}
