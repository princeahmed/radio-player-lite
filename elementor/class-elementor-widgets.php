<?php
/**
 * Elementor: Now Playing and Track History widgets (3.0).
 */

use Elementor\Controls_Manager;
use Elementor\Widget_Base;

defined( 'ABSPATH' ) || exit();

abstract class Radio_Player_Elementor_Base_Widget extends Widget_Base {

	public function get_categories() {
		return [ 'basic' ];
	}

	protected function player_options(): array {
		$options = [ 0 => esc_html__( 'Select Player', 'radio-player' ) ];

		foreach ( (array) radio_player_get_players() as $player ) {
			$options[ $player['id'] ] = $player['title'];
		}

		return $options;
	}

	protected function station_options(): array {
		$options = [ '' => esc_html__( 'All stations of the player', 'radio-player' ) ];

		foreach ( Radio_Player_Stations::all( false ) as $uid => $station ) {
			$options[ $uid ] = sprintf( '%s (#%d)', $station['title'] ?? $uid, $station['player_id'] );
		}

		return $options;
	}

	protected function source_controls() {
		$this->add_control( 'player', [
			'label'       => esc_html__( 'Player', 'radio-player' ),
			'type'        => Controls_Manager::SELECT,
			'label_block' => true,
			'default'     => 0,
			'options'     => $this->player_options(),
		] );

		$this->add_control( 'station', [
			'label'       => esc_html__( 'Station', 'radio-player' ),
			'type'        => Controls_Manager::SELECT,
			'label_block' => true,
			'default'     => '',
			'options'     => $this->station_options(),
		] );
	}
}

class Radio_Player_Elementor_Now_Playing_Widget extends Radio_Player_Elementor_Base_Widget {

	public function get_name() {
		return 'radio_player_now_playing';
	}

	public function get_title() {
		return esc_html__( 'Radio Now Playing', 'radio-player' );
	}

	public function get_icon() {
		return 'eicon-headphones';
	}

	public function get_keywords() {
		return [ 'radio', 'now playing', 'song', 'radio player' ];
	}

	public function register_controls() {
		$this->start_controls_section( '_section_np', [
			'label' => esc_html__( 'Now Playing', 'radio-player' ),
			'tab'   => Controls_Manager::TAB_CONTENT,
		] );

		$this->source_controls();

		$this->add_control( 'layout', [
			'label'   => esc_html__( 'Style', 'radio-player' ),
			'type'    => Controls_Manager::SELECT,
			'default' => 'card',
			'options' => [
				'card'   => esc_html__( 'Card', 'radio-player' ),
				'inline' => esc_html__( 'Inline', 'radio-player' ),
			],
		] );

		$this->end_controls_section();
	}

	public function render() {
		$s = $this->get_settings_for_display();

		echo do_shortcode( sprintf( '[radio_player_now_playing player="%d" station="%s" layout="%s"]', absint( $s['player'] ), esc_attr( $s['station'] ), esc_attr( $s['layout'] ) ) );
	}
}

class Radio_Player_Elementor_History_Widget extends Radio_Player_Elementor_Base_Widget {

	public function get_name() {
		return 'radio_player_history';
	}

	public function get_title() {
		return esc_html__( 'Radio Track History', 'radio-player' );
	}

	public function get_icon() {
		return 'eicon-history';
	}

	public function get_keywords() {
		return [ 'radio', 'history', 'recently played', 'radio player' ];
	}

	public function register_controls() {
		$this->start_controls_section( '_section_history', [
			'label' => esc_html__( 'Track History', 'radio-player' ),
			'tab'   => Controls_Manager::TAB_CONTENT,
		] );

		$this->source_controls();

		$this->add_control( 'limit', [
			'label'   => esc_html__( 'Songs to show', 'radio-player' ),
			'type'    => Controls_Manager::NUMBER,
			'default' => 10,
			'min'     => 3,
			'max'     => 100,
		] );

		$this->add_control( 'layout', [
			'label'   => esc_html__( 'Style', 'radio-player' ),
			'type'    => Controls_Manager::SELECT,
			'default' => 'list',
			'options' => [
				'list'    => esc_html__( 'List', 'radio-player' ),
				'grid'    => esc_html__( 'Grid', 'radio-player' ),
				'compact' => esc_html__( 'Compact', 'radio-player' ),
			],
		] );

		$this->add_control( 'search', [
			'label'        => esc_html__( 'Search and date filter', 'radio-player' ),
			'type'         => Controls_Manager::SWITCHER,
			'return_value' => '1',
			'default'      => '',
		] );

		$this->end_controls_section();
	}

	public function render() {
		$s = $this->get_settings_for_display();

		echo do_shortcode( sprintf(
			'[radio_player_history player="%d" station="%s" limit="%d" layout="%s" search="%s"]',
			absint( $s['player'] ),
			esc_attr( $s['station'] ),
			absint( $s['limit'] ),
			esc_attr( $s['layout'] ),
			! empty( $s['search'] ) ? '1' : '0'
		) );
	}
}

class Radio_Player_Elementor_Schedule_Widget extends Radio_Player_Elementor_Base_Widget {

	public function get_name() {
		return 'radio_player_schedule';
	}

	public function get_title() {
		return esc_html__( 'Radio Player: Program Schedule', 'radio-player' );
	}

	public function get_icon() {
		return 'eicon-calendar';
	}

	protected function register_controls() {
		$this->start_controls_section( 'section_content', [
			'label' => esc_html__( 'Program Schedule', 'radio-player' ),
			'tab'   => Controls_Manager::TAB_CONTENT,
		] );

		$this->source_controls();

		$this->add_control( 'view', [
			'label'   => esc_html__( 'View', 'radio-player' ),
			'type'    => Controls_Manager::SELECT,
			'default' => 'week',
			'options' => [
				'week' => esc_html__( 'Week', 'radio-player' ),
				'list' => esc_html__( 'List', 'radio-player' ),
			],
		] );

		$this->add_control( 'title', [
			'label'   => esc_html__( 'Title', 'radio-player' ),
			'type'    => Controls_Manager::TEXT,
			'default' => '',
		] );

		$this->end_controls_section();
	}

	public function render() {
		echo Radio_Player_Integrations::render( 'schedule', $this->get_settings_for_display() ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	}
}
