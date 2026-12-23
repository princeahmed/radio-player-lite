<?php
/**
 * Admin dashboard: data and small actions for the Radio Player home page.
 *
 * @since 3.0.0
 */

defined( 'ABSPATH' ) || exit();

class Radio_Player_Dashboard {

	const SLUG = 'radio-player-dashboard';

	/** @var Radio_Player_Dashboard|null */
	private static $instance = null;

	public function __construct() {
		add_action( 'wp_ajax_rp_dashboard_hide_setup', [ $this, 'hide_setup' ] );
		add_action( 'wp_ajax_rp_dashboard_enable', [ $this, 'enable_feature' ] );
	}

	private function verify() {
		check_ajax_referer( 'radio-player', 'nonce' );

		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( esc_html__( 'Permission denied.', 'radio-player' ), 403 );
		}
	}

	/**
	 * Hide (or show again) the setup checklist for the current user.
	 */
	public function hide_setup() {
		$this->verify();

		$hide = ! empty( $_POST['hide'] ) && 'false' !== $_POST['hide'];
		update_user_meta( get_current_user_id(), 'radio_player_hide_setup', $hide ? 1 : 0 );

		wp_send_json_success();
	}

	/**
	 * Turn on a setup feature straight from the checklist.
	 */
	public function enable_feature() {
		$this->verify();

		$feature = isset( $_POST['feature'] ) ? sanitize_key( wp_unslash( $_POST['feature'] ) ) : '';
		$allowed = [
			'statistics' => 'enableStats',
			'collector'  => 'historyCollector',
		];

		if ( ! isset( $allowed[ $feature ] ) || ! radio_player()->is_pro_active() ) {
			wp_send_json_error( esc_html__( 'This option cannot be turned on here.', 'radio-player' ) );
		}

		$settings                       = (array) get_option( 'radio_player_settings', [] );
		$settings[ $allowed[ $feature ] ] = true;
		update_option( 'radio_player_settings', $settings );

		wp_send_json_success( [ 'setting' => $allowed[ $feature ] ] );
	}

	/*--------------------------------------------------------------
	# Data for the React app
	--------------------------------------------------------------*/

	public static function data(): array {
		$is_pro   = radio_player()->is_pro_active();
		$players  = (array) radio_player_get_players();
		$stations = Radio_Player_Stations::all();
		$settings = radio_player_get_settings();

		$station_list = [];
		foreach ( $stations as $uid => $station ) {
			$station_list[] = [
				'uid'       => $uid,
				'title'     => $station['title'] ?? '',
				'thumbnail' => $station['thumbnail'] ?? '',
				'stream'    => $station['stream'] ?? '',
				'player'    => (int) $station['player_id'],
				'history'   => ! empty( $station['history'] ),
			];
		}

		$placed = false;
		foreach ( $players as $player ) {
			if ( ! empty( $player['locations'] ) ) {
				$placed = true;
				break;
			}
		}

		$history_enabled = (bool) array_filter( wp_list_pluck( $station_list, 'history' ) );

		return [
			'isPro'         => $is_pro,
			'version'       => RADIO_PLAYER_VERSION,
			'userName'      => wp_get_current_user()->display_name,
			'tourVideo'     => 'jcM5ZzFOHfk',
			'playersCount'  => count( $players ),
			'players'       => array_map( static function ( $player ) {
				return [
					'id'    => (int) $player['id'],
					'title' => $player['title'] ?: sprintf( __( 'Player #%d', 'radio-player' ), $player['id'] ),
				];
			}, $players ),
			'stations'      => $station_list,
			'stats'         => self::week_stats(),
			'history'       => [
				'available' => $is_pro,
				'enabled'   => $history_enabled,
			],
			'setup'         => [
				'hidden' => (bool) get_user_meta( get_current_user_id(), 'radio_player_hide_setup', true ),
				'steps'  => self::setup_steps( $players, $placed, $settings, $is_pro ),
			],
			'addons'        => self::addons(),
			'changelog'     => self::changelog(),
			'urls'          => self::urls(),
		];
	}

	private static function urls(): array {
		return [
			'players'          => admin_url( 'admin.php?page=radio-player' ),
			'addPlayer'        => admin_url( 'admin.php?page=radio-player#add-new' ),
			'setup'            => admin_url( 'admin.php?page=radio-player-setup' ),
			'statistics'       => admin_url( 'admin.php?page=radio-player-statistics' ),
			'history'          => admin_url( 'admin.php?page=radio-player-statistics&tab=history' ),
			'settings'         => admin_url( 'admin.php?page=radio-player-settings' ),
			'stickySettings'   => admin_url( 'admin.php?page=radio-player-settings&tab=sticky' ),
			'statsSettings'    => admin_url( 'admin.php?page=radio-player-settings&tab=statistics' ),
			'historySettings'  => admin_url( 'admin.php?page=radio-player-settings&tab=history' ),
			'metadataSettings' => admin_url( 'admin.php?page=radio-player-settings&tab=metadata' ),
			'upgrade'          => rp_fs()->get_upgrade_url(),
			'docs'             => 'https://softlabbd.com/docs-category/radio-player/',
			'videos'           => 'https://www.youtube.com/playlist?list=PLaR5hjDXnXZxHDAWtk7syboP6obo1uX3k',
			'support'          => 'https://softlabbd.com/support',
			'changelog'        => 'https://softlabbd.com/radio-player/',
			'addons'           => 'https://softlabbd.com/radio-player-pricing/',
			'pricing'          => 'https://softlabbd.com/radio-player-pricing/',
		];
	}

	private static function setup_steps( array $players, bool $placed, array $settings, bool $is_pro ): array {
		$steps = [
			[
				'key'  => 'player',
				'done' => ! empty( $players ),
			],
			[
				'key'  => 'page',
				'done' => $placed || ! empty( $settings['stickyPlayer'] ),
			],
			[
				'key'  => 'sticky',
				'done' => ! empty( $settings['stickyPlayer'] ),
				'pro'  => true,
			],
			[
				'key'  => 'statistics',
				'done' => ! empty( $settings['enableStats'] ),
				'pro'  => true,
			],
		];

		if ( ! $is_pro ) {
			// Free sites only see what they can finish.
			$steps = array_values( array_filter( $steps, static function ( $step ) {
				return empty( $step['pro'] );
			} ) );
		}

		return $steps;
	}

	/**
	 * Plays, listening time and listeners for the last 7 days and the 7 before.
	 */
	public static function week_stats(): ?array {
		if ( ! radio_player()->is_pro_active() || ! radio_player_get_setting( 'enableStats' ) ) {
			return null;
		}

		$cached = get_transient( 'radio_player_dashboard_stats' );
		if ( is_array( $cached ) ) {
			return $cached;
		}

		global $wpdb;
		$table = $wpdb->prefix . 'radio_player_statistics';

		if ( $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $table ) ) !== $table ) {
			return null;
		}

		$now   = current_time( 'timestamp' );
		$range = static function ( $from, $to ) use ( $wpdb, $table ) {
			// phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
			$row = $wpdb->get_row( $wpdb->prepare( "SELECT COUNT(id) AS plays, COALESCE(SUM(duration),0) AS duration, COUNT(DISTINCT ip) AS listeners FROM $table WHERE timestamp BETWEEN %s AND %s", $from, $to ), ARRAY_A );

			return [
				'plays'     => (int) ( $row['plays'] ?? 0 ),
				'duration'  => (int) ( $row['duration'] ?? 0 ),
				'listeners' => (int) ( $row['listeners'] ?? 0 ),
			];
		};

		$current  = $range( gmdate( 'Y-m-d H:i:s', $now - 7 * DAY_IN_SECONDS ), gmdate( 'Y-m-d H:i:s', $now ) );
		$previous = $range( gmdate( 'Y-m-d H:i:s', $now - 14 * DAY_IN_SECONDS ), gmdate( 'Y-m-d H:i:s', $now - 7 * DAY_IN_SECONDS ) );

		$stats = [
			'current'  => $current,
			'previous' => $previous,
		];

		set_transient( 'radio_player_dashboard_stats', $stats, 10 * MINUTE_IN_SECONDS );

		return $stats;
	}

	/**
	 * Add-on status: active, installed (inactive) or missing.
	 */
	public static function addons(): array {
		if ( ! function_exists( 'get_plugins' ) ) {
			require_once ABSPATH . 'wp-admin/includes/plugin.php';
		}

		$addons = [
			'ads'   => [
				'title'       => __( 'Radio Player Ads', 'radio-player' ),
				'description' => __( 'Play audio and banner ads in your players, run campaigns and track how they perform.', 'radio-player' ),
				'icon'        => RADIO_PLAYER_ASSETS . '/images/radio-player-ads-icon.png',
				'docs'        => 'https://softlabbd.com/docs/how-to-create-and-play-custom-audio-ads-on-radio-player/',
				'buy'         => 'https://softlabbd.com/radio-player-ads/',
				'match'       => 'radio player ads',
				'function'    => 'rpa_fs',
				'manageLabel' => __( 'Manage ads', 'radio-player' ),
			],
			'proxy' => [
				'title'       => __( 'Radio Player Proxy', 'radio-player' ),
				'description' => __( 'Play HTTP streams on HTTPS sites and fix missing song titles, artists and artwork.', 'radio-player' ),
				'icon'        => RADIO_PLAYER_ASSETS . '/images/radio-player-proxy-icon.png',
				'docs'        => 'https://softlabbd.com/docs/how-to-play-an-http-stream-on-https-website/',
				'buy'         => 'https://softlabbd.com/radio-player-proxy/',
				'match'       => 'radio player proxy',
				'function'    => 'rpp_fs',
				'manageLabel' => __( 'Settings', 'radio-player' ),
			],
		];

		$installed = get_plugins();
		$result    = [];

		foreach ( $addons as $key => $addon ) {
			$file = '';
			$data = [];

			foreach ( $installed as $plugin_file => $plugin_data ) {
				$name = strtolower( trim( preg_replace( '/\s*\(?(pro|premium)\)?$/i', '', $plugin_data['Name'] ) ) );
				if ( $name === $addon['match'] ) {
					$file = $plugin_file;
					$data = $plugin_data;
					break;
				}
			}

			$active = function_exists( $addon['function'] ) || ( $file && is_plugin_active( $file ) );
			$status = $active ? 'active' : ( $file ? 'installed' : 'missing' );

			$result[] = [
				'key'         => $key,
				'title'       => $addon['title'],
				'description' => $addon['description'],
				'icon'        => $addon['icon'],
				'status'      => $status,
				'version'     => $data['Version'] ?? '',
				'docs'        => $addon['docs'],
				'buy'         => $addon['buy'],
				'manageLabel' => $addon['manageLabel'],
				'manage'      => $active ? self::addon_admin_url( $key ) : '',
				'activate'    => ( 'installed' === $status && current_user_can( 'activate_plugins' ) )
					? wp_nonce_url( admin_url( 'plugins.php?action=activate&plugin=' . rawurlencode( $file ) ), 'activate-plugin_' . $file )
					: '',
			];
		}

		return $result;
	}

	/**
	 * Find the admin page an active add-on registered under the Radio Player menu.
	 */
	private static function addon_admin_url( string $key ): string {
		global $submenu, $menu;

		// Proxy 2.0 has no menu of its own: its settings are a tab in Settings.
		if ( 'proxy' === $key && defined( 'RADIO_PLAYER_PROXY_VERSION' ) && version_compare( RADIO_PLAYER_PROXY_VERSION, '2.0.0', '>=' ) ) {
			return admin_url( 'admin.php?page=radio-player-settings&tab=proxy' );
		}

		// Add-ons with their own top-level menu (e.g. Radio Player Proxy 1.x).
		foreach ( (array) $menu as $item ) {
			$slug = $item[2] ?? '';
			if ( $slug && false !== strpos( $slug, 'radio-player' ) && false !== strpos( $slug, $key ) ) {
				return false !== strpos( $slug, '.php' ) ? admin_url( $slug ) : admin_url( 'admin.php?page=' . $slug );
			}
		}

		foreach ( (array) ( $submenu['radio-player'] ?? [] ) as $item ) {
			$slug = $item[2] ?? '';
			if ( $slug && false !== strpos( $slug, $key ) ) {
				return 0 === strpos( $slug, 'http' ) || false !== strpos( $slug, '.php' ) ? admin_url( $slug ) : admin_url( 'admin.php?page=' . $slug );
			}
		}

		return 'proxy' === $key ? admin_url( 'admin.php?page=radio-player-settings&tab=proxy' ) : '';
	}

	/**
	 * Parse the readme changelog into versions for the "What's new" popup.
	 */
	public static function changelog(): array {
		// The readme's modified time is part of the key, so an edited changelog shows at once.
		$cache_key = 'radio_player_changelog_' . RADIO_PLAYER_VERSION . '_' . (int) @filemtime( RADIO_PLAYER_PATH . '/readme.txt' ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged
		$cached    = get_transient( $cache_key );

		if ( is_array( $cached ) ) {
			return $cached;
		}

		$file = RADIO_PLAYER_PATH . '/readme.txt';
		if ( ! is_readable( $file ) ) {
			return [];
		}

		$text = (string) file_get_contents( $file ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
		$pos  = strpos( $text, '== Changelog ==' );
		if ( false === $pos ) {
			return [];
		}

		$types = [
			'new'         => 'new',
			'added'       => 'new',
			'fix'         => 'fix',
			'fixed'       => 'fix',
			'security'    => 'security',
			'improvement' => 'improved',
			'enhancement' => 'improved',
			'update'      => 'improved',
			'updated'     => 'improved',
			'performance' => 'improved',
			'remove'      => 'improved',
			'removed'     => 'improved',
		];

		$versions = [];
		$current  = null;

		foreach ( preg_split( '/\r?\n/', substr( $text, $pos + 15 ) ) as $line ) {
			$line = trim( $line );

			if ( preg_match( '/^=\s*([0-9][0-9.]*)\s*(?:\((.*?)\))?\s*=$/', $line, $m ) ) {
				if ( $current ) {
					$versions[] = $current;
				}
				$current = [
					'version' => $m[1],
					'date'    => isset( $m[2] ) ? trim( $m[2] ) : '',
					'summary' => '',
					'items'   => [],
				];
				continue;
			}

			if ( ! $current || '' === $line ) {
				continue;
			}

			if ( 0 === strpos( $line, '*' ) ) {
				$item = trim( ltrim( $line, '* ' ) );
				$type = 'improved';

				if ( preg_match( '/^\**\s*([A-Za-z]+)\s*:\s*\**\s*(.*)$/', $item, $m ) && isset( $types[ strtolower( $m[1] ) ] ) ) {
					$type = $types[ strtolower( $m[1] ) ];
					$item = $m[2];
				}

				$item = trim( str_replace( [ '**', '`' ], '', $item ) );
				if ( '' !== $item ) {
					$current['items'][] = [ 'type' => $type, 'text' => $item ];
				}
			} elseif ( '' === $current['summary'] && empty( $current['items'] ) ) {
				$current['summary'] = str_replace( [ '**', '`' ], '', $line );
			}

			if ( count( $versions ) >= 40 ) {
				break;
			}
		}

		if ( $current && count( $versions ) < 40 ) {
			$versions[] = $current;
		}

		set_transient( $cache_key, $versions, DAY_IN_SECONDS );

		return $versions;
	}

	/**
	 * @return Radio_Player_Dashboard
	 */
	public static function instance() {
		if ( null === self::$instance ) {
			self::$instance = new self();
		}

		return self::$instance;
	}
}

Radio_Player_Dashboard::instance();
