<?php
/**
 * Page builder support (3.0): Divi, Beaver Builder, WPBakery, Bricks and classic widgets
 * (SiteOrigin and widget areas). Every builder shows the same four components and renders
 * them through the plugin's shortcodes, so output is identical everywhere.
 */

defined( 'ABSPATH' ) || exit();

class Radio_Player_Integrations {

	private static $instance = null;

	public function __construct() {
		add_action( 'widgets_init', [ $this, 'classic_widgets' ] );
		add_action( 'et_builder_ready', [ $this, 'divi' ] );
		add_action( 'divi_module_library_modules_dependency_tree', [ $this, 'divi5' ] );
		add_action( 'divi_visual_builder_assets_before_enqueue_scripts', [ $this, 'divi5_assets' ] );
		add_action( 'wp_head', [ $this, 'divi5_data' ], 1 );
		add_action( 'init', [ $this, 'beaver' ], 20 );
		add_action( 'init', [ $this, 'bricks' ], 11 );
		add_action( 'vc_before_init', [ $this, 'wpbakery' ] );
		add_action( 'wp_enqueue_scripts', [ $this, 'builder_scripts' ], 20 );
		add_action( 'rest_api_init', [ $this, 'rest_routes' ] );
	}

	/**
	 * The components every builder gets, with their fields.
	 */
	public static function components(): array {
		$player  = [ 'type' => 'select', 'label' => __( 'Player', 'radio-player' ), 'options' => 'players', 'default' => '0' ];
		$station = [ 'type' => 'select', 'label' => __( 'Station', 'radio-player' ), 'options' => 'stations', 'default' => '' ];

		return [
			'player'      => [
				'title'       => __( 'Radio Player', 'radio-player' ),
				'description' => __( 'A radio player you built in Radio Player.', 'radio-player' ),
				'icon'        => 'format-audio',
				'fields'      => [ 'id' => $player ],
			],
			'now_playing' => [
				'title'       => __( 'Now Playing', 'radio-player' ),
				'description' => __( 'The song that is playing on a station.', 'radio-player' ),
				'icon'        => 'controls-play',
				'fields'      => [
					'player'  => $player,
					'station' => $station,
					'layout'  => [ 'type' => 'select', 'label' => __( 'Style', 'radio-player' ), 'default' => 'card', 'options' => [ 'card' => __( 'Card', 'radio-player' ), 'inline' => __( 'Inline', 'radio-player' ) ] ],
				],
			],
			'history'     => [
				'title'       => __( 'Song History', 'radio-player' ),
				'description' => __( 'Recently played songs of a station (PRO).', 'radio-player' ),
				'icon'        => 'backup',
				'fields'      => [
					'player'  => $player,
					'station' => $station,
					'limit'   => [ 'type' => 'number', 'label' => __( 'Songs to show', 'radio-player' ), 'default' => '10', 'min' => 3, 'max' => 100 ],
					'layout'  => [ 'type' => 'select', 'label' => __( 'Style', 'radio-player' ), 'default' => 'list', 'options' => [ 'list' => __( 'List', 'radio-player' ), 'grid' => __( 'Grid', 'radio-player' ), 'compact' => __( 'Compact', 'radio-player' ) ] ],
					'search'  => [ 'type' => 'toggle', 'label' => __( 'Search and date filter', 'radio-player' ), 'default' => '' ],
				],
			],
			'schedule'    => [
				'title'       => __( 'Program Schedule', 'radio-player' ),
				'description' => __( 'The programs of a station, by day (PRO).', 'radio-player' ),
				'icon'        => 'calendar-alt',
				'fields'      => [
					'player'  => $player,
					'station' => $station,
					'view'    => [ 'type' => 'select', 'label' => __( 'View', 'radio-player' ), 'default' => 'week', 'options' => [ 'week' => __( 'Week', 'radio-player' ), 'list' => __( 'List', 'radio-player' ) ] ],
					'title'   => [ 'type' => 'text', 'label' => __( 'Title', 'radio-player' ), 'default' => '' ],
				],
			],
		];
	}

	public static function player_options(): array {
		$options = [ '0' => __( 'Select a player', 'radio-player' ) ];

		foreach ( (array) radio_player_get_players() as $player ) {
			$options[ (string) $player['id'] ] = $player['title'];
		}

		return $options;
	}

	public static function station_options(): array {
		$options = [ '' => __( 'All stations of the player', 'radio-player' ) ];

		foreach ( Radio_Player_Stations::all( false ) as $uid => $station ) {
			$options[ (string) $uid ] = sprintf( '%s (#%d)', $station['title'] ?? $uid, $station['player_id'] );
		}

		return $options;
	}

	/**
	 * Options of a field, resolved.
	 */
	public static function options( array $field ): array {
		if ( 'players' === ( $field['options'] ?? '' ) ) {
			return self::player_options();
		}
		if ( 'stations' === ( $field['options'] ?? '' ) ) {
			return self::station_options();
		}

		return (array) ( $field['options'] ?? [] );
	}

	private static function truthy( $value ): bool {
		return in_array( strtolower( (string) $value ), [ '1', 'on', 'yes', 'true' ], true );
	}

	/**
	 * Render a component from builder settings.
	 */
	public static function render( string $type, $settings ): string {
		$settings   = (array) $settings;
		$components = self::components();

		if ( empty( $components[ $type ] ) ) {
			return '';
		}

		$get = static function ( $key ) use ( $settings, $components, $type ) {
			$value = $settings[ $key ] ?? ( $components[ $type ]['fields'][ $key ]['default'] ?? '' );

			return is_scalar( $value ) ? (string) $value : '';
		};

		// Player ids may arrive prefixed ("p12"): some builders reorder numeric option keys.
		$player_id = absint( preg_replace( '/\D/', '', $get( 'player' === $type ? 'id' : 'player' ) ) );

		if ( 'player' === $type ) {
			if ( ! $player_id ) {
				return current_user_can( 'edit_posts' ) ? '<p class="radio-player-widget-notice">' . esc_html__( 'Radio Player: choose a player.', 'radio-player' ) . '</p>' : '';
			}

			return do_shortcode( sprintf( '[radio_player id="%d"]', $player_id ) );
		}

		$station = sanitize_text_field( $get( 'station' ) );

		if ( 'now_playing' === $type ) {
			return do_shortcode( sprintf( '[radio_player_now_playing player="%d" station="%s" layout="%s"]', $player_id, esc_attr( $station ), esc_attr( sanitize_key( $get( 'layout' ) ) ) ) );
		}

		if ( 'history' === $type ) {
			return do_shortcode( sprintf( '[radio_player_history player="%d" station="%s" limit="%d" layout="%s" search="%d"]', $player_id, esc_attr( $station ), max( 1, absint( $get( 'limit' ) ) ), esc_attr( sanitize_key( $get( 'layout' ) ) ), self::truthy( $get( 'search' ) ) ? 1 : 0 ) );
		}

		return do_shortcode( sprintf( '[radio_player_schedule player="%d" station="%s" view="%s" title="%s"]', $player_id, esc_attr( $station ), esc_attr( sanitize_key( $get( 'view' ) ) ), esc_attr( sanitize_text_field( $get( 'title' ) ) ) ) );
	}

	/**
	 * True while a visual builder is editing the page.
	 */
	public static function is_builder(): bool {
		if ( function_exists( 'et_core_is_fb_enabled' ) && et_core_is_fb_enabled() ) {
			return true;
		}
		if ( class_exists( 'FLBuilderModel' ) && FLBuilderModel::is_builder_active() ) {
			return true;
		}
		if ( function_exists( 'bricks_is_builder' ) && bricks_is_builder() ) {
			return true;
		}
		if ( function_exists( 'vc_is_inline' ) && vc_is_inline() ) {
			return true;
		}

		return false;
	}

	/**
	 * Builders insert modules without a page load, so the player script has to be on the
	 * page already, and new players have to be mounted when they appear.
	 */
	public function builder_scripts() {
		if ( ! self::is_builder() ) {
			return;
		}

		Radio_Player_Enqueue::instance()->frontend_scripts();
		wp_enqueue_script( 'radio-player-builders', RADIO_PLAYER_URL . '/integrations/assets/builders.js', [ 'radio-player-frontend' ], RADIO_PLAYER_VERSION, true );
	}

	public function classic_widgets() {
		require_once RADIO_PLAYER_PATH . '/integrations/class-classic-widget.php';

		foreach ( array_keys( self::components() ) as $type ) {
			register_widget( new Radio_Player_Classic_Widget( $type ) );
		}
	}

	/** True on Divi 5, where modules are blocks, not shortcodes. */
	public static function is_divi5(): bool {
		return function_exists( 'et_builder_d5_enabled' ) && et_builder_d5_enabled() && interface_exists( '\\ET\\Builder\\Framework\\DependencyManagement\\Interfaces\\DependencyInterface' );
	}

	public function divi() {
		// Divi 5 gets the native modules instead (see divi5()).
		if ( ! class_exists( 'ET_Builder_Module' ) || self::is_divi5() ) {
			return;
		}

		require_once RADIO_PLAYER_PATH . '/integrations/divi/modules.php';
	}

	/** Register the native Divi 5 modules. */
	public function divi5( $dependency_tree ) {
		if ( ! self::is_divi5() ) {
			return;
		}

		require_once RADIO_PLAYER_PATH . '/integrations/divi5/class-modules.php';

		foreach ( array_keys( self::components() ) as $type ) {
			$dependency_tree->add_dependency( new Radio_Player_Divi5_Module( $type ) );
		}
	}

	/** Player and station lists in the shape Divi 5 select fields expect. */
	private static function divi5_options( array $options, string $prefix = '' ): array {
		$out = [];

		foreach ( $options as $value => $label ) {
			$out[ $prefix . $value ] = [ 'label' => (string) $label ];
		}

		return $out;
	}

	/** Load the Visual Builder script of the Divi 5 modules. */
	public function divi5_assets() {
		if ( ! self::is_divi5() || ! function_exists( 'et_core_is_fb_enabled' ) || ! et_core_is_fb_enabled() || ! class_exists( '\\ET\\Builder\\VisualBuilder\\Assets\\PackageBuildManager' ) ) {
			return;
		}

		\ET\Builder\VisualBuilder\Assets\PackageBuildManager::register_package_build(
			[
				'name'    => 'radio-player-divi5',
				'version' => RADIO_PLAYER_VERSION . '.' . (int) @filemtime( RADIO_PLAYER_PATH . '/integrations/divi5/visual-builder.js' ),
				'script'  => [
					'src'                => RADIO_PLAYER_URL . '/integrations/divi5/visual-builder.js',
					'deps'               => [ 'react', 'jquery', 'divi-module-library', 'wp-hooks', 'divi-rest' ],
					'enqueue_top_window' => false,
					'enqueue_app_window' => true,
				],
			]
		);
	}

	/** Data the Divi 5 Visual Builder script needs. */
	public function divi5_data() {
		if ( ! self::is_divi5() || ! function_exists( 'et_core_is_fb_enabled' ) || ! et_core_is_fb_enabled() ) {
			return;
		}

		$modules = [];

		foreach ( array_keys( self::components() ) as $type ) {
			$file = RADIO_PLAYER_PATH . '/integrations/divi5/modules/' . str_replace( '_', '-', $type ) . '/module.json';
			$json = json_decode( (string) file_get_contents( $file ), true );

			if ( $json ) {
				$modules[ $type ] = $json;
			}
		}

		$data = [
			'restUrl'  => esc_url_raw( rest_url( 'radio-player/v1/integrations/render' ) ),
			'nonce'    => wp_create_nonce( 'wp_rest' ),
			// Divi reorders numeric option keys, so player ids get a prefix.
			'players'  => self::divi5_options( self::player_options(), 'p' ),
			'stations' => self::divi5_options( self::station_options() ),
			'modules'  => $modules,
			'i18n'     => [
				'loading' => __( 'Loading Radio Player…', 'radio-player' ),
				'choose'  => __( 'Radio Player: choose a player.', 'radio-player' ),
			],
		];

		echo '<script>window.radioPlayerDivi5 = ' . wp_json_encode( $data ) . ';</script>' . "\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	}

	/** REST: the markup of a component, for builder previews. */
	public function rest_render( $request ) {
		$type     = sanitize_key( $request->get_param( 'type' ) );
		$settings = json_decode( (string) $request->get_param( 'settings' ), true );

		return rest_ensure_response( [ 'html' => self::render( $type, is_array( $settings ) ? $settings : [] ) ] );
	}

	public function beaver() {
		if ( ! class_exists( 'FLBuilder' ) ) {
			return;
		}

		require_once RADIO_PLAYER_PATH . '/integrations/beaver/class-fields.php';

		foreach ( [ 'player', 'now-playing', 'history', 'schedule' ] as $slug ) {
			require_once RADIO_PLAYER_PATH . "/integrations/beaver/radio-player-{$slug}/radio-player-{$slug}.php";
		}
	}

	public function bricks() {
		if ( ! class_exists( '\Bricks\Elements' ) ) {
			return;
		}

		$file = RADIO_PLAYER_PATH . '/integrations/bricks/elements.php';

		foreach ( [ 'player' => 'Radio_Player_Bricks_Player', 'now_playing' => 'Radio_Player_Bricks_Now_Playing', 'history' => 'Radio_Player_Bricks_History', 'schedule' => 'Radio_Player_Bricks_Schedule' ] as $type => $class ) {
			\Bricks\Elements::register_element( $file, 'radio-player-' . str_replace( '_', '-', $type ), $class );
		}
	}

	/**
	 * WPBakery: map the plugin's shortcodes, so they appear as elements with settings.
	 */
	public function wpbakery() {
		if ( ! function_exists( 'vc_map' ) ) {
			return;
		}

		$bases = [ 'player' => 'radio_player', 'now_playing' => 'radio_player_now_playing', 'history' => 'radio_player_history', 'schedule' => 'radio_player_schedule' ];

		foreach ( self::components() as $type => $component ) {
			$params = [];

			foreach ( $component['fields'] as $name => $field ) {
				$param = [ 'heading' => $field['label'], 'param_name' => $name, 'std' => $field['default'], 'admin_label' => true ];

				if ( 'select' === $field['type'] ) {
					$param['type']  = 'dropdown';
					$param['value'] = array_flip( array_map( 'strval', self::options( $field ) ) );
				} elseif ( 'toggle' === $field['type'] ) {
					$param['type']  = 'checkbox';
					$param['value'] = [ __( 'Yes', 'radio-player' ) => '1' ];
				} else {
					$param['type'] = 'textfield';
				}

				$params[] = $param;
			}

			vc_map( [
				'name'        => $component['title'],
				'description' => $component['description'],
				'base'        => $bases[ $type ],
				'category'    => 'Radio Player',
				'icon'        => 'dashicons dashicons-' . $component['icon'],
				'params'      => $params,
			] );
		}
	}

	/**
	 * Every way to show the components, with its state on this site (Settings > Integrations).
	 */
	public static function builders(): array {
		$plugin = static function ( $file ) {
			return file_exists( WP_PLUGIN_DIR . '/' . $file );
		};

		$state = static function ( $active, $installed ) {
			return $active ? 'active' : ( $installed ? 'inactive' : 'missing' );
		};

		return [
			[ 'key' => 'shortcode', 'name' => __( 'Shortcode', 'radio-player' ), 'status' => 'always' ],
			[ 'key' => 'block', 'name' => __( 'Block editor', 'radio-player' ), 'status' => 'active' ],
			[ 'key' => 'elementor', 'name' => 'Elementor', 'status' => $state( (bool) did_action( 'elementor/loaded' ), $plugin( 'elementor/elementor.php' ) ) ],
			[ 'key' => 'divi', 'name' => 'Divi', 'status' => $state( defined( 'ET_BUILDER_VERSION' ) || function_exists( 'et_setup_theme' ), wp_get_theme( 'Divi' )->exists() || $plugin( 'divi-builder/divi-builder.php' ) ) ],
			[ 'key' => 'beaver', 'name' => 'Beaver Builder', 'status' => $state( class_exists( 'FLBuilder' ), $plugin( 'beaver-builder-lite-version/fl-builder.php' ) || $plugin( 'bb-plugin/fl-builder.php' ) ) ],
			[ 'key' => 'wpbakery', 'name' => 'WPBakery', 'status' => $state( defined( 'WPB_VC_VERSION' ), $plugin( 'js_composer/js_composer.php' ) ) ],
			[ 'key' => 'bricks', 'name' => 'Bricks', 'status' => $state( defined( 'BRICKS_VERSION' ), wp_get_theme( 'bricks' )->exists() ) ],
			[ 'key' => 'widgets', 'name' => __( 'Widgets', 'radio-player' ), 'status' => 'always' ],
		];
	}

	public function rest_routes() {
		$can = static function () {
			return current_user_can( 'manage_options' );
		};

		register_rest_route( 'radio-player/v1', '/integrations', [
			'methods'             => 'GET',
			'permission_callback' => $can,
			'callback'            => function () {
				$players = [];
				foreach ( (array) radio_player_get_players() as $player ) {
					$players[] = [ 'id' => (int) $player['id'], 'title' => $player['title'] ];
				}

				return [ 'builders' => self::builders(), 'players' => $players, 'widgets_url' => admin_url( 'widgets.php' ) ];
			},
		] );

		register_rest_route( 'radio-player/v1', '/integrations/render', [
			'methods'             => 'GET',
			'permission_callback' => static function () {
				return current_user_can( 'edit_posts' );
			},
			'callback'            => [ $this, 'rest_render' ],
		] );

		register_rest_route( 'radio-player/v1', '/integrations/place', [
			'methods'             => 'POST',
			'permission_callback' => $can,
			'callback'            => [ $this, 'rest_place' ],
		] );
	}

	/**
	 * The shortcode of a component for a player.
	 */
	public static function shortcode( string $type, int $player ): string {
		switch ( $type ) {
			case 'now_playing':
				return sprintf( '[radio_player_now_playing player="%d"]', $player );
			case 'history':
				return sprintf( '[radio_player_history player="%d" limit="10"]', $player );
			case 'schedule':
				return sprintf( '[radio_player_schedule player="%d"]', $player );
		}

		return sprintf( '[radio_player id="%d"]', $player );
	}

	private static function prepend_content( int $post_id, string $markup ) {
		$post = get_post( $post_id );

		wp_update_post( [ 'ID' => $post_id, 'post_content' => $markup . "\n\n" . $post->post_content ] );
	}

	/**
	 * Put a component at the top of a page, in the builder's own format.
	 * Returns false when it was added as a plain shortcode instead.
	 */
	private static function insert( string $builder, string $type, int $player, int $post_id ): bool {
		$settings  = 'player' === $type ? [ 'id' => (string) $player ] : [ 'player' => (string) $player ];
		$shortcode = self::shortcode( $type, $player );
		$slug      = str_replace( '_', '-', $type );

		switch ( $builder ) {
			case 'block':
				$markup = 'player' === $type
					? sprintf( '<!-- wp:radio-player/radio-player {"id":%d} /-->', $player )
					: sprintf( '<!-- wp:radio-player/%s {"player":%d} /-->', $slug, $player );
				self::prepend_content( $post_id, $markup );

				return true;

			case 'elementor':
				if ( ! did_action( 'elementor/loaded' ) ) {
					break;
				}

				$id      = static function () {
					return substr( md5( uniqid( '', true ) ), 0, 7 );
				};
				$widget  = 'player' === $type
					? [ 'widgetType' => 'radio_player', 'settings' => [ 'player_id' => (string) $player ] ]
					: [ 'widgetType' => 'radio_player_' . $type, 'settings' => [ 'player' => (string) $player ] ];
				$element = [
					'id'       => $id(),
					'elType'   => 'container',
					'settings' => [],
					'elements' => [ array_merge( [ 'id' => $id(), 'elType' => 'widget', 'elements' => [] ], $widget ) ],
					'isInner'  => false,
				];

				$data = json_decode( (string) get_post_meta( $post_id, '_elementor_data', true ), true );
				$data = is_array( $data ) ? $data : [];
				array_unshift( $data, $element );

				update_post_meta( $post_id, '_elementor_data', wp_slash( wp_json_encode( $data ) ) );
				update_post_meta( $post_id, '_elementor_edit_mode', 'builder' );
				if ( defined( 'ELEMENTOR_VERSION' ) ) {
					update_post_meta( $post_id, '_elementor_version', ELEMENTOR_VERSION );
				}

				return true;

			case 'divi':
				if ( ! defined( 'ET_BUILDER_VERSION' ) && ! function_exists( 'et_setup_theme' ) ) {
					break;
				}

				$attr = 'player' === $type ? 'id' : 'player';

				// Divi 5 stores modules as blocks.
				if ( self::is_divi5() ) {
					$version = defined( 'ET_BUILDER_VERSION' ) ? ET_BUILDER_VERSION : '5.0.0';
					$wrap    = static function ( string $name, array $attrs ) use ( $version ) {
						return sprintf( '<!-- wp:divi/%s %s -->', $name, wp_json_encode( $attrs + [ 'builderVersion' => $version ] ) );
					};
					$label   = static function ( string $text ) {
						return [ 'module' => [ 'meta' => [ 'adminLabel' => [ 'desktop' => [ 'value' => $text ] ] ] ] ];
					};
					$module  = sprintf(
						'<!-- wp:radio-player/divi-%s %s /-->',
						$slug,
						wp_json_encode( [ 'player' => [ 'advanced' => [ $attr => [ 'desktop' => [ 'value' => 'p' . $player ] ] ] ], 'builderVersion' => $version ] )
					);
					$section = $wrap( 'section', $label( 'Section' ) ) . "\n"
					           . $wrap( 'row', $label( 'Row' ) ) . "\n"
					           . $wrap( 'column', [ 'module' => [ 'advanced' => [ 'type' => [ 'desktop' => [ 'value' => '4_4' ] ] ] ] ] ) . "\n"
					           . $module . "\n<!-- /wp:divi/column -->\n<!-- /wp:divi/row -->\n<!-- /wp:divi/section -->";

					$post   = get_post( $post_id );
					$marker = '<!-- wp:divi/placeholder -->';

					if ( false !== strpos( $post->post_content, $marker ) ) {
						$content = preg_replace( '/' . preg_quote( $marker, '/' ) . '/', $marker . $section . "\n", $post->post_content, 1 );
					} else {
						$content = $marker . $section . '<!-- /wp:divi/placeholder -->' . ( '' !== trim( $post->post_content ) ? "\n\n" . $post->post_content : '' );
					}

					wp_update_post( [ 'ID' => $post_id, 'post_content' => wp_slash( $content ) ] );
					update_post_meta( $post_id, '_et_pb_use_builder', 'on' );

					return true;
				}

				self::prepend_content( $post_id, sprintf( '[et_pb_section][et_pb_row][et_pb_column type="4_4"][radio_player_divi_%1$s %2$s="p%3$d"][/radio_player_divi_%1$s][/et_pb_column][/et_pb_row][/et_pb_section]', $type, $attr, $player ) );
				update_post_meta( $post_id, '_et_pb_use_builder', 'on' );

				return true;

			case 'wpbakery':
				if ( ! defined( 'WPB_VC_VERSION' ) ) {
					break;
				}

				self::prepend_content( $post_id, '[vc_row][vc_column]' . $shortcode . '[/vc_column][/vc_row]' );

				return true;

			case 'bricks':
				if ( ! defined( 'BRICKS_VERSION' ) ) {
					break;
				}

				$key      = defined( 'BRICKS_DB_PAGE_CONTENT' ) ? BRICKS_DB_PAGE_CONTENT : '_bricks_page_content_2';
				$elements = get_post_meta( $post_id, $key, true );
				$elements = is_array( $elements ) ? $elements : [];

				array_unshift( $elements, [
					'id'       => substr( md5( uniqid( '', true ) ), 0, 6 ),
					'name'     => 'radio-player-' . $slug,
					'parent'   => 0,
					'children' => [],
					'settings' => $settings,
				] );

				update_post_meta( $post_id, $key, $elements );
				update_post_meta( $post_id, '_bricks_editor_mode', 'bricks' );

				return true;

			case 'shortcode':
			case 'widgets':
				self::prepend_content( $post_id, $shortcode );

				return true;
		}

		// Beaver Builder turns the page content into a text module when it opens, so a shortcode is enough.
		self::prepend_content( $post_id, $shortcode );

		return false;
	}

	private static function edit_url( string $builder, int $post_id ): string {
		$link = get_permalink( $post_id );

		switch ( $builder ) {
			case 'elementor':
				if ( did_action( 'elementor/loaded' ) ) {
					return admin_url( 'post.php?post=' . $post_id . '&action=elementor' );
				}
				break;
			case 'divi':
				if ( defined( 'ET_BUILDER_VERSION' ) || function_exists( 'et_setup_theme' ) ) {
					return add_query_arg( 'et_fb', '1', $link );
				}
				break;
			case 'beaver':
				if ( class_exists( 'FLBuilder' ) ) {
					return add_query_arg( 'fl_builder', '', $link );
				}
				break;
			case 'bricks':
				if ( defined( 'BRICKS_VERSION' ) ) {
					return add_query_arg( 'bricks', 'run', $link );
				}
				break;
		}

		return (string) get_edit_post_link( $post_id, 'raw' );
	}

	public function rest_place( WP_REST_Request $request ) {
		$builder = sanitize_key( (string) $request['builder'] );
		$type    = sanitize_key( (string) $request['component'] );
		$player  = absint( $request['player'] );

		if ( empty( self::components()[ $type ] ) || ! in_array( $builder, wp_list_pluck( self::builders(), 'key' ), true ) ) {
			return new WP_Error( 'rp_invalid', __( 'Unknown component or builder.', 'radio-player' ), [ 'status' => 400 ] );
		}

		if ( ! $player || ! radio_player_get_players( $player ) ) {
			return new WP_Error( 'rp_no_player', __( 'Choose a player first.', 'radio-player' ), [ 'status' => 400 ] );
		}

		if ( 'existing' === $request['mode'] ) {
			$post_id = absint( $request['page'] );
			$post    = $post_id ? get_post( $post_id ) : null;

			if ( ! $post || 'page' !== $post->post_type || ! current_user_can( 'edit_post', $post_id ) ) {
				return new WP_Error( 'rp_no_page', __( 'Choose a page first.', 'radio-player' ), [ 'status' => 400 ] );
			}
		} else {
			$title   = sanitize_text_field( (string) $request['title'] );
			$post_id = wp_insert_post( [
				'post_type'   => 'page',
				'post_status' => 'draft',
				'post_title'  => '' !== $title ? $title : self::components()[ $type ]['title'],
			], true );

			if ( is_wp_error( $post_id ) ) {
				return $post_id;
			}
		}

		$native = self::insert( $builder, $type, $player, (int) $post_id );

		return [
			'id'       => (int) $post_id,
			'title'    => get_the_title( $post_id ),
			'edit_url' => self::edit_url( $builder, (int) $post_id ),
			'native'   => $native,
		];
	}

	public static function instance() {
		if ( null === self::$instance ) {
			self::$instance = new self;
		}

		return self::$instance;
	}
}

Radio_Player_Integrations::instance();
