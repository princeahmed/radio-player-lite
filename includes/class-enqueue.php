<?php

defined('ABSPATH') || exit();

class Radio_Player_Enqueue {

	/**
	 * @var null
	 */
	private static $instance = null;

	/**
	 * Radio_Player_Enqueue constructor.
	 */
	public function __construct() {

		if (! empty(radio_player_get_setting('stickyTriggers'))) {
			add_action('wp_enqueue_scripts', [$this, 'frontend_scripts']);
		}

		add_action('admin_enqueue_scripts', [$this, 'admin_enqueue']);

		// Plugin pages don't need the 15-second heartbeat; fewer background requests keep pages snappy.
		add_filter('heartbeat_settings', function ($settings) {
			$page = isset($_GET['page']) ? sanitize_key(wp_unslash($_GET['page'])) : '';
			if (0 === strpos($page, 'radio-player')) {
				$settings['interval'] = 60;
			}
			return $settings;
		});
	}

	/**
	 * Frontend Scripts
	 *
	 * @param $hook
	 *
	 * @return void
	 * @since 1.0.0
	 */
	public function frontend_scripts() {

		wp_enqueue_style('radio-player-frontend', RADIO_PLAYER_ASSETS . '/css/frontend.css', [], RADIO_PLAYER_VERSION);
		wp_add_inline_style('radio-player-frontend', $this->get_custom_css());

		wp_style_add_data('radio-player-frontend', 'rtl', 'replace');

		$deps = [
			'react',
			'react-dom',
			'wp-i18n',
			'jquery',
			'wp-util',
		];

		wp_register_script('radio-player-hls', RADIO_PLAYER_ASSETS . '/vendor/hls.min.js', [], false, true);
		$deps[] = 'radio-player-hls';

		/* enqueue frontend script */
		wp_enqueue_script('radio-player-frontend', RADIO_PLAYER_ASSETS . '/js/frontend.js', $deps, RADIO_PLAYER_VERSION, true);

		/* localized script attached to 'wp-radio' */
		wp_localize_script('radio-player-frontend', 'radioPlayer', $this->get_localized_data());

		// set js translation text-domain
		wp_set_script_translations('radio-player-frontend', 'radio-player', RADIO_PLAYER_PATH . '/languages');

		do_action('radio_player/frontend_scripts');
	}

	/**
	 * Admin Scripts
	 *
	 * @param $hook
	 *
	 * @return void
	 * @since 1.0.0
	 */
	public function admin_enqueue($hook) {

		//admin styles

		wp_enqueue_style('radio-player-admin', RADIO_PLAYER_ASSETS . '/css/admin.css', ['wp-components',], RADIO_PLAYER_VERSION);
		wp_style_add_data('radio-player-admin', 'rtl', 'replace');

		/**---- admin scripts -----*/
		$deps = array(
			'wp-element',
			'wp-components',
			'wp-util',
			'wp-api-fetch',
		);

		$page = isset($_GET['page']) ? wp_unslash($_GET['page']) : '';


		if ('radio-player' == $page) {
			wp_enqueue_media();
		}

		if ('radio-player-settings' == $page) {

			// Tinymce editor
			wp_enqueue_media();
			wp_enqueue_editor();

			// Code editor
			wp_enqueue_script('wp-theme-plugin-editor');
			wp_enqueue_style('wp-codemirror');

			wp_enqueue_code_editor(array(
				'type' => 'text/css',
			));
		}

		if ($page == 'radio-player-statistics' || 'index.php' === $hook) {
			wp_enqueue_script('radio-player-chart', RADIO_PLAYER_ASSETS . '/vendor/Chart.bundle.min.js', ['jquery-ui-datepicker'], '2.8.0', true);
		}



		wp_register_script('radio-player-hls', RADIO_PLAYER_ASSETS . '/vendor/hls.min.js', [], false, true);
		$deps[] = 'radio-player-hls';

		// Radio player admin
		wp_enqueue_script('radio-player-admin', RADIO_PLAYER_ASSETS . '/js/admin.js', apply_filters('radio_player/admin_scripts_deps', $deps, $hook, $page), RADIO_PLAYER_VERSION, true);

		wp_localize_script('radio-player-admin', 'radioPlayer', $this->get_localized_data($hook));

		// Set js translation text-domain
		wp_set_script_translations('radio-player-admin', 'radio-player', RADIO_PLAYER_PATH . '/languages');

		do_action('radio_player/admin_scripts', $hook, $page);
	}

	/**
	 * Popups open on the site's own address. Only a secure site that still has http:// streams and no relay
	 * for them (Proxy add-on) falls back to an http:// popup, the one place where those streams can play.
	 */
	private static function popup_base() {
		$url = site_url();

		if ( 0 !== strpos( $url, 'https://' ) ) {
			return $url;
		}

		if ( defined( 'RADIO_PLAYER_PROXY_VERSION' ) && radio_player_get_setting( 'httpPlayer' ) ) {
			return $url;
		}

		foreach ( (array) Radio_Player_Stations::all() as $station ) {
			if ( is_array( $station ) && 0 === stripos( (string) ( $station['stream'] ?? '' ), 'http://' ) ) {
				return 'http://' . substr( $url, 8 );
			}
		}

		return $url;
	}

	public function get_localized_data($hook = null) {

		$data = array(
			'plugin_url'             => RADIO_PLAYER_URL,
			'admin_url'              => admin_url(),
			'ajax_url'               => admin_url('admin-ajax.php'),
			'site_url'               => home_url(),
			'timezone'               => wp_timezone_string(),
			'popup_url'              => self::popup_base(),
			'nonce'                  => wp_create_nonce('radio-player'),
			'rest_url'               => esc_url_raw(rest_url('radio-player/v1/')),
			'version'                => RADIO_PLAYER_VERSION,
			'is_ssl'                 => is_ssl(),
			'isPro'                  => rp_fs()->can_use_premium_code__premium_only(),
			'settings'               => radio_player_get_settings(),
			'can_ads_player'         => function_exists('rpa_fs') && rpa_fs()->can_use_premium_code__premium_only(),
			'can_proxy_player_addon' => function_exists('rpp_fs') && rpp_fs()->can_use_premium_code__premium_only(),
		);

		if (is_admin()) {
			$data['is_admin']        = is_admin();
			$data['rest_nonce']      = wp_create_nonce('wp_rest');
			$data['admin_email']     = current_user_can('manage_options') ? get_option('admin_email') : '';
			$data['metadataProviders'] = array_map(function ($p) {
				return $p['label'];
			}, Radio_Player_Metadata::providers());
			$data['upgrade_url']     = rp_fs()->get_upgrade_url();
			$data['addons_url']      = rp_fs()->get_addons_url();
		} else {
			if (! empty(radio_player_get_setting('stickyTriggers'))) {
				$data['players'] = radio_player_get_players();
			}
		}

		// Add-ons add their own data here (ads, relay links).
		return apply_filters('radio_player/localized_data', $data, $hook);
	}

	public function get_custom_css() {
		$css = '';

		// metaDataTextSpeed
		$metaDataTextSpeed = radio_player_get_setting('metaDataTextSpeed', 10);

		if ('disabled' !== $metaDataTextSpeed) {
			$css .= 'div.radio-player .radio-player-song-title span.track-title { animation-duration: ' . esc_attr($metaDataTextSpeed) . 's; }';
		}

		$custom_css = radio_player_get_setting('customCSS');
		$css        .= $custom_css;

		return $css;
	}

	/**
	 * @return Radio_Player_Enqueue|null
	 */
	public static function instance() {
		if (is_null(self::$instance)) {
			self::$instance = new self();
		}

		return self::$instance;
	}
}

Radio_Player_Enqueue::instance();
