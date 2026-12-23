<?php

defined( 'ABSPATH' ) || exit();

class Radio_Player_Block {
	/**
	 * @var null
	 */
	protected static $instance = null;

	public function __construct() {
		add_action( 'init', [ $this, 'register_block' ] );

		// Player styles inside the (iframed) block editor canvas.
		add_action( 'enqueue_block_assets', [ $this, 'editor_canvas_styles' ] );
	}

	public function editor_canvas_styles() {
		if ( ! is_admin() ) {
			return;
		}

		wp_enqueue_style( 'radio-player-frontend', RADIO_PLAYER_ASSETS . '/css/frontend.css', [], RADIO_PLAYER_VERSION );
	}

	public function register_block() {
		register_block_type( RADIO_PLAYER_PATH . '/block/build/radio-player', [
			'render_callback' => [ $this, 'radio_player_render_block' ],
		] );
	}

	public function radio_player_render_block( $attributes ) {

		$id        = ! empty( $attributes['id'] ) ? absint( $attributes['id'] ) : 0;
		$alignment = ! empty( $attributes['align'] ) ? sanitize_key( $attributes['align'] ) : 'center';
		$alignment = in_array( $alignment, [ 'left', 'center', 'right', 'wide', 'full' ], true ) ? $alignment : 'center';

		return sprintf( '<div class="align%s">%s</div>', esc_attr( $alignment ), do_shortcode( sprintf( '[radio_player id="%d"]', $id ) ) );
	}

	/**
	 * @return Radio_Player_Block|null
	 */
	public static function instance() {
		if ( is_null( self::$instance ) ) {
			self::$instance = new self();
		}

		return self::$instance;
	}

}

Radio_Player_Block::instance();

