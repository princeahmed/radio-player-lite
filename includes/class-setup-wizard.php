<?php
/**
 * Setup wizard: runs once after activation, or from Dashboard → Run the setup wizard.
 *
 * @since 3.0.0
 */

defined( 'ABSPATH' ) || exit();

class Radio_Player_Setup_Wizard {

	const SLUG = 'radio-player-setup';

	/** @var Radio_Player_Setup_Wizard|null */
	private static $instance = null;

	public function __construct() {
		add_action( 'admin_menu', [ $this, 'register_page' ], 20 );
		add_action( 'admin_init', [ $this, 'maybe_redirect' ], 1 );
		add_action( 'admin_enqueue_scripts', [ $this, 'enqueue' ] );
		add_action( 'wp_ajax_rp_setup_finish', [ $this, 'finish' ] );
		add_action( 'wp_ajax_rp_setup_dismiss', [ $this, 'dismiss' ] );
		add_filter( 'admin_title', [ $this, 'title' ], 10, 2 );
		add_action( 'admin_menu', [ $this, 'reroute' ], 9999 );
		add_action( 'load-admin_page_' . self::SLUG, [ $this, 'page_title' ] );
	}

	public static function url(): string {
		return admin_url( 'admin.php?page=' . self::SLUG );
	}

	/**
	 * After activation (transient set in Radio_Player_Main::activate), redirect once:
	 * a new site (setup not done, no players yet) opens the setup wizard, every other
	 * activation opens the dashboard. Bulk activation, AJAX and the network admin are left alone.
	 */
	public function maybe_redirect() {
		if ( ! get_transient( 'radio_player_setup_redirect' ) ) {
			return;
		}

		if ( wp_doing_ajax() || is_network_admin() || ! current_user_can( 'manage_options' ) || isset( $_GET['activate-multi'] ) ) {
			return;
		}

		// The license / opt-in screen comes first. Keep the flag until it is done, then redirect.
		if ( function_exists( 'rp_fs' ) && rp_fs()->is_activation_mode() ) {
			set_transient( 'radio_player_setup_redirect', 1, DAY_IN_SECONDS );

			return;
		}

		delete_transient( 'radio_player_setup_redirect' );

		$page      = isset( $_GET['page'] ) ? sanitize_key( wp_unslash( $_GET['page'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification
		$dashboard = 'radio-player-dashboard';

		if ( self::SLUG === $page || $dashboard === $page ) {
			return;
		}

		// New sites get the wizard; sites that finished setup or already have players get the dashboard.
		$is_new = ! get_option( 'radio_player_setup_done' ) && empty( radio_player_get_players() );

		wp_safe_redirect( $is_new ? self::url() : admin_url( 'admin.php?page=' . $dashboard ) );
		exit;
	}

	public function title( $admin_title, $title ) {
		if ( isset( $_GET['page'] ) && self::SLUG === $_GET['page'] ) {
			return __( 'Setup wizard', 'radio-player' ) . ' ‹ ' . __( 'Radio Player', 'radio-player' );
		}

		return $admin_title;
	}

	/**
	 * A hidden page has no menu title, which WordPress then passes to strip_tags() as null.
	 */
	public function page_title() {
		global $title;

		if ( empty( $title ) ) {
			$title = __( 'Setup wizard', 'radio-player' );
		}
	}

	/**
	 * Addresses that exist only in some states get a page that does exist, instead of "not allowed":
	 * the Dashboard while the license screen is still up (e.g. right after a network activation),
	 * and Statistics when it is switched off or not part of the plan.
	 */
	public function reroute() {
		if ( wp_doing_ajax() || ! is_admin() || empty( $_GET['page'] ) || ! current_user_can( 'manage_options' ) ) { // phpcs:ignore WordPress.Security.NonceVerification
			return;
		}

		global $_registered_pages;

		$page = sanitize_key( wp_unslash( $_GET['page'] ) ); // phpcs:ignore WordPress.Security.NonceVerification
		$map  = [
			'radio-player-dashboard'  => 'admin.php?page=radio-player',
			'radio-player-statistics' => 'admin.php?page=radio-player-settings&tab=stats',
		];

		if ( ! isset( $map[ $page ] ) || is_network_admin() ) {
			return;
		}

		foreach ( (array) $_registered_pages as $hook => $on ) {
			if ( substr( $hook, - strlen( '_page_' . $page ) ) === '_page_' . $page ) {
				return; // The page exists.
			}
		}

		wp_safe_redirect( admin_url( $map[ $page ] ) );
		exit;
	}

	public function register_page() {
		add_submenu_page( '', __( 'Setup wizard - Radio Player', 'radio-player' ), '', 'manage_options', self::SLUG, [ $this, 'render' ] );
	}

	public function enqueue( $hook ) {
		if ( 'admin_page_' . self::SLUG === $hook ) {
			wp_enqueue_media();
		}
	}

	public function render() {
		$data = [
			'isPro'      => radio_player()->is_pro_active(),
			'dashboard'  => admin_url( 'admin.php?page=' . Radio_Player_Dashboard::SLUG ),
			'players'    => admin_url( 'admin.php?page=radio-player' ),
			'upgrade'    => rp_fs()->get_upgrade_url(),
			'placeholder'=> RADIO_PLAYER_ASSETS . '/images/placeholder.png',
			'docs'       => [
				'welcome'  => 'https://softlabbd.com/docs-category/radio-player/',
				'station'  => 'https://softlabbd.com/docs-category/radio-player/',
				'look'     => 'https://softlabbd.com/docs-category/radio-player/',
				'features' => 'https://softlabbd.com/docs-category/radio-player/',
				'publish'  => 'https://softlabbd.com/docs-category/radio-player/',
				'done'     => 'https://softlabbd.com/docs-category/radio-player/',
			],
			'settings'   => [
				'enableStats'        => (bool) radio_player_get_setting( 'enableStats' ),
				'persistentPlayback' => (bool) radio_player_get_setting( 'persistentPlayback' ),
			],
		];
		?>
		<script>
			window.radioPlayerSetup = <?php echo wp_json_encode( $data, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT ); ?>;
		</script>
		<div id="radio-player-setup" class="rp-wiz-root"></div>
		<?php
	}

	private function verify() {
		check_ajax_referer( 'radio-player', 'nonce' );

		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( esc_html__( 'Permission denied.', 'radio-player' ), 403 );
		}
	}

	/**
	 * "I'll do it later" / Exit: never auto-open again.
	 */
	public function dismiss() {
		$this->verify();
		update_option( 'radio_player_setup_done', time(), false );
		wp_send_json_success();
	}

	/**
	 * Final step: place the saved player and apply site-wide feature choices.
	 */
	public function finish() {
		$this->verify();

		$player_id = absint( $_POST['player_id'] ?? 0 );
		$publish   = sanitize_key( wp_unslash( $_POST['publish'] ?? 'manual' ) );
		$features  = isset( $_POST['features'] ) ? array_map( 'rest_sanitize_boolean', (array) wp_unslash( $_POST['features'] ) ) : [];

		if ( ! $player_id || ! radio_player_get_players( $player_id ) ) {
			wp_send_json_error( esc_html__( 'The player could not be found.', 'radio-player' ) );
		}

		$is_pro   = radio_player()->is_pro_active();
		$settings = (array) get_option( 'radio_player_settings', [] );
		$result   = [ 'publish' => $publish ];

		if ( $is_pro ) {
			if ( isset( $features['statistics'] ) ) {
				$settings['enableStats'] = (bool) $features['statistics'];
			}
			if ( isset( $features['persistent'] ) ) {
				$settings['persistentPlayback'] = (bool) $features['persistent'];
			}
		}

		$block     = sprintf( '<!-- wp:radio-player/radio-player {"id":%d} /-->', $player_id );
		$shortcode = sprintf( '[radio_player id="%d"]', $player_id );
		$use_block = function_exists( 'use_block_editor_for_post_type' ) && use_block_editor_for_post_type( 'page' );

		if ( 'new_page' === $publish && current_user_can( 'publish_pages' ) ) {
			$title   = sanitize_text_field( wp_unslash( $_POST['page_title'] ?? '' ) ) ?: __( 'Listen live', 'radio-player' );
			$page_id = wp_insert_post( [
				'post_title'   => $title,
				'post_content' => $use_block ? $block : $shortcode,
				'post_status'  => 'publish',
				'post_type'    => 'page',
			], true );

			if ( is_wp_error( $page_id ) ) {
				wp_send_json_error( $page_id->get_error_message() );
			}

			$result['page'] = [ 'id' => $page_id, 'title' => $title, 'url' => get_permalink( $page_id ) ];
		} elseif ( 'existing_page' === $publish ) {
			$page_id = absint( $_POST['page_id'] ?? 0 );
			$page    = $page_id ? get_post( $page_id ) : null;

			if ( ! $page || 'page' !== $page->post_type || ! current_user_can( 'edit_post', $page_id ) ) {
				wp_send_json_error( esc_html__( 'Please choose a page you can edit.', 'radio-player' ) );
			}

			$insert = has_blocks( $page->post_content ) ? $block : $shortcode;
			wp_update_post( [
				'ID'           => $page_id,
				'post_content' => $insert . "\n\n" . $page->post_content,
			] );

			$result['page'] = [ 'id' => $page_id, 'title' => get_the_title( $page_id ), 'url' => get_permalink( $page_id ) ];
		} elseif ( 'sticky' === $publish && $is_pro ) {
			$settings['stickyPlayer'] = $player_id;
			$result['page']           = [ 'title' => __( 'Every page', 'radio-player' ), 'url' => home_url( '/' ) ];
		} else {
			$result['publish']   = 'manual';
			$result['shortcode'] = $shortcode;
		}

		update_option( 'radio_player_settings', $settings );
		update_option( 'radio_player_setup_done', time(), false );
		delete_transient( 'radio_player_dashboard_stats' );

		$result['edit'] = admin_url( 'admin.php?page=radio-player&id=' . $player_id );

		wp_send_json_success( $result );
	}

	public static function instance() {
		if ( null === self::$instance ) {
			self::$instance = new self();
		}

		return self::$instance;
	}
}

Radio_Player_Setup_Wizard::instance();
