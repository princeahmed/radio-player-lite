<?php
/**
 * Admin notices: add-on prompts, add-on updates, license reminders and offers.
 *
 * Every notice has the same shape (icon, headline, one line of why, one main
 * action) and only shows when it applies. One notice shows at a time.
 */

defined( 'ABSPATH' ) || exit;

class Radio_Player_Notices {

	const STATE = 'radio_player_notice_state';

	private static $instance = null;

	private $http_stations = null;

	private $printed_assets = false;

	public function __construct() {
		add_action( 'admin_notices', [ $this, 'render' ], 5 );
		add_action( 'network_admin_notices', [ $this, 'render' ], 5 );

		add_action( 'wp_ajax_rp_notice_dismiss', [ $this, 'ajax_dismiss' ] );
		add_action( 'wp_ajax_rp_notice_update_addon', [ $this, 'ajax_update_addon' ] );

		add_action( 'load-plugins.php', [ $this, 'plugin_rows' ] );
	}

	/* ------------------------------------------------------------------ */
	/* What the site has                                                   */
	/* ------------------------------------------------------------------ */

	/**
	 * The add-ons this class knows about.
	 */
	private function addons() {
		return [
			'proxy' => [
				'name'     => __( 'Radio Player Proxy', 'radio-player' ),
				'version'  => defined( 'RADIO_PLAYER_PROXY_VERSION' ) ? RADIO_PLAYER_PROXY_VERSION : '',
				'file'     => defined( 'RADIO_PLAYER_PROXY_FILE' ) ? plugin_basename( RADIO_PLAYER_PROXY_FILE ) : $this->find_plugin( 'radio-player-proxy' ),
				'fs'       => function_exists( 'rpp_fs' ) && is_object( rpp_fs() ) ? rpp_fs() : null,
				'min'      => '2.0.0',
				'open_url' => admin_url( 'admin.php?page=radio-player-settings&tab=proxy' ),
				'open'     => __( 'Open HTTP streams', 'radio-player' ),
				'info_url' => 'https://softlabbd.com/radio-player-proxy/',
			],
			'ads'   => [
				'name'     => __( 'Radio Player Ads', 'radio-player' ),
				'version'  => defined( 'RADIO_PLAYER_ADS_VERSION' ) ? RADIO_PLAYER_ADS_VERSION : '',
				'file'     => defined( 'RADIO_PLAYER_ADS_FILE' ) ? plugin_basename( RADIO_PLAYER_ADS_FILE ) : $this->find_plugin( 'radio-player-ads' ),
				'fs'       => function_exists( 'rpa_fs' ) && is_object( rpa_fs() ) ? rpa_fs() : null,
				'min'      => '2.0.0',
				'open_url' => admin_url( 'admin.php?page=radio-player-ads' ),
				'open'     => __( 'Open Ads', 'radio-player' ),
				'info_url' => 'https://softlabbd.com/radio-player-ads/',
			],
		];
	}

	private function find_plugin( $text_domain ) {
		if ( ! function_exists( 'get_plugins' ) ) {
			require_once ABSPATH . 'wp-admin/includes/plugin.php';
		}

		foreach ( get_plugins() as $file => $data ) {
			if ( isset( $data['TextDomain'] ) && $text_domain === $data['TextDomain'] && is_plugin_active( $file ) ) {
				return $file;
			}
		}

		return '';
	}

	private function is_licensed( $addon ) {
		$fs = $addon['fs'];

		if ( ! $fs ) {
			return false;
		}

		foreach ( [ 'can_use_premium_code__premium_only', 'can_use_premium_code' ] as $method ) {
			if ( method_exists( $fs, $method ) ) {
				return (bool) $fs->{$method}();
			}
		}

		return true;
	}

	/**
	 * Stations that browsers will block: http:// streams on an https:// site.
	 */
	public function http_stations() {
		if ( null !== $this->http_stations ) {
			return $this->http_stations;
		}

		$this->http_stations = [];

		if ( 'https' !== wp_parse_url( home_url(), PHP_URL_SCHEME ) && ! is_ssl() ) {
			return $this->http_stations;
		}

		foreach ( (array) radio_player_get_players() as $player ) {
			if ( empty( $player['status'] ) || empty( $player['config']['stations'] ) || ! is_array( $player['config']['stations'] ) ) {
				continue;
			}

			foreach ( $player['config']['stations'] as $station ) {
				if ( ! is_array( $station ) || 'local' === ( isset( $station['source_type'] ) ? $station['source_type'] : 'stream' ) ) {
					continue;
				}

				$stream = isset( $station['stream'] ) ? (string) $station['stream'] : '';

				if ( 0 !== stripos( $stream, 'http://' ) ) {
					continue;
				}

				$this->http_stations[] = [
					'title'     => isset( $station['title'] ) && '' !== trim( (string) $station['title'] ) ? wp_strip_all_tags( (string) $station['title'] ) : __( 'Untitled station', 'radio-player' ),
					'player'    => isset( $player['title'] ) ? wp_strip_all_tags( (string) $player['title'] ) : '',
					'player_id' => isset( $player['id'] ) ? (int) $player['id'] : 0,
				];
			}
		}

		return $this->http_stations;
	}

	/* ------------------------------------------------------------------ */
	/* Remembering what was closed                                         */
	/* ------------------------------------------------------------------ */

	private function state() {
		$state = get_option( self::STATE, [] );

		return is_array( $state ) ? $state : [];
	}

	private function is_hidden( $id ) {
		$state = $this->state();

		if ( isset( $state[ $id ] ) ) {
			if ( 'forever' === $state[ $id ] ) {
				return true;
			}
			if ( (int) $state[ $id ] > time() ) {
				return true;
			}
		}

		// Choices made before 3.0.
		if ( 'proxy-suggest' === $id && 'off' === get_option( 'radio_player_proxy_addon_notice' ) ) {
			return true;
		}
		if ( 'proxy-update' === $id && (int) get_option( 'radio_player_proxy_update_notice' ) > time() ) {
			return true;
		}
		if ( 'ads-update' === $id && (int) get_option( 'radio_player_ads_update_notice' ) > time() ) {
			return true;
		}

		return false;
	}

	public function ajax_dismiss() {
		check_ajax_referer( 'radio-player-notice', 'nonce' );

		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( [ 'message' => __( 'Permission denied.', 'radio-player' ) ], 403 );
		}

		$id  = isset( $_POST['id'] ) ? sanitize_key( wp_unslash( $_POST['id'] ) ) : '';
		$for = isset( $_POST['for'] ) ? sanitize_key( wp_unslash( $_POST['for'] ) ) : 'week';

		if ( ! $id ) {
			wp_send_json_error( [ 'message' => __( 'Unknown notice.', 'radio-player' ) ], 400 );
		}

		$lengths = [
			'day'   => DAY_IN_SECONDS,
			'week'  => WEEK_IN_SECONDS,
			'month' => 30 * DAY_IN_SECONDS,
		];

		$state = $this->state();

		// Notices about something that is switched off can be snoozed, not silenced.
		$blocking = in_array( $id, [ 'ads-update' ], true );

		if ( 'forever' === $for && ! $blocking ) {
			$state[ $id ] = 'forever';
		} else {
			$state[ $id ] = time() + ( isset( $lengths[ $for ] ) ? $lengths[ $for ] : WEEK_IN_SECONDS );
		}

		update_option( self::STATE, $state, false );

		if ( 0 === strpos( $id, 'offer' ) ) {
			$offer = get_transient( 'radio_player_offer_notice' );
			if ( is_array( $offer ) && 'forever' === $for ) {
				$offer['dismissed'] = true;
				set_transient( 'radio_player_offer_notice', $offer, 3 * DAY_IN_SECONDS );
			}
		}

		wp_send_json_success();
	}

	/* ------------------------------------------------------------------ */
	/* Updating an add-on in place                                         */
	/* ------------------------------------------------------------------ */

	private function download_url( $addon ) {
		$fs = $addon['fs'];

		if ( $fs && method_exists( $fs, '_get_latest_download_local_url' ) ) {
			return $fs->_get_latest_download_local_url();
		}

		return admin_url( 'plugins.php' );
	}

	public function ajax_update_addon() {
		check_ajax_referer( 'radio-player-notice', 'nonce' );

		if ( ! current_user_can( 'update_plugins' ) ) {
			wp_send_json_error( [ 'message' => __( 'You are not allowed to update plugins on this site.', 'radio-player' ) ], 403 );
		}

		$key    = isset( $_POST['addon'] ) ? sanitize_key( wp_unslash( $_POST['addon'] ) ) : '';
		$addons = $this->addons();

		if ( empty( $addons[ $key ] ) || empty( $addons[ $key ]['file'] ) ) {
			wp_send_json_error( [ 'message' => __( 'The add-on is not installed on this site.', 'radio-player' ) ], 404 );
		}

		$addon = $addons[ $key ];
		$file  = $addon['file'];

		require_once ABSPATH . 'wp-admin/includes/plugin.php';
		require_once ABSPATH . 'wp-admin/includes/file.php';
		require_once ABSPATH . 'wp-admin/includes/misc.php';
		require_once ABSPATH . 'wp-admin/includes/class-wp-upgrader.php';

		// Ask the update servers again, so a release from today is found.
		wp_update_plugins();
		$updates = get_site_transient( 'update_plugins' );

		if ( empty( $updates->response[ $file ] ) || empty( $updates->response[ $file ]->package ) ) {
			wp_send_json_error( [
				'message'  => $this->is_licensed( $addon )
					? __( 'No newer version was offered to this site. Download it from your account and upload it instead.', 'radio-player' )
					: __( 'Updates need an active license for the add-on. Activate it, or download the new version and upload it.', 'radio-player' ),
				'download' => esc_url_raw( $this->download_url( $addon ) ),
			] );
		}

		$skin     = new WP_Ajax_Upgrader_Skin();
		$upgrader = new Plugin_Upgrader( $skin );
		$result   = $upgrader->upgrade( $file );

		if ( is_wp_error( $result ) || is_wp_error( $skin->result ) || ! $result ) {
			$error = is_wp_error( $result ) ? $result : ( is_wp_error( $skin->result ) ? $skin->result : null );

			$message = $error ? $error->get_error_message() : implode( ' ', array_map( 'wp_strip_all_tags', (array) $skin->get_error_messages() ) );

			wp_send_json_error( [
				'message'  => $message ? $message : __( 'Your server couldn’t finish the update. Nothing was changed.', 'radio-player' ),
				'download' => esc_url_raw( $this->download_url( $addon ) ),
			] );
		}

		$data = get_plugin_data( WP_PLUGIN_DIR . '/' . $file, false, false );

		$state = $this->state();
		unset( $state[ $key . '-update' ] );
		update_option( self::STATE, $state, false );

		wp_send_json_success( [
			/* translators: 1: add-on name, 2: version number */
			'title'    => sprintf( __( '%1$s is now %2$s', 'radio-player' ), $addon['name'], isset( $data['Version'] ) ? $data['Version'] : '' ),
			'open_url' => esc_url_raw( $addon['open_url'] ),
			'open'     => $addon['open'],
		] );
	}

	/* ------------------------------------------------------------------ */
	/* The notices                                                         */
	/* ------------------------------------------------------------------ */

	private function names( array $stations ) {
		$titles = array_values( array_unique( wp_list_pluck( $stations, 'title' ) ) );

		if ( count( $titles ) > 2 ) {
			/* translators: 1: station name, 2: station name, 3: number of other stations */
			return sprintf( __( '%1$s, %2$s and %3$d more', 'radio-player' ), $titles[0], $titles[1], count( $titles ) - 2 );
		}

		/* translators: used between two station names */
		return implode( ' ' . __( 'and', 'radio-player' ) . ' ', $titles );
	}

	/**
	 * Everything that applies right now, most urgent first.
	 */
	public function notices( $scope = 'plugin' ) {
		$notices = [];
		$plugin  = 'plugin' === $scope;
		$addons  = $this->addons();
		$http    = $plugin ? $this->http_stations() : [];
		$count   = count( $http );

		// 1. An add-on that can't work with this version.
		foreach ( $addons as $key => $addon ) {
			if ( ! $addon['version'] || ! version_compare( $addon['version'], $addon['min'], '<' ) ) {
				continue;
			}

			$is_ads = 'ads' === $key;

			$notices[] = [
				'id'      => $key . '-update',
				'tone'    => $is_ads ? 'danger' : 'warning',
				'icon'    => $is_ads ? 'alert' : 'update',
				'scope'   => $is_ads ? 'everywhere' : 'plugin',
				'title'   => $is_ads
					? __( 'Ads are off until you update Radio Player Ads', 'radio-player' )
					: __( 'Update Radio Player Proxy to 2.0', 'radio-player' ),
				'text'    => $is_ads
					/* translators: %s: installed add-on version */
					? sprintf( __( 'Version %s can’t play ads in Radio Player 3.0. Updating moves your ads across.', 'radio-player' ), $addon['version'] )
					/* translators: %s: installed add-on version */
					: sprintf( __( 'You have %s. Streams keep playing, but relaying through your own server needs 2.0.', 'radio-player' ), $addon['version'] ),
				'actions' => [
					[ 'type' => 'update', 'addon' => $key, 'label' => __( 'Update now', 'radio-player' ), 'primary' => true ],
				],
				'snooze'  => $is_ads ? [ 'day', 'week' ] : [ 'week', 'month' ],
			];
		}

		// The rest only shows on Radio Player's own screens.
		if ( ! $plugin ) {
			return apply_filters( 'radio_player/admin_notices', $notices, $scope );
		}

		// 2. An add-on that is installed but not licensed.
		foreach ( $addons as $key => $addon ) {
			if ( ! $addon['fs'] || $this->is_licensed( $addon ) ) {
				continue;
			}

			$url = method_exists( $addon['fs'], 'get_activation_url' ) ? $addon['fs']->get_activation_url() : admin_url( 'plugins.php' );

			$notices[] = [
				'id'      => $key . '-license',
				'tone'    => 'warning',
				'icon'    => 'key',
				'scope'   => 'plugin',
				'title'   => 'ads' === $key ? __( 'Activate your Ads license', 'radio-player' ) : __( 'Activate your Proxy license', 'radio-player' ),
				'text'    => 'ads' === $key
					? __( 'The add-on is installed but not active, so no ads play.', 'radio-player' )
					: __( 'The add-on is installed but not active, so http:// stations are still blocked.', 'radio-player' ),
				'actions' => [
					[ 'type' => 'link', 'url' => $url, 'label' => __( 'Activate license', 'radio-player' ), 'primary' => true ],
				],
				'snooze'  => [ 'week', 'month', 'forever' ],
			];
		}

		// 3. http:// stations nobody can hear.
		if ( $count ) {
			$proxy = $addons['proxy'];
			$title = sprintf(
				/* translators: %d: number of stations */
				_n( '%d station won’t play on this site', '%d of your stations won’t play on this site', $count, 'radio-player' ),
				$count
			);

			if ( ! $proxy['version'] && ! $proxy['fs'] ) {
				$notices[] = [
					'id'       => 'proxy-suggest',
					'tone'     => 'suggest',
					'icon'     => 'http',
					'scope'    => 'plugin',
					'title'    => $title,
					'text'     => sprintf(
						/* translators: %s: station names */
						_n( '%s uses an http:// link, which browsers block on https:// sites. The Proxy add-on plays it through a secure relay.', '%s use http:// links, which browsers block on https:// sites. The Proxy add-on plays them through a secure relay.', $count, 'radio-player' ),
						$this->names( $http )
					),
					'stations' => $http,
					'actions'  => [
						[ 'type' => 'stations', 'label' => _n( 'See the station', 'See the stations', $count, 'radio-player' ) ],
						[ 'type' => 'link', 'url' => $proxy['info_url'], 'label' => __( 'Get the Proxy add-on', 'radio-player' ), 'primary' => true, 'external' => true ],
					],
					'snooze'   => [ 'week', 'month', 'forever' ],
				];
			} elseif ( $proxy['version'] && version_compare( $proxy['version'], $proxy['min'], '>=' ) && $this->is_licensed( $proxy ) && ! radio_player_get_setting( 'httpPlayer' ) ) {
				$notices[] = [
					'id'       => 'proxy-off',
					'tone'     => 'warning',
					'icon'     => 'http',
					'scope'    => 'plugin',
					'title'    => $title,
					'text'     => sprintf(
						/* translators: %s: station names */
						_n( '%s uses an http:// link and the relay is switched off.', '%s use http:// links and the relay is switched off.', $count, 'radio-player' ),
						$this->names( $http )
					),
					'stations' => $http,
					'actions'  => [
						[ 'type' => 'stations', 'label' => _n( 'See the station', 'See the stations', $count, 'radio-player' ) ],
						[ 'type' => 'link', 'url' => $proxy['open_url'], 'label' => __( 'Turn the relay on', 'radio-player' ), 'primary' => true ],
					],
					'snooze'   => [ 'week', 'month', 'forever' ],
				];
			}
		}

		// 4. An offer, in the free version only.
		if ( ! radio_player()->is_pro_active() && class_exists( 'Radio_Player_Admin' ) ) {
			$offer = Radio_Player_Admin::instance()->get_offer_notice();

			if ( ! empty( $offer ) && is_array( $offer ) ) {
				$html = isset( $offer['html'] ) ? (string) $offer['html'] : '';
				$url  = ! empty( $offer['url'] ) ? $offer['url'] : ( preg_match( '/href=["\']([^"\']+)["\']/', $html, $m ) ? $m[1] : 'https://softlabbd.com/radio-player-pricing/' );
				$head = ! empty( $offer['title'] ) ? $offer['title'] : ( preg_match( '/<h[34][^>]*>(.*?)<\/h[34]>/is', $html, $m ) ? $m[1] : __( 'Radio Player PRO offer', 'radio-player' ) );
				$text = ! empty( $offer['text'] ) ? $offer['text'] : preg_replace( '/<(h[34]|a|style)[^>]*>.*?<\/\1>/is', ' ', $html );

				$notices[] = [
					'id'      => 'offer-' . substr( md5( $html . ( isset( $offer['end_date'] ) ? $offer['end_date'] : '' ) ), 0, 8 ),
					'tone'    => 'offer',
					'icon'    => 'tag',
					'scope'   => 'plugin',
					'title'   => wp_strip_all_tags( $head ),
					'text'    => trim( preg_replace( '/\s+/', ' ', wp_strip_all_tags( $text ) ) ),
					'actions' => [
						[ 'type' => 'link', 'url' => $url, 'label' => ! empty( $offer['button'] ) ? $offer['button'] : __( 'See the offer', 'radio-player' ), 'primary' => true, 'external' => true ],
					],
					'snooze'  => [ 'week', 'forever' ],
				];
			}
		}

		return apply_filters( 'radio_player/admin_notices', $notices, $scope );
	}

	/* ------------------------------------------------------------------ */
	/* Output                                                              */
	/* ------------------------------------------------------------------ */

	private function screen_scope() {
		$screen = function_exists( 'get_current_screen' ) ? get_current_screen() : null;

		if ( ! $screen ) {
			return '';
		}

		if ( class_exists( 'Radio_Player_Admin' ) && Radio_Player_Admin::instance()->is_radio_player_admin_page() ) {
			return 'plugin';
		}

		if ( false !== strpos( (string) $screen->id, 'radio-player' ) ) {
			return false !== strpos( (string) $screen->id, 'setup' ) ? '' : 'plugin';
		}

		return in_array( $screen->id, [ 'dashboard', 'plugins' ], true ) ? 'everywhere' : '';
	}

	public function render() {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}

		$scope = $this->screen_scope();

		if ( ! $scope ) {
			return;
		}

		foreach ( $this->notices( $scope ) as $notice ) {
			if ( 'everywhere' === $scope && 'everywhere' !== $notice['scope'] ) {
				continue;
			}

			if ( $this->is_hidden( $notice['id'] ) ) {
				continue;
			}

			$this->print_notice( $notice, 'everywhere' === $scope );

			// One at a time.
			break;
		}
	}

	private function icon( $name ) {
		$paths = [
			'http'   => '<path d="M2 4v8M2 8h3.5M5.5 4v8M8 4h4.5M10.25 4v8M13.5 4H18M15.75 4v8M20 12V4h1.5a2.25 2.25 0 0 1 0 4.5H20"/><path d="M2 18q2.5-4.5 5 0t5 0 5 0 5 0"/>',
			'update' => '<path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 4v5h-5"/>',
			'alert'  => '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
			'key'    => '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M14 9l2 2"/>',
			'tag'    => '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><path d="M7.5 7.5h.01"/>',
			'check'  => '<path d="m5 12 5 5L20 7"/>',
			'close'  => '<path d="M6 6l12 12M18 6 6 18"/>',
			'out'    => '<path d="M7 17 17 7M9 7h8v8"/>',
		];

		$width = 'http' === $name ? '1.8' : '2';

		return '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' . $width . '" stroke-linecap="round" stroke-linejoin="round">' . ( isset( $paths[ $name ] ) ? $paths[ $name ] : '' ) . '</svg>';
	}

	private function print_notice( array $notice, $wp_screen = false ) {
		$this->print_assets();

		$snooze = [
			'day'     => __( 'Remind me tomorrow', 'radio-player' ),
			'week'    => __( 'Remind me in a week', 'radio-player' ),
			'month'   => __( 'Remind me in a month', 'radio-player' ),
			'forever' => __( 'Don’t show this again', 'radio-player' ),
		];
		?>
		<div class="rpn rpn--<?php echo esc_attr( $notice['tone'] ); ?><?php echo $wp_screen ? ' rpn--wp notice' : ''; ?>" data-rpn="<?php echo esc_attr( $notice['id'] ); ?>" role="status">
			<div class="rpn__row">
				<span class="rpn__icon"><?php echo $this->icon( $notice['icon'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></span>

				<div class="rpn__text">
					<strong class="rpn__title"><?php echo esc_html( $notice['title'] ); ?></strong>
					<span class="rpn__why"><?php echo esc_html( $notice['text'] ); ?></span>
					<span class="rpn__bar" hidden><span></span></span>
				</div>

				<div class="rpn__actions">
					<?php foreach ( $notice['actions'] as $action ) : ?>
						<?php if ( 'update' === $action['type'] ) : ?>
							<button type="button" class="rpn__btn rpn__btn--primary" data-rpn-update="<?php echo esc_attr( $action['addon'] ); ?>"><?php echo esc_html( $action['label'] ); ?></button>
						<?php elseif ( 'stations' === $action['type'] ) : ?>
							<button type="button" class="rpn__btn" data-rpn-toggle aria-expanded="false"><?php echo esc_html( $action['label'] ); ?></button>
						<?php else : ?>
							<a class="rpn__btn<?php echo ! empty( $action['primary'] ) ? ' rpn__btn--primary' : ''; ?>" href="<?php echo esc_url( $action['url'] ); ?>"<?php echo ! empty( $action['external'] ) ? ' target="_blank" rel="noopener"' : ''; ?>>
								<?php echo esc_html( $action['label'] ); ?>
								<?php if ( ! empty( $action['external'] ) ) { echo $this->icon( 'out' ); } // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
							</a>
						<?php endif; ?>
					<?php endforeach; ?>

					<span class="rpn__close">
						<button type="button" class="rpn__x" data-rpn-menu aria-haspopup="menu" aria-expanded="false" aria-label="<?php esc_attr_e( 'Dismiss options', 'radio-player' ); ?>"><?php echo $this->icon( 'close' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></button>
						<span class="rpn__menu" role="menu" hidden>
							<?php foreach ( $notice['snooze'] as $for ) : ?>
								<button type="button" role="menuitem" data-rpn-dismiss="<?php echo esc_attr( $for ); ?>"><?php echo esc_html( $snooze[ $for ] ); ?></button>
							<?php endforeach; ?>
						</span>
					</span>
				</div>
			</div>

			<?php if ( ! empty( $notice['stations'] ) ) : ?>
				<ul class="rpn__list" hidden>
					<?php foreach ( $notice['stations'] as $station ) : ?>
						<li>
							<span><strong><?php echo esc_html( $station['title'] ); ?></strong>
								<?php
								/* translators: %s: player name */
								echo esc_html( $station['player'] ? sprintf( __( 'in %s', 'radio-player' ), $station['player'] ) : '' );
								?>
							</span>
							<a href="<?php echo esc_url( admin_url( 'admin.php?page=radio-player&id=' . (int) $station['player_id'] ) ); ?>"><?php esc_html_e( 'Edit player', 'radio-player' ); ?></a>
						</li>
					<?php endforeach; ?>
				</ul>
			<?php endif; ?>
		</div>
		<?php
	}

	/**
	 * A line under an outdated add-on's row on the Plugins screen.
	 */
	public function plugin_rows() {
		foreach ( $this->addons() as $key => $addon ) {
			if ( ! $addon['file'] || ! $addon['version'] || ! version_compare( $addon['version'], $addon['min'], '<' ) ) {
				continue;
			}

			add_action( 'after_plugin_row_' . $addon['file'], function () use ( $key, $addon ) {
				if ( ! current_user_can( 'update_plugins' ) ) {
					return;
				}

				$this->print_assets();
				?>
				<tr class="plugin-update-tr active rpn-row">
					<td colspan="4" class="plugin-update colspanchange">
						<div class="rpn-rowmsg" data-rpn="<?php echo esc_attr( $key . '-row' ); ?>">
							<?php echo $this->icon( 'update' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
							<span class="rpn__title">
								<?php
								echo esc_html( 'ads' === $key
									? __( 'Version 2.0 is ready. This version can’t play ads in Radio Player 3.0.', 'radio-player' )
									: __( 'Version 2.0 is ready. It relays streams through your own server first.', 'radio-player' ) );
								?>
							</span>
							<span class="rpn__why" hidden></span>
							<button type="button" class="rpn-rowmsg__link" data-rpn-update="<?php echo esc_attr( $key ); ?>"><?php esc_html_e( 'Update now', 'radio-player' ); ?></button>
						</div>
					</td>
				</tr>
				<?php
			} );
		}
	}

	private function print_assets() {
		if ( $this->printed_assets ) {
			return;
		}

		$this->printed_assets = true;

		$config = [
			'ajax'  => admin_url( 'admin-ajax.php' ),
			'nonce' => wp_create_nonce( 'radio-player-notice' ),
			'i18n'  => [
				'updating'   => __( 'Updating…', 'radio-player' ),
				'updatingOf' => __( 'Updating the add-on…', 'radio-player' ),
				'failed'     => __( 'The update didn’t finish', 'radio-player' ),
				'failedWhy'  => __( 'Your server couldn’t finish the update. Nothing was changed.', 'radio-player' ),
				'retry'      => __( 'Try again', 'radio-player' ),
				'download'   => __( 'Download the zip', 'radio-player' ),
				'reload'     => __( 'Reload the page', 'radio-player' ),
				'done'       => __( 'Updated', 'radio-player' ),
			],
		];
		?>
		<style id="rpn-css">
			.rpn{margin:16px 32px;border-radius:14px;background:#fff;border:1px solid #e2e8f0;box-shadow:0 1px 2px rgba(15,23,42,.04);font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;font-size:14px;line-height:1.45;color:#1e293b;position:relative}
			.rpn *,.rpn-rowmsg *{box-sizing:border-box}
			.rpn.notice{padding:0;border-left-width:1px;border-radius:12px;margin:12px 0 4px}
			body.radio-player_page_radio-player-dashboard .rpn{margin:20px 40px 0}
			.rpn--suggest{border-color:#bbf7d0}.rpn--warning{border-color:#fde68a}.rpn--danger{border-color:#fecaca}.rpn--offer{border-color:#ddd6fe}.rpn--done{border-color:#bbf7d0}
			.rpn__row{display:flex;flex-wrap:wrap;align-items:center;gap:14px;padding:14px 16px}
			.rpn__icon{width:40px;height:40px;border-radius:11px;background:#15803d;color:#fff;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0}
			.rpn--warning .rpn__icon{background:#b45309}.rpn--danger .rpn__icon{background:#b91c1c}.rpn--offer .rpn__icon{background:#6d28d9}.rpn--done .rpn__icon{background:#15803d}
			.rpn__text{flex:1 1 320px;min-width:0;display:flex;flex-direction:column;gap:2px}
			.rpn__title{font-size:14px;font-weight:600;color:#1e293b}
			.rpn__why{font-size:13px;color:#475569}
			.rpn__bar{display:block;height:6px;margin-top:6px;border-radius:6px;background:#f1f5f9;overflow:hidden}
			.rpn__bar[hidden]{display:none}
			.rpn__bar span{display:block;width:40%;height:6px;border-radius:6px;background:#15803d;animation:rpn-slide 1.2s ease-in-out infinite}
			@keyframes rpn-slide{0%{margin-left:-40%}100%{margin-left:100%}}
			@media (prefers-reduced-motion:reduce){.rpn__bar span{animation:none;width:100%}}
			.rpn__actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
			.rpn__btn{display:inline-flex;align-items:center;gap:7px;height:36px;padding:0 12px;border-radius:9px;border:1px solid #e2e8f0;background:#fff;color:#334155;font:inherit;font-size:13px;font-weight:500;text-decoration:none;cursor:pointer;white-space:nowrap}
			.rpn__btn:hover{background:#f8fafc;color:#1e293b}
			.rpn__btn:focus-visible,.rpn__x:focus-visible,.rpn__menu button:focus-visible,.rpn-rowmsg__link:focus-visible{outline:2px solid #15803d;outline-offset:2px;box-shadow:none}
			.rpn__btn svg{width:14px;height:14px}
			.rpn__btn--primary{padding:0 14px;border-color:#15803d;background:#15803d;color:#fff}
			.rpn__btn--primary:hover{background:#166534;border-color:#166534;color:#fff}
			.rpn--offer .rpn__btn--primary{background:#6d28d9;border-color:#6d28d9}
			.rpn--offer .rpn__btn--primary:hover{background:#5b21b6;border-color:#5b21b6}
			.rpn__btn[disabled]{background:#e2e8f0;border-color:#e2e8f0;color:#475569;cursor:default}
			.rpn__close{position:relative;display:inline-flex}
			.rpn__x{width:36px;height:36px;border-radius:9px;border:1px solid transparent;background:transparent;color:#64748b;display:inline-flex;align-items:center;justify-content:center;cursor:pointer}
			.rpn__x svg{width:16px;height:16px}
			.rpn__x:hover,.rpn__x[aria-expanded="true"]{background:#f8fafc;border-color:#e2e8f0;color:#334155}
			.rpn__menu{position:absolute;top:42px;right:0;z-index:50;width:220px;padding:6px;border-radius:12px;background:#fff;border:1px solid #e2e8f0;box-shadow:0 10px 30px rgba(15,23,42,.12);display:flex;flex-direction:column}
			.rpn__menu[hidden]{display:none}
			.rpn__menu button{text-align:left;height:36px;padding:0 10px;border-radius:8px;border:0;background:transparent;color:#1e293b;font:inherit;font-size:13px;cursor:pointer}
			.rpn__menu button:hover{background:#f1f5f9}
			.rpn__list{list-style:none;margin:0;padding:4px 16px 12px 70px;display:flex;flex-direction:column}
			.rpn__list[hidden]{display:none}
			.rpn__list li{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin:0;padding:8px 0;border-top:1px solid #f1f5f9;font-size:13px;color:#475569}
			.rpn__list strong{font-weight:600;color:#1e293b;margin-right:4px}
			.rpn__list a{color:#15803d;font-weight:500;text-decoration:none}
			.rpn__list a:hover{color:#166534;text-decoration:underline}
			.rpn.is-leaving{opacity:0;transition:opacity .2s}
			body:has(.rp-builder) .rpn--suggest,body:has(.rp-builder) .rpn--offer{display:none}
			.rpn-row td{padding:0!important;box-shadow:none!important}
			.rpn-rowmsg{display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:10px 14px 10px 40px;background:#fffbeb;border-top:1px solid #fde68a;font-size:13px;color:#1e293b}
			.rpn-rowmsg svg{width:16px;height:16px;color:#b45309;flex-shrink:0}
			.rpn-rowmsg .rpn__title{flex:1 1 300px;font-weight:400;font-size:13px}
			.rpn-rowmsg .rpn__why:not([hidden]){flex:1 1 100%;order:5}
			.rpn-rowmsg__link{border:0;background:none;padding:0;color:#15803d;font:inherit;font-weight:600;cursor:pointer}
			.rpn-rowmsg__link:hover{color:#166534;text-decoration:underline}
			.rpn-rowmsg__link[disabled]{color:#475569;cursor:default;text-decoration:none}
			@media (max-width:1100px){.rpn{margin:16px 20px}}
			@media (max-width:782px){.rpn{margin:12px 10px}.rpn__list{padding-left:16px}}
		</style>
		<script id="rpn-js">
		(function () {
			var cfg = <?php echo wp_json_encode( $config ); ?>;

			function post(data) {
				var body = new URLSearchParams();
				Object.keys(data).forEach(function (k) { body.append(k, data[k]); });
				body.append('nonce', cfg.nonce);
				return fetch(cfg.ajax, {method: 'POST', credentials: 'same-origin', body: body})
					.then(function (r) { return r.json().catch(function () { return {success: false, data: {}}; }); });
			}

			function closeMenus(except) {
				document.querySelectorAll('.rpn__menu').forEach(function (m) {
					if (m === except) return;
					m.hidden = true;
					var b = m.parentNode.querySelector('[data-rpn-menu]');
					if (b) b.setAttribute('aria-expanded', 'false');
				});
			}

			function link(label, href, primary) {
				var a = document.createElement('a');
				a.className = 'rpn__btn' + (primary ? ' rpn__btn--primary' : '');
				a.href = href;
				a.textContent = label;
				return a;
			}

			function update(btn) {
				var box = btn.closest('[data-rpn]');
				var title = box.querySelector('.rpn__title');
				var why = box.querySelector('.rpn__why');
				var bar = box.querySelector('.rpn__bar');
				var actions = box.querySelector('.rpn__actions');
				var original = btn.getAttribute('data-label') || btn.textContent;

				btn.setAttribute('data-label', original);
				btn.disabled = true;
				btn.textContent = cfg.i18n.updating;
				if (bar) bar.hidden = false;
				box.querySelectorAll('[data-rpn-extra]').forEach(function (el) { el.remove(); });

				post({action: 'rp_notice_update_addon', addon: btn.getAttribute('data-rpn-update')}).then(function (res) {
					if (bar) bar.hidden = true;
					var data = res.data || {};

					if (res.success) {
						box.classList.remove('rpn--warning', 'rpn--danger');
						box.classList.add('rpn--done');
						title.textContent = data.title || cfg.i18n.done;
						if (why) { why.hidden = true; }
						btn.remove();
						if (actions) {
							var open = link(data.open || cfg.i18n.reload, data.open_url || window.location.href, false);
							actions.insertBefore(open, actions.firstChild);
						} else {
							btn = null;
							var reload = link(cfg.i18n.reload, window.location.href, false);
							reload.className = 'rpn-rowmsg__link';
							box.appendChild(reload);
						}
						return;
					}

					box.classList.remove('rpn--warning');
					box.classList.add('rpn--danger');
					if (box.classList.contains('rpn')) title.textContent = cfg.i18n.failed;
					if (why) { why.hidden = false; why.textContent = data.message || cfg.i18n.failedWhy; }
					btn.disabled = false;
					btn.textContent = cfg.i18n.retry;
					btn.classList.remove('rpn__btn--primary');

					if (data.download) {
						var dl = link(cfg.i18n.download, data.download, false);
						dl.setAttribute('data-rpn-extra', '1');
						dl.target = '_blank';
						dl.rel = 'noopener';
						if (!actions) dl.className = 'rpn-rowmsg__link';
						btn.parentNode.insertBefore(dl, btn.nextSibling);
					}
				}).catch(function () {
					if (bar) bar.hidden = true;
					btn.disabled = false;
					btn.textContent = cfg.i18n.retry;
					if (why) { why.hidden = false; why.textContent = cfg.i18n.failedWhy; }
				});
			}

			document.addEventListener('click', function (e) {
				var t = e.target.closest ? e.target : e.target.parentNode;
				if (!t || !t.closest) return;

				var menuBtn = t.closest('[data-rpn-menu]');
				if (menuBtn) {
					var menu = menuBtn.parentNode.querySelector('.rpn__menu');
					closeMenus(menu);
					menu.hidden = !menu.hidden;
					menuBtn.setAttribute('aria-expanded', menu.hidden ? 'false' : 'true');
					if (!menu.hidden) menu.querySelector('button').focus();
					return;
				}

				var dismiss = t.closest('[data-rpn-dismiss]');
				if (dismiss) {
					var box = dismiss.closest('[data-rpn]');
					post({action: 'rp_notice_dismiss', id: box.getAttribute('data-rpn'), 'for': dismiss.getAttribute('data-rpn-dismiss')});
					box.classList.add('is-leaving');
					setTimeout(function () { box.remove(); }, 220);
					return;
				}

				var toggle = t.closest('[data-rpn-toggle]');
				if (toggle) {
					var list = toggle.closest('[data-rpn]').querySelector('.rpn__list');
					list.hidden = !list.hidden;
					toggle.setAttribute('aria-expanded', list.hidden ? 'false' : 'true');
					return;
				}

				var up = t.closest('[data-rpn-update]');
				if (up && !up.disabled) {
					update(up);
					return;
				}

				closeMenus();
			});

			document.addEventListener('keydown', function (e) {
				if (e.key === 'Escape') closeMenus();
			});
		})();
		</script>
		<?php
	}

	public static function instance() {
		if ( null === self::$instance ) {
			self::$instance = new self();
		}

		return self::$instance;
	}
}

Radio_Player_Notices::instance();
