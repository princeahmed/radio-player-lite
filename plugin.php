<?php

/**
 * Plugin Name: Radio Player
 * Plugin URI:  https://softlabbd.com/radio-player
 * Description: Adds live audio streaming to WordPress, supporting Shoutcast, Icecast, and more for easy broadcasting.
 * Version:     3.0.2
 * Requires at least: 5.9
 * Requires PHP: 7.4
 * Author:      SoftLab
 * Author URI:  https://softlabbd.com/
 * Text Domain: radio-player
 * Domain Path: /languages/
 * License:     GPL v2 or later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 */
if ( !defined( 'ABSPATH' ) ) {
    exit( 'You can\'t access this page directly.' );
}
// Freemius SDK check
if ( !function_exists( 'rp_fs' ) ) {
    function rp_fs() {
        global $rp_fs;
        if ( !isset( $rp_fs ) ) {
            require_once dirname( __FILE__ ) . '/freemius/start.php';
            $rp_fs = fs_dynamic_init( [
                'id'               => '8684',
                'slug'             => 'radio-player',
                'type'             => 'plugin',
                'public_key'       => 'pk_6175576896c0d8c125d31e42287ab',
                'is_premium'       => false,
                'premium_suffix'   => 'PRO',
                'has_addons'       => true,
                'has_paid_plans'   => true,
                'is_org_compliant' => false,
                'trial'            => [
                    'days'               => 3,
                    'is_require_payment' => false,
                ],
                'menu'             => [
                    'slug'       => 'radio-player',
                    'first-path' => 'admin.php?page=radio-player-dashboard',
                    'contact'    => false,
                    'support'    => false,
                ],
                'is_live'          => true,
            ] );
        }
        return $rp_fs;
    }

    rp_fs();
    do_action( 'rp_fs_loaded' );
    // Deleting the plugin: scheduled jobs always go; players, statistics and settings only when the site owner asked for it
    // (Settings > Tools), because switching between the free and PRO zip also deletes a plugin.
    rp_fs()->add_action( 'after_uninstall', 'radio_player_uninstall_cleanup' );
    // After activation Freemius opens the plugin's first page every time. Only the license / opt-in
    // screen needs that; otherwise Radio_Player_Setup_Wizard::maybe_redirect() sends a new site to the
    // setup wizard and every other activation to the dashboard.
    rp_fs()->add_filter( 'redirect_on_activation', function ( $redirect ) {
        return ( rp_fs()->is_activation_mode() ? $redirect : false );
    } );
}
if ( !function_exists( 'radio_player_uninstall_cleanup' ) ) {
    function radio_player_uninstall_cleanup() {
        global $wpdb;
        foreach ( [
            'radio_player_cleanup_history',
            'radio_player_collect_history',
            'radio_player_stats_cleanup',
            'radio_player_email_report'
        ] as $hook ) {
            wp_clear_scheduled_hook( $hook );
        }
        $settings = get_option( 'radio_player_settings', [] );
        if ( empty( $settings['deleteDataOnUninstall'] ) ) {
            return;
        }
        foreach ( ['radio_player_players', 'radio_player_statistics', 'radio_player_tracks'] as $table ) {
            $wpdb->query( "DROP TABLE IF EXISTS {$wpdb->prefix}{$table}" );
            // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared, WordPress.DB.DirectDatabaseQuery
        }
        $like = $wpdb->esc_like( 'radio_player_' ) . '%';
        // The Ads and Proxy add-ons keep their own data (radio_player_ads_*, radio_player_proxy_*).
        $wpdb->query( $wpdb->prepare(
            "DELETE FROM {$wpdb->options} WHERE ( option_name LIKE %s OR option_name LIKE %s OR option_name LIKE %s ) AND option_name NOT LIKE %s AND option_name NOT LIKE %s",
            $like,
            '_transient_' . $like,
            '_transient_timeout_' . $like,
            '%' . $wpdb->esc_like( 'radio_player_ads_' ) . '%',
            '%' . $wpdb->esc_like( 'radio_player_proxy_' ) . '%'
        ) );
        // phpcs:ignore WordPress.DB.DirectDatabaseQuery
    }

}
// Define plugin constants
define( 'RADIO_PLAYER_VERSION', '3.0.2' );
define( 'RADIO_PLAYER_FILE', __FILE__ );
define( 'RADIO_PLAYER_PATH', dirname( RADIO_PLAYER_FILE ) );
define( 'RADIO_PLAYER_INCLUDES', RADIO_PLAYER_PATH . '/includes' );
define( 'RADIO_PLAYER_URL', plugins_url( '', RADIO_PLAYER_FILE ) );
define( 'RADIO_PLAYER_ASSETS', RADIO_PLAYER_URL . '/assets' );
define( 'RADIO_PLAYER_TEMPLATES', RADIO_PLAYER_PATH . '/templates' );
// Load main plugin class
include_once RADIO_PLAYER_INCLUDES . '/class-main.php';