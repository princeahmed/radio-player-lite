<?php
/**
 * Beaver Builder module.
 */

defined( 'ABSPATH' ) || exit();

class Radio_Player_BB_Schedule extends FLBuilderModule {

	public function __construct() {
		$component = Radio_Player_Integrations::components()['schedule'];

		parent::__construct( [
			'name'            => $component['title'],
			'description'     => $component['description'],
			'category'        => 'Radio Player',
			'dir'             => RADIO_PLAYER_PATH . '/integrations/beaver/radio-player-schedule/',
			'url'             => RADIO_PLAYER_URL . '/integrations/beaver/radio-player-schedule/',
			'icon'            => 'format-audio.svg',
			'partial_refresh' => true,
		] );
	}
}

FLBuilder::register_module( 'Radio_Player_BB_Schedule', [
	'general' => [
		'title'    => __( 'General', 'radio-player' ),
		'sections' => [
			'general' => [
				'title'  => '',
				'fields' => Radio_Player_BB_Fields::get( 'schedule' ),
			],
		],
	],
] );
