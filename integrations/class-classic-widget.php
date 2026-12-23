<?php
/**
 * Classic widgets: for widget areas, SiteOrigin Page Builder and any builder that shows WordPress widgets.
 */

defined( 'ABSPATH' ) || exit();

class Radio_Player_Classic_Widget extends WP_Widget {

	private $rp_type;

	public function __construct( $type = 'player' ) {
		$this->rp_type = $type;
		$component     = Radio_Player_Integrations::components()[ $type ];

		parent::__construct(
			'radio_player_' . $type,
			'player' === $type ? $component['title'] : sprintf( 'Radio Player: %s', $component['title'] ),
			[ 'description' => $component['description'], 'classname' => 'radio-player-classic-widget' ]
		);
	}

	private function fields(): array {
		return Radio_Player_Integrations::components()[ $this->rp_type ]['fields'];
	}

	public function widget( $args, $instance ) {
		$html = Radio_Player_Integrations::render( $this->rp_type, $instance );

		if ( '' === $html ) {
			return;
		}

		echo $args['before_widget']; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped

		if ( ! empty( $instance['widget_title'] ) ) {
			echo $args['before_title'] . esc_html( $instance['widget_title'] ) . $args['after_title']; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		}

		echo $html; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		echo $args['after_widget']; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	}

	public function form( $instance ) {
		printf(
			'<p><label for="%1$s">%2$s</label><input class="widefat" type="text" id="%1$s" name="%3$s" value="%4$s"></p>',
			esc_attr( $this->get_field_id( 'widget_title' ) ),
			esc_html__( 'Widget title', 'radio-player' ),
			esc_attr( $this->get_field_name( 'widget_title' ) ),
			esc_attr( $instance['widget_title'] ?? '' )
		);

		foreach ( $this->fields() as $name => $field ) {
			$id    = $this->get_field_id( $name );
			$value = (string) ( $instance[ $name ] ?? $field['default'] );

			echo '<p>';

			if ( 'toggle' === $field['type'] ) {
				printf( '<input type="checkbox" id="%1$s" name="%2$s" value="1" %3$s> <label for="%1$s">%4$s</label>', esc_attr( $id ), esc_attr( $this->get_field_name( $name ) ), checked( $value, '1', false ), esc_html( $field['label'] ) );
			} else {
				printf( '<label for="%s">%s</label>', esc_attr( $id ), esc_html( $field['label'] ) );

				if ( 'select' === $field['type'] ) {
					printf( '<select class="widefat" id="%s" name="%s">', esc_attr( $id ), esc_attr( $this->get_field_name( $name ) ) );
					foreach ( Radio_Player_Integrations::options( $field ) as $key => $label ) {
						printf( '<option value="%s" %s>%s</option>', esc_attr( $key ), selected( $value, (string) $key, false ), esc_html( $label ) );
					}
					echo '</select>';
				} else {
					printf( '<input class="widefat" type="%s" id="%s" name="%s" value="%s">', 'number' === $field['type'] ? 'number' : 'text', esc_attr( $id ), esc_attr( $this->get_field_name( $name ) ), esc_attr( $value ) );
				}
			}

			echo '</p>';
		}
	}

	public function update( $new_instance, $old_instance ) {
		$instance = [ 'widget_title' => sanitize_text_field( $new_instance['widget_title'] ?? '' ) ];

		foreach ( $this->fields() as $name => $field ) {
			$instance[ $name ] = 'toggle' === $field['type'] ? ( empty( $new_instance[ $name ] ) ? '' : '1' ) : sanitize_text_field( $new_instance[ $name ] ?? $field['default'] );
		}

		return $instance;
	}
}
