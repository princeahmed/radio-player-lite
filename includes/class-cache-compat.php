<?php
/**
 * Page cache compatibility.
 *
 * Players are stored in their own table, so caching plugins never see a post
 * change when a player is edited and keep serving pages with the old player
 * design. Live song info is served from the REST API, which some caches
 * (LiteSpeed Cache caches REST by default) keep far longer than its
 * Cache-Control header asks, so visitors see a song from hours or days ago.
 *
 * @package Radio_Player
 */

defined( 'ABSPATH' ) || exit;

class Radio_Player_Cache_Compat {

	public static function init() {
		add_action( 'radio_player/players_changed', [ __CLASS__, 'purge_pages' ] );
		add_action( 'update_option_radio_player_settings', [ __CLASS__, 'purge_pages' ] );
		add_action( 'upgrader_process_complete', [ __CLASS__, 'purge_after_update' ], 10, 2 );
	}

	/**
	 * Tell page caches how long a REST response may be kept.
	 *
	 * @param WP_REST_Response $response Response.
	 * @param int              $ttl      Seconds.
	 */
	public static function short_ttl( $response, $ttl ) {
		$ttl = max( 1, (int) $ttl );

		$response->header( 'Cache-Control', 'public, max-age=' . $ttl . ', s-maxage=' . $ttl );

		// LiteSpeed server and the LiteSpeed Cache plugin.
		$response->header( 'X-LiteSpeed-Cache-Control', 'public,max-age=' . $ttl );
		do_action( 'litespeed_control_set_ttl', $ttl );

		return $response;
	}

	/**
	 * Clear full-page caches so pages pick up the new player design.
	 */
	public static function purge_pages() {
		static $done = false;

		if ( $done || ! apply_filters( 'radio_player/purge_page_cache', true ) ) {
			return;
		}

		$done = true;

		do_action( 'litespeed_purge_all' );            // LiteSpeed Cache.

		if ( function_exists( 'rocket_clean_domain' ) ) {  // WP Rocket.
			rocket_clean_domain();
		}

		if ( function_exists( 'w3tc_flush_all' ) ) {       // W3 Total Cache.
			w3tc_flush_all();
		}

		if ( function_exists( 'wp_cache_clear_cache' ) ) { // WP Super Cache.
			wp_cache_clear_cache();
		}

		if ( function_exists( 'wpfc_clear_all_cache' ) ) { // WP Fastest Cache.
			wpfc_clear_all_cache( true );
		}

		if ( function_exists( 'sg_cachepress_purge_cache' ) ) { // SiteGround Optimizer.
			sg_cachepress_purge_cache();
		}

		do_action( 'breeze_clear_all_cache' );         // Breeze.
		do_action( 'wphb_clear_page_cache' );          // Hummingbird.
		do_action( 'cache_enabler_clear_complete_cache' ); // Cache Enabler.
		do_action( 'radio_player/page_cache_purged' );
	}

	/**
	 * Clear page caches after Radio Player itself is updated, so pages stop
	 * serving players rendered by the previous version.
	 */
	public static function purge_after_update( $upgrader, $options ) {
		if ( empty( $options['type'] ) || 'plugin' !== $options['type'] || empty( $options['plugins'] ) ) {
			return;
		}

		$self = plugin_basename( RADIO_PLAYER_FILE );

		if ( in_array( $self, (array) $options['plugins'], true ) ) {
			self::purge_pages();
		}
	}
}

Radio_Player_Cache_Compat::init();
