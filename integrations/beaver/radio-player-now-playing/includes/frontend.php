<?php
defined( 'ABSPATH' ) || exit();

echo Radio_Player_Integrations::render( 'now_playing', (array) $settings ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
