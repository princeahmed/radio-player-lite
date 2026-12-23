<?php

defined( 'ABSPATH' ) || exit;

class Radio_Player_Ajax {

	private static $instance = null;

	public function __construct() {

		// Register all AJAX endpoints
		add_action( 'wp_ajax_rp_get_players', [ $this, 'get_players' ] );
		add_action( 'wp_ajax_rp_update_player', [ $this, 'update_player' ] );
		add_action( 'wp_ajax_rp_delete_player', [ $this, 'delete_player' ] );
		add_action( 'wp_ajax_rp_update_settings', [ $this, 'update_settings' ] );
		add_action( 'wp_ajax_rp_get_export_data', [ $this, 'export_data' ] );
		add_action( 'wp_ajax_rp_import_data', [ $this, 'import_data' ] );
		add_action( 'wp_ajax_rp_get_pages', [ $this, 'get_pages' ] );
		add_action( 'wp_ajax_rp_create_page', [ $this, 'create_page' ] );
		add_action( 'wp_ajax_rp_place_player', [ $this, 'place_player' ] );
		add_action( 'wp_ajax_radio_player_get_streams_data', [ $this, 'get_streams_data' ] );
		add_action( 'wp_ajax_nopriv_radio_player_get_streams_data', [ $this, 'get_streams_data' ] );
	}

	/*--------------------------------------------------------------
	# PAGE CREATION
	--------------------------------------------------------------*/
	public function create_page() {

		check_ajax_referer( 'radio-player', 'nonce' );

		if ( ! current_user_can( 'edit_pages' ) ) {
			wp_send_json_error( esc_html__( 'Permission denied.', 'radio-player' ) );
		}

		$title     = sanitize_text_field( $_POST['title'] ?? '' );
		$player_id = absint( $_POST['id'] ?? 0 );

		$post_type = 'page';
		$content   = function_exists( 'use_block_editor_for_post_type' ) && use_block_editor_for_post_type( $post_type )
			? sprintf( '<!-- wp:radio-player/radio-player {"id":%d} /-->', $player_id )
			: sprintf( '[radio_player id="%d"]', $player_id );

		$page_id = wp_insert_post( [
			'post_title'   => $title,
			'post_content' => $content,
			'post_status'  => 'draft',
			'post_type'    => $post_type,
		] );

		is_wp_error( $page_id )
			? wp_send_json_error( $page_id->get_error_message() )
			: wp_send_json_success( [ 'id' => $page_id, 'title' => $title ] );
	}

	/*--------------------------------------------------------------
	# GET PAGES
	--------------------------------------------------------------*/
	/**
	 * Place a player from the builder: add it to an existing page, or turn the sticky player on/off.
	 */
	public function place_player() {
		check_ajax_referer( 'radio-player', 'nonce' );

		$mode      = sanitize_key( $_POST['mode'] ?? '' );
		$player_id = absint( $_POST['id'] ?? 0 );

		if ( ! $player_id || ! radio_player_get_players( $player_id ) ) {
			wp_send_json_error( esc_html__( 'Save the player first.', 'radio-player' ) );
		}

		if ( 'existing_page' === $mode ) {
			$page_id = absint( $_POST['page_id'] ?? 0 );
			$page    = $page_id ? get_post( $page_id ) : null;

			if ( ! $page || 'page' !== $page->post_type || ! current_user_can( 'edit_post', $page_id ) ) {
				wp_send_json_error( esc_html__( 'Please choose a page you can edit.', 'radio-player' ) );
			}

			$block     = sprintf( '<!-- wp:radio-player/radio-player {"id":%d} /-->', $player_id );
			$shortcode = sprintf( '[radio_player id="%d"]', $player_id );
			$insert    = ( has_blocks( $page->post_content ) || ( '' === trim( $page->post_content ) && function_exists( 'use_block_editor_for_post_type' ) && use_block_editor_for_post_type( 'page' ) ) ) ? $block : $shortcode;

			$updated = wp_update_post( [
				'ID'           => $page_id,
				'post_content' => $insert . "\n\n" . $page->post_content,
			], true );

			if ( is_wp_error( $updated ) ) {
				wp_send_json_error( $updated->get_error_message() );
			}

			wp_send_json_success( [
				'id'    => $page_id,
				'title' => get_the_title( $page_id ),
				'url'   => get_permalink( $page_id ),
				'edit'  => get_edit_post_link( $page_id, 'raw' ),
			] );
		}

		if ( in_array( $mode, [ 'sticky_on', 'sticky_off' ], true ) ) {
			if ( ! current_user_can( 'manage_options' ) ) {
				wp_send_json_error( esc_html__( 'Permission denied.', 'radio-player' ) );
			}

			if ( 'sticky_on' === $mode && ! radio_player()->is_pro_active() ) {
				wp_send_json_error( esc_html__( 'The sticky player is a PRO feature.', 'radio-player' ) );
			}

			$settings = (array) get_option( 'radio_player_settings', [] );

			if ( 'sticky_on' === $mode ) {
				$settings['stickyPlayer'] = $player_id;
			} elseif ( (int) ( $settings['stickyPlayer'] ?? 0 ) === $player_id ) {
				$settings['stickyPlayer'] = '';
			}

			update_option( 'radio_player_settings', $settings );
			delete_transient( 'radio_player_dashboard_stats' );

			wp_send_json_success( [ 'stickyPlayer' => $settings['stickyPlayer'] ?? '' ] );
		}

		wp_send_json_error( esc_html__( 'Unknown action.', 'radio-player' ) );
	}

	public function get_pages() {
		check_ajax_referer( 'radio-player', 'nonce' );

		if ( ! current_user_can( 'edit_pages' ) ) {
			wp_send_json_error( esc_html__( 'Permission denied.', 'radio-player' ) );
		}

		$pages = get_posts( [
			'post_type'      => 'page',
			'post_status'    => 'publish',
			'posts_per_page' => 999,
			'fields'         => [ 'ID', 'post_title' ],
		] );

		if ( empty( $pages ) ) {
			wp_send_json_success( [] );
		}

		$formatted = array_map(
			function ( $page ) {
				return [ 'id' => $page->ID, 'title' => esc_html( $page->post_title ) ];
			},
			$pages
		);

		wp_send_json_success( $formatted );
	}

	/*--------------------------------------------------------------
	# STREAM DATA
	--------------------------------------------------------------*/

	/**
	 * Legacy metadata endpoint (2.x). 3.0 players use the REST route /radio-player/v1/now-playing.
	 * The nonce is not enforced: this is read-only public data, and nonces expire on cached pages.
	 */
	public function get_streams_data() {

		$requested = $_REQUEST['streams'] ?? [];
		if ( ! is_array( $requested ) || count( $requested ) > 50 ) {
			wp_send_json_error( esc_html__( 'Invalid stream list.', 'radio-player' ), 400 );
		}
		$streams = [];
		foreach ( $requested as $stream ) {
			if ( ! is_string( $stream ) || strlen( $stream ) > 4096 ) {
				wp_send_json_error( esc_html__( 'Invalid stream URL.', 'radio-player' ), 400 );
			}
			$stream = wp_unslash( $stream );
			if ( '' !== $stream ) {
				$streams[ $stream ] = $stream;
			}
		}

		if ( empty( $streams ) ) {
			wp_send_json_error( esc_html__( 'No URL provided!', 'radio-player' ) );
		}

		// A frontend nonce is public. Visitors may only request configured stations;
		// administrators can also preview unsaved URLs, using the same safe transport.
		$allowed = [];
		if ( ! current_user_can( 'manage_options' ) ) {
			foreach ( radio_player_get_players() as $player ) {
				if ( empty( $player['status'] ) || empty( $player['config']['stations'] ) || ! is_array( $player['config']['stations'] ) ) {
					continue;
				}
				foreach ( $player['config']['stations'] as $station ) {
					if ( is_array( $station ) && ! empty( $station['stream'] ) && is_string( $station['stream'] ) && 'local' !== ( $station['source_type'] ?? 'stream' ) ) {
						$allowed[ $station['stream'] ] = true;
					}
				}
			}
			$streams = array_intersect_key( $streams, $allowed );
		}

		$data = [];
		foreach ( $streams as $stream ) {
			if ( ! Radio_Player_Stream_Data::is_safe_stream_url( $stream ) ) {
				continue;
			}

			$station = [ 'stream' => $stream ];
			foreach ( Radio_Player_Stations::all() as $configured ) {
				if ( ( $configured['stream'] ?? '' ) === $stream ) {
					$station = $configured;
					break;
				}
			}

			$track           = Radio_Player_Metadata::get_now_playing( $station );
			$data[ $stream ] = [
				'title'  => $track['title'],
				'artist' => $track['artist'],
				'art'    => $track['art'],
			];
		}

		wp_send_json_success( $data );
	}

	/*--------------------------------------------------------------
	# IMPORT / EXPORT (SAFE FOR CROSS-SITE)
	--------------------------------------------------------------*/
	public function import_data() {
		check_ajax_referer( 'radio-player', 'nonce' );

		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( __( 'You do not have permission to import data', 'radio-player' ) );
		}

		$raw = isset( $_POST['data'] ) ? wp_unslash( $_POST['data'] ) : []; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- sanitized below.

		// Only accept what an export produces: a list of players and/or a settings map.
		$has_players  = is_array( $raw ) && isset( $raw['players'] ) && is_array( $raw['players'] );
		$has_settings = is_array( $raw ) && isset( $raw['settings'] ) && is_array( $raw['settings'] );

		if ( ! $has_players && ! $has_settings ) {
			wp_send_json_error( __( 'That file isn’t a Radio Player export.', 'radio-player' ) );
		}

		$import_settings = $has_settings ? radio_player_sanitize_array( $raw['settings'] ) : [];
		$import_players  = $has_players ? radio_player_sanitize_array( $raw['players'] ) : [];

		$result = [ 'players' => 0, 'skipped' => 0, 'limit' => 0, 'settings' => false ];

		/*--------------------------------------------------------------
		# MERGE SETTINGS
		--------------------------------------------------------------*/
		if ( ! empty( $import_settings ) ) {
			$current_settings = get_option( 'radio_player_settings', [] );

			// Only known settings are taken over.
			$known           = array_keys( radio_player_get_settings() );
			$import_settings = $known ? array_intersect_key( $import_settings, array_flip( $known ) ) : $import_settings;

			if ( ! empty( $import_settings ) ) {
				update_option( 'radio_player_settings', array_merge( is_array( $current_settings ) ? $current_settings : [], $import_settings ) );
				$result['settings'] = true;
			}
		}

		/*--------------------------------------------------------------
		# IMPORT PLAYERS — ALWAYS INSERT NEW PLAYERS
		   Because imported IDs may conflict with existing IDs.
		   Players this site already has (same name and same streams) are skipped,
		   so importing a file twice doesn't double them.
		--------------------------------------------------------------*/
		if ( ! empty( $import_players ) ) {
			$existing = [];
			foreach ( (array) radio_player_get_players() as $current ) {
				$existing[ self::player_fingerprint( $current ) ] = true;
			}

			foreach ( $import_players as $player ) {
				if ( ! is_array( $player ) || empty( $player['config'] ) || ! is_array( $player['config'] ) || empty( $player['config']['stations'] ) || ! is_array( $player['config']['stations'] ) ) {
					$result['skipped'] ++;
					continue;
				}

				$print = self::player_fingerprint( $player );
				if ( isset( $existing[ $print ] ) ) {
					$result['skipped'] ++;
					continue;
				}

				// Remove ID to force insert as a fresh new player
				unset( $player['id'] );
				if ( isset( $player['config']['id'] ) ) {
					unset( $player['config']['id'] );
				}

				// Insert new player
				$saved = $this->update_player( $player );

				if ( is_wp_error( $saved ) ) {
					$result['limit'] ++;
					continue;
				}

				$existing[ $print ] = true;
				$result['players'] ++;
			}
		}

		if ( ! $result['players'] && ! $result['settings'] && ! $result['skipped'] && ! $result['limit'] ) {
			wp_send_json_error( __( 'That file isn’t a Radio Player export.', 'radio-player' ) );
		}

		wp_send_json_success( $result );
	}

	/**
	 * Name + stream addresses of a player: two players with the same fingerprint are the same player.
	 */
	private static function player_fingerprint( $player ) {
		$config  = isset( $player['config'] ) && is_array( $player['config'] ) ? $player['config'] : [];
		$streams = [];

		foreach ( (array) ( $config['stations'] ?? [] ) as $station ) {
			$streams[] = is_array( $station ) ? strtolower( trim( (string) ( $station['stream'] ?? '' ) ) ) : '';
		}

		return md5( strtolower( trim( (string) ( $player['title'] ?? ( $config['title'] ?? '' ) ) ) ) . '|' . implode( '|', $streams ) );
	}

	/**
	 * Limits of the free version, also for requests that don't come from the builder.
	 *
	 * @return array|WP_Error The config to save, or an error when no more players can be added.
	 */
	private function apply_free_limits( $config, $id ) {
		if ( rp_fs()->can_use_premium_code() ) {
			return $config;
		}

		$is_new  = $id < 1;
		$allowed = 1;

		if ( ! $is_new ) {
			// A player made with PRO keeps the stations it already has.
			$current = radio_player_get_players( $id );
			$allowed = max( 1, is_array( $current ) && ! empty( $current['config']['stations'] ) ? count( (array) $current['config']['stations'] ) : 1 );
		}

		if ( $is_new ) {
			global $wpdb;
			$count = (int) $wpdb->get_var( "SELECT COUNT(*) FROM {$wpdb->prefix}radio_player_players" ); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared

			if ( $count >= 10 ) {
				return new WP_Error( 'rp_free_limit', __( 'You can’t add more than 10 players in the free version.', 'radio-player' ) );
			}
		}

		if ( is_array( $config ) && ! empty( $config['stations'] ) && is_array( $config['stations'] ) && count( $config['stations'] ) > $allowed ) {
			$config['stations'] = array_slice( array_values( $config['stations'] ), 0, $allowed );
		}

		return $config;
	}


	public function export_data() {
		check_ajax_referer( 'radio-player', 'nonce' );

		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( esc_html__( 'You do not have permission to export data', 'radio-player' ) );
		}

		$type = ! empty( $_POST['type'] ) ? sanitize_text_field( $_POST['type'] ) : 'all';

		$data = [];

		if ( 'all' === $type || 'settings' === $type ) {
			$data['settings'] = radio_player_get_settings();
		}

		if ( 'all' === $type || 'players' === $type ) {
			$data['players'] = radio_player_get_players();
		}

		wp_send_json_success( $data );
	}

	/*--------------------------------------------------------------
	# GET PLAYERS
	--------------------------------------------------------------*/
	public function get_players() {
		check_ajax_referer( 'radio-player', 'nonce' );

		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( esc_html__( 'You do not have permission to get players', 'radio-player' ) );
		}

		$page     = absint( $_POST['page'] ?? 1 );
		$per_page = absint( $_POST['per_page'] ?? 999 );
		$order_by = sanitize_key( $_POST['sort_by'] ?? 'created_at' );
		$order    = sanitize_key( $_POST['sort_order'] ?? 'desc' );

		$allowed_order_by = [
			'id'         => 'id',
			'title'      => 'title',
			'status'     => 'status',
			'created_at' => 'created_at',
			'updated_at' => 'updated_at',
		];
		$order_by         = $allowed_order_by[ $order_by ] ?? 'created_at';
		$order            = 'asc' === strtolower( $order ) ? 'ASC' : 'DESC';

		$offset = max( 0, ( $page - 1 ) * $per_page );

		global $wpdb;
		$table = $wpdb->prefix . 'radio_player_players';

		// Safe SQL query with placeholders
		$sql = $wpdb->prepare(
			"SELECT * FROM `{$table}` ORDER BY `{$order_by}` {$order} LIMIT %d, %d",
			$offset,
			$per_page
		);

		$players   = $wpdb->get_results( $sql, ARRAY_A );
		$formatted = array_map( 'radio_player_get_formatted_player', $players ?? [] );

		$total = count( $formatted );

		wp_send_json_success( [
			'players' => $formatted,
			'total'   => $total,
		] );
	}

	/*--------------------------------------------------------------
	# UPDATE / DELETE PLAYER
	--------------------------------------------------------------*/
	public function update_player( $data = null ) {
		check_ajax_referer( 'radio-player', 'nonce' );

		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( esc_html__( 'You do not have permission to update this player', 'radio-player' ) );
		}

		if ( ! $data ) {
			$raw_data = isset( $_POST['data'] ) ? sanitize_text_field( wp_unslash( $_POST['data'] ) ) : '';
			$decoded  = $raw_data ? base64_decode( $raw_data, true ) : '';
			$posted   = $decoded ? radio_player_sanitize_array( json_decode( $decoded, true ) ) : [];
		} else {
			$posted = $data;
		}

		$id     = absint( $posted['id'] ?? 0 );
		$title  = sanitize_text_field( $posted['title'] ?? '' );
		$status = ! empty( $posted['status'] ) ? 1 : 0;
		$config = $posted['config'] ?? $posted;

		$config = $this->apply_free_limits( $config, $id );

		if ( is_wp_error( $config ) ) {
			if ( $data ) {
				return $config;
			}

			wp_send_json_error( $config->get_error_message(), 403 );
		}

		if ( is_array( $config ) ) {
			$config = Radio_Player_Stations::ensure_uids( $config );
			$config = $this->resolve_playlist_streams( $config );
		}

		global $wpdb;
		$table = $wpdb->prefix . 'radio_player_players';

		$insert_data = [
			'title'  => $title,
			'status' => $status,
			'config' => maybe_serialize( $config ),
		];

		if ( $id > 0 ) {
			$wpdb->update( $table, $insert_data, [ 'id' => $id ], [ '%s', '%d', '%s' ], [ '%d' ] );
		} else {
			$wpdb->insert( $table, $insert_data, [ '%s', '%d', '%s' ] );
			$id = $wpdb->insert_id;
		}

		Radio_Player_Stations::flush();

		do_action( 'radio_player/players_changed', $id );

		$insert_data['id']     = $id;
		$insert_data['config'] = $config;

		if ( $data ) {
			return $insert_data;
		}

		wp_send_json_success( $insert_data );
	}

	/**
	 * Replace .pls/.m3u/.xspf/.asx stream URLs with the stream they point to.
	 */
	private function resolve_playlist_streams( array $config ): array {
		if ( empty( $config['stations'] ) || ! is_array( $config['stations'] ) ) {
			return $config;
		}

		foreach ( $config['stations'] as $i => $station ) {
			$stream = $station['stream'] ?? '';

			if ( ! is_string( $stream ) || 'local' === ( $station['source_type'] ?? 'stream' ) || ! Radio_Player_Playlist_Resolver::is_playlist_url( $stream ) ) {
				continue;
			}

			$resolved = Radio_Player_Playlist_Resolver::resolve( $stream );

			if ( $resolved ) {
				$config['stations'][ $i ]['playlist_url'] = $stream;
				$config['stations'][ $i ]['stream']       = $resolved;
			}
		}

		return $config;
	}

	public function delete_player() {
		check_ajax_referer( 'radio-player', 'nonce' );

		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( esc_html__( 'You do not have permission to delete this player', 'radio-player' ) );
		}

		$player_id = absint( $_POST['id'] ?? 0 );

		global $wpdb;
		$table = $wpdb->prefix . 'radio_player_players';
		$wpdb->delete( $table, [ 'id' => $player_id ], [ '%d' ] );

		Radio_Player_Stations::flush();

		do_action( 'radio_player/players_changed', $player_id );

		wp_send_json_success( [ 'success' => true ] );
	}

	/*--------------------------------------------------------------
	# SETTINGS
	--------------------------------------------------------------*/
	public function update_settings() {
		check_ajax_referer( 'radio-player', 'nonce' );

		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( esc_html__( 'You do not have permission to update settings', 'radio-player' ) );
		}

		$data = isset( $_POST['data'] ) ? radio_player_sanitize_array( wp_unslash( $_POST['data'] ) ) : [];
		update_option( 'radio_player_settings', $data );

		wp_send_json_success( [ 'success' => true ] );
	}

	/*--------------------------------------------------------------
	# SINGLETON
	--------------------------------------------------------------*/
	public static function instance() {
		if ( null === self::$instance ) {
			self::$instance = new self();
		}

		return self::$instance;
	}
}

Radio_Player_Ajax::instance();
