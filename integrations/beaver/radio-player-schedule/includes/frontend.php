<?php
defined( 'ABSPATH' ) || exit();

echo Radio_Player_Integrations::render( 'schedule', (array) $settings ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
