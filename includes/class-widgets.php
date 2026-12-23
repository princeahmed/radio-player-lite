<?php
/**
 * Standalone widgets: Now Playing and Track History.
 *
 * Shortcodes:
 *   [radio_player_now_playing player="12" station="st_abc" layout="card|inline"]
 *   [radio_player_history player="12" station="st_abc" limit="20" layout="list|grid|compact" search="1"]
 *   [radio_player_schedule player="12" station="st_abc" view="week|list" title=""]  (PRO)
 *
 * Also registered as blocks (radio-player/now-playing, radio-player/history).
 *
 * @since 3.0.0
 */

defined( 'ABSPATH' ) || exit();

class Radio_Player_Widgets {

	private static $instance = null;

	public function __construct() {
		add_action( 'init', [ $this, 'register' ] );
	}

	public function register() {
		add_shortcode( 'radio_player_now_playing', [ $this, 'now_playing' ] );
		add_shortcode( 'radio_player_history', [ $this, 'history' ] );
		add_shortcode( 'radio_player_schedule', [ $this, 'schedule' ] );

		if ( function_exists( 'register_block_type' ) ) {
			wp_register_script(
				'radio-player-widget-blocks',
				RADIO_PLAYER_URL . '/block/widgets.js',
				[ 'wp-blocks', 'wp-element', 'wp-components', 'wp-block-editor', 'wp-i18n' ],
				RADIO_PLAYER_VERSION,
				true
			);

			wp_localize_script( 'radio-player-widget-blocks', 'radioPlayerBlocks', [
				'isPro'   => radio_player()->is_pro_active(),
				'players' => is_admin() ? $this->players_for_editor() : [],
			] );

			register_block_type( 'radio-player/now-playing', [
				'editor_script'   => 'radio-player-widget-blocks',
				'render_callback' => [ $this, 'render_now_playing_block' ],
				'attributes'      => [
					'player'  => [ 'type' => 'number', 'default' => 0 ],
					'station' => [ 'type' => 'string', 'default' => '' ],
					'layout'  => [ 'type' => 'string', 'default' => 'card' ],
				],
			] );

			register_block_type( 'radio-player/schedule', [
				'editor_script'   => 'radio-player-widget-blocks',
				'render_callback' => [ $this, 'render_schedule_block' ],
				'attributes'      => [
					'player'  => [ 'type' => 'number', 'default' => 0 ],
					'station' => [ 'type' => 'string', 'default' => '' ],
					'view'    => [ 'type' => 'string', 'default' => 'week' ],
				],
			] );

			register_block_type( 'radio-player/history', [
				'editor_script'   => 'radio-player-widget-blocks',
				'render_callback' => [ $this, 'render_history_block' ],
				'attributes'      => [
					'player'  => [ 'type' => 'number', 'default' => 0 ],
					'station' => [ 'type' => 'string', 'default' => '' ],
					'limit'   => [ 'type' => 'number', 'default' => 10 ],
					'layout'  => [ 'type' => 'string', 'default' => 'list' ],
					'search'  => [ 'type' => 'boolean', 'default' => false ],
				],
			] );
		}
	}

	private function players_for_editor(): array {
		$list = [];

		foreach ( (array) radio_player_get_players() as $player ) {
			$stations = [];
			foreach ( (array) ( $player['config']['stations'] ?? [] ) as $station ) {
				if ( ! empty( $station['uid'] ) ) {
					$stations[] = [ 'uid' => $station['uid'], 'title' => $station['title'] ?? '' ];
				}
			}

			$list[] = [ 'id' => (int) $player['id'], 'title' => $player['title'], 'stations' => $stations ];
		}

		return $list;
	}

	/**
	 * Resolve the stations a widget shows.
	 */
	private function resolve_stations( $player_id, $station_uid ): array {
		$stations = [];

		if ( $station_uid ) {
			foreach ( array_filter( array_map( 'sanitize_key', explode( ',', $station_uid ) ) ) as $uid ) {
				$station = Radio_Player_Stations::get( $uid );
				if ( $station ) {
					$stations[] = $station;
				}
			}
		} elseif ( $player_id ) {
			foreach ( Radio_Player_Stations::all() as $station ) {
				if ( (int) $station['player_id'] === (int) $player_id ) {
					$stations[] = $station;
				}
			}
		}

		return array_map( static function ( $s ) {
			return [
				'uid'       => $s['uid'],
				'title'     => $s['title'] ?? '',
				'thumbnail' => $s['thumbnail'] ?? '',
				'player_id' => $s['player_id'],
				'index'     => $s['index'],
				'history'   => ! empty( $s['history'] ),
			];
		}, $stations );
	}

	/**
	 * Player configs for the stations a widget shows (so its play button can start them).
	 */
	private function players_config( array $stations ): array {
		$players = [];

		foreach ( $stations as $station ) {
			$pid = (int) $station['player_id'];

			if ( isset( $players[ $pid ] ) ) {
				continue;
			}

			$player = radio_player_get_players( $pid );
			if ( empty( $player['config'] ) ) {
				continue;
			}

			$config       = Radio_Player_Stations::normalize_config( (array) $player['config'] );
			$config['id'] = $pid;
			$history      = Radio_Player_Stations::player_has_history( $config );

			foreach ( (array) $config['stations'] as $i => $s ) {
				$config['stations'][ $i ]['history'] = $history;
			}

			$players[ $pid ] = $config;
		}

		return $players;
	}

	private function output( string $type, array $config ): string {
		Radio_Player_Enqueue::instance()->frontend_scripts();

		return sprintf(
			'<div class="radio-player-widget radio-player-widget--%1$s" data-widget="%1$s" data-config="%2$s"></div>',
			esc_attr( $type ),
			esc_attr( base64_encode( wp_json_encode( $config ) ) )
		);
	}

	public function now_playing( $atts ): string {
		$atts = shortcode_atts( [
			'player'  => 0,
			'station' => '',
			'layout'  => 'card',
		], $atts, 'radio_player_now_playing' );

		$stations = $this->resolve_stations( absint( $atts['player'] ), (string) $atts['station'] );

		if ( empty( $stations ) ) {
			return current_user_can( 'edit_posts' ) ? '<p class="radio-player-widget-notice">' . esc_html__( 'Radio Player: choose a player or station for the Now Playing widget.', 'radio-player' ) . '</p>' : '';
		}

		return $this->output( 'now-playing', [
			'stations' => $stations,
			'players'  => $this->players_config( $stations ),
			'layout'   => sanitize_key( $atts['layout'] ),
		] );
	}

	public function history( $atts ): string {
		$atts = shortcode_atts( [
			'player'  => 0,
			'station' => '',
			'limit'   => 10,
			'layout'  => 'list',
			'search'  => '0',
		], $atts, 'radio_player_history' );

		if ( ! radio_player()->is_pro_active() ) {
			return current_user_can( 'edit_posts' ) ? '<p class="radio-player-widget-notice">' . esc_html__( 'Radio Player: the Track History widget requires PRO.', 'radio-player' ) . '</p>' : '';
		}

		$stations = array_values( array_filter( $this->resolve_stations( absint( $atts['player'] ), (string) $atts['station'] ), static function ( $s ) {
			return $s['history'];
		} ) );

		if ( empty( $stations ) ) {
			return current_user_can( 'edit_posts' ) ? '<p class="radio-player-widget-notice">' . esc_html__( 'Radio Player: enable "Recently Played" in the player\'s Features tab to collect track history for this station.', 'radio-player' ) . '</p>' : '';
		}

		return $this->output( 'history', [
			'stations' => $stations,
			'players'  => $this->players_config( $stations ),
			'limit'    => max( 1, min( 100, absint( $atts['limit'] ) ) ),
			'layout'   => sanitize_key( $atts['layout'] ),
			'search'   => filter_var( $atts['search'], FILTER_VALIDATE_BOOLEAN ),
		] );
	}

	/**
	 * Program schedule of one station (the first station with programs when none is chosen).
	 */
	public function schedule( $atts ): string {
		$atts = shortcode_atts( [
			'player'  => 0,
			'station' => '',
			'view'    => 'week',
			'title'   => '',
		], $atts, 'radio_player_schedule' );

		if ( ! radio_player()->is_pro_active() ) {
			return current_user_can( 'edit_posts' ) ? '<p class="radio-player-widget-notice">' . esc_html__( 'Radio Player: the Program Schedule requires PRO.', 'radio-player' ) . '</p>' : '';
		}

		$stations = $this->resolve_stations( absint( $atts['player'] ), (string) $atts['station'] );
		$found    = null;

		foreach ( $stations as $s ) {
			$player = radio_player_get_players( (int) $s['player_id'] );
			$config = $player['config']['stations'][ (int) $s['index'] ] ?? [];
			if ( ! empty( $config['programs'] ) ) {
				$found = [
					'title'     => $s['title'],
					'thumbnail' => $s['thumbnail'],
					'programs'  => array_values( (array) $config['programs'] ),
				];
				break;
			}
		}

		if ( ! $found ) {
			return current_user_can( 'edit_posts' ) ? '<p class="radio-player-widget-notice">' . esc_html__( 'Radio Player: add programs to the station in the player builder (Schedule step) to show its schedule.', 'radio-player' ) . '</p>' : '';
		}

		return $this->output( 'schedule', [
			'tz'      => wp_timezone_string(),
			'station' => $found,
			'view'    => 'list' === $atts['view'] ? 'list' : 'week',
			'title'   => sanitize_text_field( $atts['title'] ),
		] );
	}

	public function render_schedule_block( $attributes ): string {
		return $this->schedule( [
			'player'  => $attributes['player'] ?? 0,
			'station' => $attributes['station'] ?? '',
			'view'    => $attributes['view'] ?? 'week',
		] );
	}

	public function render_now_playing_block( $attributes ): string {
		return $this->now_playing( [
			'player'  => $attributes['player'] ?? 0,
			'station' => $attributes['station'] ?? '',
			'layout'  => $attributes['layout'] ?? 'card',
		] );
	}

	public function render_history_block( $attributes ): string {
		return $this->history( [
			'player'  => $attributes['player'] ?? 0,
			'station' => $attributes['station'] ?? '',
			'limit'   => $attributes['limit'] ?? 10,
			'layout'  => $attributes['layout'] ?? 'list',
			'search'  => ! empty( $attributes['search'] ) ? '1' : '0',
		] );
	}

	public static function instance() {
		if ( null === self::$instance ) {
			self::$instance = new self();
		}

		return self::$instance;
	}
}

Radio_Player_Widgets::instance();
