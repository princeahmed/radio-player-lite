<?php
/**
 * 3.0.0 upgrade:
 *  - create the track history table and add station_uid to statistics
 *  - give every station a stable uid
 *  - map legacy skins onto the new layouts
 *  - fill station_uid on existing statistics rows
 */

defined( 'ABSPATH' ) || exit();

class Radio_Player_Update_3_0_0 {

	private static $instance = null;

	public function __construct() {
		if ( ! class_exists( 'Radio_Player_Install' ) ) {
			require_once RADIO_PLAYER_INCLUDES . '/class-install.php';
		}

		Radio_Player_Install::create_tables();

		$this->migrate_players();
		$this->migrate_statistics();
		$this->migrate_settings();
	}

	private function migrate_players() {
		global $wpdb;

		$table   = $wpdb->prefix . 'radio_player_players';
		$players = $wpdb->get_results( "SELECT id, config FROM $table", ARRAY_A );

		foreach ( (array) $players as $player ) {
			$config = maybe_unserialize( $player['config'] );

			if ( ! is_array( $config ) ) {
				continue;
			}

			$config = Radio_Player_Stations::ensure_uids( $config );
			$config = Radio_Player_Stations::normalize_config( $config );

			$wpdb->update( $table, [ 'config' => maybe_serialize( $config ) ], [ 'id' => (int) $player['id'] ], [ '%s' ], [ '%d' ] );
		}

		Radio_Player_Stations::flush();
	}

	private function migrate_statistics() {
		global $wpdb;

		$stats = $wpdb->prefix . 'radio_player_statistics';

		if ( $stats !== $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $stats ) ) ) {
			return;
		}

		foreach ( Radio_Player_Stations::all( false ) as $uid => $station ) {
			$wpdb->query( $wpdb->prepare(
				"UPDATE $stats SET station_uid = %s WHERE player_id = %s AND station = %d AND (station_uid IS NULL OR station_uid = '')",
				$uid,
				(string) $station['player_id'],
				(int) $station['index']
			) );
		}
	}

	private function migrate_settings() {
		$settings = get_option( 'radio_player_settings', [] );

		if ( ! is_array( $settings ) ) {
			return;
		}

		// "Never" refresh stays never; numeric values are kept.
		if ( empty( $settings['metadataRefreshFrequency'] ) ) {
			$settings['metadataRefreshFrequency'] = 30;
		}

		update_option( 'radio_player_settings', $settings );
	}

	public static function instance() {
		if ( is_null( self::$instance ) ) {
			self::$instance = new self();
		}

		return self::$instance;
	}
}

Radio_Player_Update_3_0_0::instance();
