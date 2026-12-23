<?php
defined( 'ABSPATH' ) || exit();

echo Radio_Player_Integrations::render( 'player', [ 'id' => $settings->rp_player ?? '' ] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
