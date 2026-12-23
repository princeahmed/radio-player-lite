<?php
/**
 * Beaver Builder: the shared component fields as module settings.
 */

defined( 'ABSPATH' ) || exit();

class Radio_Player_BB_Fields {

	public static function get( string $type ): array {
		$fields = [];

		foreach ( Radio_Player_Integrations::components()[ $type ]['fields'] as $name => $field ) {
			$item = [ 'label' => $field['label'], 'default' => $field['default'] ];

			if ( 'select' === $field['type'] ) {
				$item['type']    = 'select';
				$item['options'] = Radio_Player_Integrations::options( $field );
			} elseif ( 'toggle' === $field['type'] ) {
				$item['type']    = 'select';
				$item['options'] = [ '' => __( 'No', 'radio-player' ), '1' => __( 'Yes', 'radio-player' ) ];
			} elseif ( 'number' === $field['type'] ) {
				$item['type'] = 'unit';
			} else {
				$item['type'] = 'text';
			}

			// Beaver Builder keeps "id" for the module's CSS ID, so the player field gets its own name.
			$fields[ 'id' === $name ? 'rp_player' : $name ] = $item;
		}

		return $fields;
	}
}
