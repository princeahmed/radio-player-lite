<?php
/**
 * Bricks elements.
 */

defined( 'ABSPATH' ) || exit();

if ( ! class_exists( 'Radio_Player_Bricks_Element' ) ) {

	abstract class Radio_Player_Bricks_Element extends \Bricks\Element {

		public $category = 'radio-player';
		public $icon     = 'ti-control-play';

		protected $rp_type = 'player';

		public function get_label() {
			$title = Radio_Player_Integrations::components()[ $this->rp_type ]['title'];

			return 'player' === $this->rp_type ? $title : sprintf( 'Radio Player: %s', $title );
		}

		public function set_controls() {
			foreach ( Radio_Player_Integrations::components()[ $this->rp_type ]['fields'] as $name => $field ) {
				$control = [ 'tab' => 'content', 'label' => $field['label'], 'default' => $field['default'] ];

				if ( 'select' === $field['type'] ) {
					$control['type']    = 'select';
					$control['options'] = Radio_Player_Integrations::options( $field );
				} elseif ( 'toggle' === $field['type'] ) {
					$control['type'] = 'checkbox';
				} elseif ( 'number' === $field['type'] ) {
					$control['type'] = 'number';
					$control['min']  = $field['min'];
					$control['max']  = $field['max'];
				} else {
					$control['type'] = 'text';
				}

				$this->controls[ $name ] = $control;
			}
		}

		public function render() {
			$html = Radio_Player_Integrations::render( $this->rp_type, (array) $this->settings );

			if ( '' === $html ) {
				return $this->render_element_placeholder( [ 'title' => esc_html__( 'Choose a player in the settings.', 'radio-player' ) ] );
			}

			echo "<div {$this->render_attributes( '_root' )}>" . $html . '</div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		}
	}

	class Radio_Player_Bricks_Player extends Radio_Player_Bricks_Element {
		public $name       = 'radio-player-player';
		protected $rp_type = 'player';
	}

	class Radio_Player_Bricks_Now_Playing extends Radio_Player_Bricks_Element {
		public $name       = 'radio-player-now-playing';
		protected $rp_type = 'now_playing';
	}

	class Radio_Player_Bricks_History extends Radio_Player_Bricks_Element {
		public $name       = 'radio-player-history';
		protected $rp_type = 'history';
	}

	class Radio_Player_Bricks_Schedule extends Radio_Player_Bricks_Element {
		public $name       = 'radio-player-schedule';
		protected $rp_type = 'schedule';
	}
}
