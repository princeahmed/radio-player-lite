<?php
/**
 * Divi modules. They render on the server, so the Visual Builder shows the real player.
 */

defined( 'ABSPATH' ) || exit();

abstract class Radio_Player_Divi_Module extends ET_Builder_Module {

	public $vb_support = 'partial';

	protected $rp_type = 'player';

	protected $module_credits = [
		'module_uri' => 'https://softlabbd.com/radio-player/',
		'author'     => 'SoftLab',
		'author_uri' => 'https://softlabbd.com/',
	];

	public function init() {
		$component  = Radio_Player_Integrations::components()[ $this->rp_type ];
		$this->name = 'player' === $this->rp_type ? $component['title'] : sprintf( 'Radio Player: %s', $component['title'] );
		$this->slug = 'radio_player_divi_' . $this->rp_type;

		$this->settings_modal_toggles = [
			'general' => [
				'toggles' => [ 'main_content' => $component['title'] ],
			],
		];
	}

	public function get_fields() {
		$fields = [];

		foreach ( Radio_Player_Integrations::components()[ $this->rp_type ]['fields'] as $name => $field ) {
			$item = [
				'label'           => $field['label'],
				'option_category' => 'basic_option',
				'toggle_slug'     => 'main_content',
				'default'         => $field['default'],
			];

			if ( 'select' === $field['type'] ) {
				$options = Radio_Player_Integrations::options( $field );

				// Divi reorders numeric option keys, so player ids get a prefix.
				if ( 'players' === $field['options'] ) {
					$prefixed = [];
					foreach ( $options as $id => $label ) {
						$prefixed[ 'p' . $id ] = $label;
					}
					$options         = $prefixed;
					$item['default'] = 'p0';
				}

				$item['type']    = 'select';
				$item['options'] = $options;
			} elseif ( 'toggle' === $field['type'] ) {
				$item['type']    = 'yes_no_button';
				$item['options'] = [ 'off' => esc_html__( 'No', 'radio-player' ), 'on' => esc_html__( 'Yes', 'radio-player' ) ];
				$item['default'] = 'off';
			} else {
				$item['type'] = 'text';
			}

			$fields[ $name ] = $item;
		}

		return $fields;
	}

	public function get_advanced_fields_config() {
		return [
			'fonts'       => false,
			'text'        => false,
			'text_shadow' => false,
			'button'      => false,
			'link_options' => false,
		];
	}

	public function render( $attrs, $content = null, $render_slug = '' ) {
		$settings = [];

		foreach ( array_keys( Radio_Player_Integrations::components()[ $this->rp_type ]['fields'] ) as $name ) {
			if ( isset( $this->props[ $name ] ) ) {
				$settings[ $name ] = $this->props[ $name ];
			}
		}

		$html = Radio_Player_Integrations::render( $this->rp_type, $settings );

		return sprintf( '<div class="radio-player-divi-module">%s</div>', $html );
	}
}

class Radio_Player_Divi_Player extends Radio_Player_Divi_Module {
	protected $rp_type = 'player';
}

class Radio_Player_Divi_Now_Playing extends Radio_Player_Divi_Module {
	protected $rp_type = 'now_playing';
}

class Radio_Player_Divi_History extends Radio_Player_Divi_Module {
	protected $rp_type = 'history';
}

class Radio_Player_Divi_Schedule extends Radio_Player_Divi_Module {
	protected $rp_type = 'schedule';
}

new Radio_Player_Divi_Player();
new Radio_Player_Divi_Now_Playing();
new Radio_Player_Divi_History();
new Radio_Player_Divi_Schedule();
