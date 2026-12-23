<?php
/**
 * REST API: radio-player/v1
 *
 * Public, cacheable:
 *   GET  /now-playing?stations=uid1,uid2   (&cached=1: last known tracks only, no lookups)
 *   GET  /history?station=uid&limit=10
 * Admin:
 *   POST /now-playing/preview   (unsaved stations in the player editor)
 *   POST /stream-test
 *   GET  /top-tracks
 *   POST /history/clear
 *   GET  /diagnostics
 *
 * @since 3.0.0
 */

defined( 'ABSPATH' ) || exit();

class Radio_Player_REST {

	const NS = 'radio-player/v1';

	private static $instance = null;

	public function __construct() {
		add_action( 'rest_api_init', [ $this, 'register_routes' ] );
	}

	public function register_routes() {
		register_rest_route( self::NS, '/now-playing', [
			'methods'             => 'GET',
			'callback'            => [ $this, 'now_playing' ],
			'permission_callback' => '__return_true',
			'args'                => [
				'stations' => [ 'required' => true, 'type' => 'string' ],
				// cached=1: answer at once from what is already known, without contacting any station.
				'cached'   => [ 'type' => 'boolean', 'default' => false ],
			],
		] );

		register_rest_route( self::NS, '/now-playing/preview', [
			'methods'             => 'POST',
			'callback'            => [ $this, 'now_playing_preview' ],
			'permission_callback' => [ $this, 'can_manage' ],
		] );

		register_rest_route( self::NS, '/history', [
			'methods'             => 'GET',
			'callback'            => [ $this, 'history' ],
			'permission_callback' => '__return_true',
		] );

		register_rest_route( self::NS, '/history/clear', [
			'methods'             => 'POST',
			'callback'            => [ $this, 'clear_history' ],
			'permission_callback' => [ $this, 'can_manage' ],
		] );

		register_rest_route( self::NS, '/top-tracks', [
			'methods'             => 'GET',
			'callback'            => [ $this, 'top_tracks' ],
			'permission_callback' => [ $this, 'can_manage' ],
		] );

		register_rest_route( self::NS, '/stream-test', [
			'methods'             => 'POST',
			'callback'            => [ $this, 'stream_test' ],
			'permission_callback' => [ $this, 'can_manage' ],
		] );

		register_rest_route( self::NS, '/metadata-test', [
			'methods'             => 'POST',
			'callback'            => [ $this, 'metadata_test' ],
			'permission_callback' => [ $this, 'can_manage' ],
		] );

		register_rest_route( self::NS, '/diagnostics', [
			'methods'             => 'GET',
			'callback'            => [ $this, 'diagnostics' ],
			'permission_callback' => [ $this, 'can_manage' ],
		] );
	}

	public function can_manage(): bool {
		return current_user_can( 'manage_options' );
	}

	/*--------------------------------------------------------------
	# Now playing
	--------------------------------------------------------------*/

	public function now_playing( WP_REST_Request $request ) {
		$uids = array_slice( array_unique( array_filter( array_map( 'sanitize_key', explode( ',', (string) $request->get_param( 'stations' ) ) ) ) ), 0, 50 );
		$data = [];

		$cached_only = rest_sanitize_boolean( $request->get_param( 'cached' ) );

		foreach ( $uids as $uid ) {
			$station = Radio_Player_Stations::get( $uid );

			if ( ! $station ) {
				continue;
			}

			$data[ $uid ] = Radio_Player_Metadata::get_now_playing( $station, false, $cached_only );
		}

		$response = rest_ensure_response( $data );
		$ttl      = radio_player_metadata_cache_ttl();
		Radio_Player_Cache_Compat::short_ttl( $response, $ttl );

		return $response;
	}

	/**
	 * Preview metadata for unsaved stations (player editor). Admin only.
	 */
	public function now_playing_preview( WP_REST_Request $request ) {
		$stations = (array) $request->get_param( 'stations' );
		$data     = [];

		foreach ( array_slice( $stations, 0, 30 ) as $station ) {
			if ( ! is_array( $station ) || empty( $station['stream'] ) ) {
				continue;
			}

			$station = radio_player_sanitize_array( $station );
			$key     = ! empty( $station['key'] ) ? sanitize_key( $station['key'] ) : ( ! empty( $station['uid'] ) ? sanitize_key( $station['uid'] ) : md5( $station['stream'] ) );

			unset( $station['history'] ); // never record history from previews
			$data[ $key ] = Radio_Player_Metadata::get_now_playing( $station );
		}

		return rest_ensure_response( $data );
	}

	/*--------------------------------------------------------------
	# History
	--------------------------------------------------------------*/

	public function history( WP_REST_Request $request ) {
		if ( ! radio_player()->is_pro_active() ) {
			return new WP_Error( 'radio_player_pro', __( 'Track history requires Radio Player PRO.', 'radio-player' ), [ 'status' => 403 ] );
		}

		$stations = array_filter( array_map( 'sanitize_key', explode( ',', (string) $request->get_param( 'station' ) ) ) );
		$is_admin = current_user_can( 'manage_options' );

		// Public visitors may only read stations that have history enabled.
		if ( ! $is_admin ) {
			$stations = array_values( array_filter( $stations, static function ( $uid ) {
				$station = Radio_Player_Stations::get( $uid );

				return $station && ! empty( $station['history'] );
			} ) );

			if ( empty( $stations ) ) {
				return rest_ensure_response( [ 'items' => [], 'total' => 0 ] );
			}
		}

		$result = Radio_Player_Track_History::get_history( [
			'station' => $stations,
			'limit'   => (int) ( $request->get_param( 'limit' ) ?: 10 ),
			'page'    => (int) ( $request->get_param( 'page' ) ?: 1 ),
			'search'  => sanitize_text_field( (string) $request->get_param( 'search' ) ),
			'date'    => sanitize_text_field( (string) $request->get_param( 'date' ) ),
			'hour'    => $request->get_param( 'hour' ),
		] );

		$response = rest_ensure_response( $result );

		if ( ! $is_admin ) {
			Radio_Player_Cache_Compat::short_ttl( $response, 15 );
		}

		return $response;
	}

	public function clear_history( WP_REST_Request $request ) {
		Radio_Player_Track_History::clear( sanitize_key( (string) $request->get_param( 'station' ) ) );

		return rest_ensure_response( [ 'success' => true ] );
	}

	public function top_tracks( WP_REST_Request $request ) {
		$args = [
			'station' => sanitize_key( (string) $request->get_param( 'station' ) ),
			'start'   => sanitize_text_field( (string) $request->get_param( 'start' ) ),
			'end'     => sanitize_text_field( (string) $request->get_param( 'end' ) ),
			'limit'   => (int) ( $request->get_param( 'limit' ) ?: 10 ),
		];

		return rest_ensure_response( [
			'tracks'  => Radio_Player_Track_History::top_tracks( $args ),
			'artists' => Radio_Player_Track_History::top_artists( $args ),
			'summary' => Radio_Player_Track_History::summary( $args ),
		] );
	}

	/*--------------------------------------------------------------
	# Stream test + diagnostics
	--------------------------------------------------------------*/

	/**
	 * Builder: read a station's Custom JSON URL and report what was found.
	 */
	public function metadata_test( WP_REST_Request $request ) {
		$station = $request->get_param( 'station' );

		if ( ! is_array( $station ) ) {
			return new WP_Error( 'radio_player_station', __( 'No station given.', 'radio-player' ), [ 'status' => 400 ] );
		}

		$station = radio_player_sanitize_array( $station );

		return rest_ensure_response( Radio_Player_Metadata::test_custom( $station ) );
	}

	public function stream_test( WP_REST_Request $request ) {
		$station = $request->get_param( 'station' );
		$uid     = sanitize_key( (string) $request->get_param( 'uid' ) );

		// A saved station: test it with its own metadata settings.
		if ( $uid && ( $saved = Radio_Player_Stations::get( $uid ) ) ) {
			$station = $saved;
		}

		if ( ! is_array( $station ) ) {
			$station = [ 'stream' => (string) $request->get_param( 'stream' ) ];
		}

		$station = radio_player_sanitize_array( $station );
		unset( $station['history'] );

		return rest_ensure_response( Radio_Player_Stream_Tester::test( $station ) );
	}

	public function diagnostics() {
		global $wpdb;

		$curl = function_exists( 'curl_version' ) ? curl_version() : [];

		$outbound = Radio_Player_Safe_HTTP::request( 'https://itunes.apple.com/search?term=test&limit=1', 'GET', 6 );

		$collector_enabled = (bool) radio_player_get_setting( 'historyCollector', false );
		$last_run          = (int) get_option( 'radio_player_collector_last_run', 0 );

		$checks = [
			[
				'id'     => 'php',
				'label'  => __( 'PHP version', 'radio-player' ),
				'value'  => PHP_VERSION,
				'status' => version_compare( PHP_VERSION, '7.2', '>=' ) ? 'good' : 'warning',
			],
			[
				'id'     => 'curl',
				'label'  => __( 'cURL extension', 'radio-player' ),
				'value'  => ! empty( $curl['version'] ) ? $curl['version'] . ' / ' . ( $curl['ssl_version'] ?? '' ) : __( 'Missing', 'radio-player' ),
				'status' => ! empty( $curl['version'] ) && defined( 'CURLOPT_RESOLVE' ) ? 'good' : 'critical',
				'help'   => empty( $curl['version'] ) ? __( 'Metadata, artwork and the stream tester need the PHP cURL extension. Ask your host to enable it.', 'radio-player' ) : '',
			],
			[
				'id'     => 'outbound',
				'label'  => __( 'Outbound HTTPS requests', 'radio-player' ),
				'value'  => $outbound ? __( 'Working', 'radio-player' ) : __( 'Blocked', 'radio-player' ),
				'status' => $outbound ? 'good' : 'critical',
				'help'   => $outbound ? '' : __( 'Your server could not reach itunes.apple.com. A firewall or WP_HTTP_BLOCK_EXTERNAL may be blocking requests.', 'radio-player' ),
			],
			[
				'id'     => 'history_table',
				'label'  => __( 'Track history table', 'radio-player' ),
				'value'  => Radio_Player_Track_History::table_exists() ? __( 'Installed', 'radio-player' ) : __( 'Missing', 'radio-player' ),
				'status' => Radio_Player_Track_History::table_exists() ? 'good' : 'warning',
			],
			[
				'id'     => 'cron',
				'label'  => __( 'History collector', 'radio-player' ),
				'value'  => ! $collector_enabled ? __( 'Off', 'radio-player' ) : ( $last_run ? sprintf( __( 'Last run %s ago', 'radio-player' ), human_time_diff( $last_run ) ) : __( 'Not run yet', 'radio-player' ) ),
				'status' => ! $collector_enabled ? 'info' : ( $last_run && time() - $last_run < 10 * MINUTE_IN_SECONDS ? 'good' : 'warning' ),
				'help'   => $collector_enabled ? __( 'WP-Cron only runs when someone visits your site. For gap-free history, disable WP-Cron and add a real server cron that calls wp-cron.php every minute.', 'radio-player' ) : '',
			],
			[
				'id'     => 'wp_cron',
				'label'  => __( 'WP-Cron', 'radio-player' ),
				'value'  => defined( 'DISABLE_WP_CRON' ) && DISABLE_WP_CRON ? __( 'Disabled (server cron expected)', 'radio-player' ) : __( 'Enabled', 'radio-player' ),
				'status' => 'info',
			],
			[
				'id'     => 'ssl',
				'label'  => __( 'Site uses HTTPS', 'radio-player' ),
				'value'  => is_ssl() ? __( 'Yes', 'radio-player' ) : __( 'No', 'radio-player' ),
				'status' => 'info',
				'help'   => is_ssl() ? __( 'HTTP-only streams need an HTTPS URL or the Proxy add-on.', 'radio-player' ) : '',
			],
		];

		$stations = [];
		foreach ( Radio_Player_Stations::all( false ) as $uid => $station ) {
			$stations[] = [
				'uid'     => $uid,
				'title'   => $station['title'] ?? '',
				'stream'  => $station['stream'] ?? '',
				'player'  => $station['player_id'],
				'history' => ! empty( $station['history'] ),
			];
		}

		return rest_ensure_response( [
			'checks'   => $checks,
			'stations' => $stations,
			'version'  => RADIO_PLAYER_VERSION,
			'db'       => $wpdb->db_version(),
		] );
	}

	public static function instance() {
		if ( null === self::$instance ) {
			self::$instance = new self();
		}

		return self::$instance;
	}
}

Radio_Player_REST::instance();
