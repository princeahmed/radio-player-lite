<?php

defined( 'ABSPATH' ) || exit;
class Radio_Player_Shortcode {
    /**
     * @var null
     */
    private static $instance = null;

    /**
     * Radio_Player_Shortcode constructor.
     */
    public function __construct() {
        add_action( 'plugins_loaded', array($this, 'replace_radio_player_shortcode') );
    }

    public function replace_radio_player_shortcode() {
        remove_shortcode( 'radio_player' );
        add_shortcode( 'radio_player', array($this, 'render_player') );
    }

    /**
     * @param $atts
     *
     * @return false|string|void
     * @since 1.0.0
     */
    public function render_player( $atts ) {
        $is_preview = isset( $_GET['preview'] );
        $atts = shortcode_atts( array(
            'id'          => '',
            'player_type' => 'shortcode',
        ), $atts );
        $id = intval( $atts['id'] );
        $player = radio_player_get_players( $id );
        // Unknown or deleted player: nothing for visitors, a short hint for people who can edit the page.
        if ( empty( $player ) || !is_array( $player ) || empty( $player['config'] ) ) {
            if ( current_user_can( 'edit_posts' ) ) {
                return sprintf( 
                    '<p class="radio-player-missing" style="padding:10px 14px;border:1px dashed #d1d5db;border-radius:8px;font-size:14px;color:#6b7280">%s</p>',
                    /* translators: %d: player ID */
                    esc_html( sprintf( __( 'Radio Player: player #%d was not found. It may have been deleted. Only editors see this note.', 'radio-player' ), $id ) )
                 );
            }
            return '';
        }
        if ( empty( $player['status'] ) ) {
            if ( !$is_preview || $is_preview && !current_user_can( 'edit_posts' ) ) {
                return;
            }
        }
        $config = $player['config'];
        if ( !$is_preview && rp_fs()->can_use_premium_code__premium_only() ) {
            if ( !$this->check_schedule__premium_only( $config ) ) {
                return;
            }
        }
        $config = self::prepare_config( $config, $id );
        // Enqueue frontend scripts
        Radio_Player_Enqueue::instance()->frontend_scripts();
        $shortcode_output = sprintf( '<div class="radio_player" data-player-type="%1$s" data-data="%2$s"></div>', esc_attr( $atts['player_type'] ), esc_attr( base64_encode( json_encode( $config ) ) ) );
        return apply_filters(
            'radio_player/shortcode_output',
            $shortcode_output,
            $atts,
            $config,
            $is_preview
        );
    }

    /**
     * Config the frontend player needs (normalized, with ids and history flags).
     */
    public static function prepare_config( $config, $id ) {
        $config = Radio_Player_Stations::normalize_config( Radio_Player_Stations::ensure_uids( (array) $config ) );
        $config['id'] = $id;
        $config['tz'] = wp_timezone_string();
        // Program schedule times are in the site time zone.
        $has_history = Radio_Player_Stations::player_has_history( $config );
        foreach ( (array) $config['stations'] as $i => $station ) {
            $config['stations'][$i]['history'] = $has_history;
        }
        return $config;
    }

    private function is_current_time_in_range( $start, $end, $current ) {
        // Converts a time to a float, eg. '20:30' becomes '20.5'
        $start = $this->time_to_decimal( $start );
        $end = $this->time_to_decimal( $end );
        $current = $this->time_to_decimal( $current );
        // Check if current time is within a range
        if ( $start <= $end ) {
            return $current >= $start && $current <= $end;
        } else {
            // If the start time is greater than the end time, it means the range extends to the next day
            return $current >= $start || $current <= $end;
        }
    }

    private function time_to_decimal( $time ) {
        $parts = explode( ":", $time );
        return $parts[0] + $parts[1] / 60;
    }

    /**
     * @return Radio_Player_Shortcode|null
     */
    public static function instance() {
        if ( is_null( self::$instance ) ) {
            self::$instance = new self();
        }
        return self::$instance;
    }

}

Radio_Player_Shortcode::instance();