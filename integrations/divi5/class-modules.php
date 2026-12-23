<?php
/**
 * Native Divi 5 modules. The server renders them, so the Visual Builder shows the real component.
 */

defined( 'ABSPATH' ) || exit();

use ET\Builder\Framework\DependencyManagement\Interfaces\DependencyInterface;
use ET\Builder\Framework\Utility\HTMLUtility;
use ET\Builder\FrontEnd\BlockParser\BlockParserStore;
use ET\Builder\FrontEnd\Module\Style;
use ET\Builder\Packages\Module\Module;
use ET\Builder\Packages\Module\Options\Css\CssStyle;
use ET\Builder\Packages\Module\Options\Element\ElementClassnames;
use ET\Builder\Packages\ModuleLibrary\ModuleRegistration;

class Radio_Player_Divi5_Module implements DependencyInterface {

	/** @var string Component type: player, now_playing, history or schedule. */
	private $type;

	public function __construct( string $type ) {
		$this->type = $type;
	}

	/** Folder name of a component's module.json. */
	public static function folder( string $type ): string {
		return str_replace( '_', '-', $type );
	}

	public function load(): void {
		$type = $this->type;

		ModuleRegistration::register_module(
			RADIO_PLAYER_PATH . '/integrations/divi5/modules/' . self::folder( $type ) . '/',
			[
				'render_callback' => static function ( $attrs, $content, $block, $elements, $default_printed_style_attrs = [] ) use ( $type ) {
					return self::render( $type, (array) $attrs, $block, $elements, (array) $default_printed_style_attrs );
				},
			]
		);
	}

	/** Flatten Divi attributes into the plain settings the components use. */
	public static function settings( array $attrs ): array {
		$settings = [];

		foreach ( (array) ( $attrs['player']['advanced'] ?? [] ) as $key => $value ) {
			$value = $value['desktop']['value'] ?? '';

			if ( is_scalar( $value ) ) {
				$settings[ $key ] = (string) $value;
			}
		}

		return $settings;
	}

	public static function module_classnames( array $args ): void {
		$args['classnamesInstance']->add(
			ElementClassnames::classnames( [ 'attrs' => $args['attrs']['module']['decoration'] ?? [] ] )
		);
	}

	public static function module_script_data( array $args ): void {
		$args['elements']->script_data( [ 'attrName' => 'module' ] );
	}

	public static function module_styles( array $args ): void {
		$elements = $args['elements'];

		Style::add(
			[
				'id'            => $args['id'],
				'name'          => $args['name'],
				'orderIndex'    => $args['orderIndex'],
				'storeInstance' => $args['storeInstance'],
				'styles'        => [
					$elements->style(
						[
							'attrName'   => 'module',
							'styleProps' => [
								'disabledOn' => [
									'disabledModuleVisibility' => $args['settings']['disabledModuleVisibility'] ?? null,
								],
							],
						]
					),
					CssStyle::style(
						[
							'selector'  => $args['orderClass'],
							'attr'      => $args['attrs']['css'] ?? [],
							'cssFields' => [],
						]
					),
				],
			]
		);
	}

	public static function render( string $type, array $attrs, $block, $elements, array $default_printed_style_attrs ): string {
		$parent = BlockParserStore::get_parent( $block->parsed_block['id'], $block->parsed_block['storeInstance'] );
		$html   = Radio_Player_Integrations::render( $type, self::settings( $attrs ) );

		return Module::render(
			[
				'orderIndex'               => $block->parsed_block['orderIndex'],
				'storeInstance'            => $block->parsed_block['storeInstance'],
				'attrs'                    => $attrs,
				'elements'                 => $elements,
				'id'                       => $block->parsed_block['id'],
				'name'                     => $block->block_type->name,
				'moduleCategory'           => $block->block_type->category,
				'defaultPrintedStyleAttrs' => $default_printed_style_attrs,
				'classnamesFunction'       => [ self::class, 'module_classnames' ],
				'stylesComponent'          => [ self::class, 'module_styles' ],
				'scriptDataComponent'      => [ self::class, 'module_script_data' ],
				'parentAttrs'              => $parent->attrs ?? [],
				'parentId'                 => $parent->id ?? '',
				'parentName'               => $parent->blockName ?? '', // phpcs:ignore WordPress.NamingConventions.ValidVariableName.UsedPropertyNotSnakeCase
				'children'                 => [
					$elements->style_components( [ 'attrName' => 'module' ] ),
					HTMLUtility::render(
						[
							'tag'               => 'div',
							'tagEscaped'        => true,
							'attributes'        => [ 'class' => 'radio_player_d5_inner' ],
							'childrenSanitizer' => 'et_core_esc_previously',
							'children'          => $html,
						]
					),
				],
			]
		);
	}
}
