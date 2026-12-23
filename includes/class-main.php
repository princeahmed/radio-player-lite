<?php

defined( 'ABSPATH' ) || exit;
final class Radio_Player {
    /**
     * The single instance of the class.
     *
     * @var Radio_Player
     * @since 1.0.0
     */
    protected static $instance = null;

    /**
     * Radio_Player constructor.
     */
    public function __construct() {
        $this->check_environment();
        $this->includes();
        $this->init_hooks();
        register_activation_hook( RADIO_PLAYER_FILE, array($this, 'activate') );
        register_deactivation_hook( RADIO_PLAYER_FILE, array(__CLASS__, 'deactivate') );
        do_action( 'radio_player_loaded' );
    }

    public function activate() {
        if ( !class_exists( 'Radio_Player_Install' ) ) {
            include_once RADIO_PLAYER_INCLUDES . '/class-install.php';
        }
        Radio_Player_Install::activate();
        // On the next admin page load, open the setup wizard (new sites) or the dashboard (everyone else).
        // See Radio_Player_Setup_Wizard::maybe_redirect().
        if ( !(defined( 'WP_CLI' ) && WP_CLI) ) {
            set_transient( 'radio_player_setup_redirect', 1, 5 * MINUTE_IN_SECONDS );
        }
    }

    /**
     * Scheduled jobs don't outlive the plugin. They are planned again on the next activation.
     */
    public static function deactivate() {
        foreach ( self::cron_hooks() as $hook ) {
            wp_clear_scheduled_hook( $hook );
        }
    }

    public static function cron_hooks() {
        return [
            'radio_player_cleanup_history',
            'radio_player_collect_history',
            'radio_player_stats_cleanup',
            'radio_player_email_report',
            'radio_player_statistics_daily_report',
            'radio_player_statistics_weekly_report',
            'radio_player_statistics_monthly_report'
        ];
    }

    /**
     * Ensure theme and server variable compatibility
     *
     * @return void
     * @since 1.0.0
     *
     */
    public function check_environment() {
        $min_php = '7.4';
        $min_wp = '5.9';
        if ( version_compare( PHP_VERSION, $min_php, '<' ) ) {
            deactivate_plugins( plugin_basename( RADIO_PLAYER_FILE ) );
            wp_die( sprintf( 'Unsupported PHP version. Minimum required PHP version: %s', esc_html( $min_php ) ) );
        }
        if ( version_compare( get_bloginfo( 'version' ), $min_wp, '<' ) ) {
            add_action( 'admin_notices', function () use($min_wp) {
                $message = '
                <div class="notice notice-error is-dismissible">
                    <p>
                        <strong>Radio Player</strong> requires WordPress version <strong>' . esc_html( $min_wp ) . '</strong> or higher. Please update your WordPress.
                    </p>           
                </div>
                ';
                echo wp_kses_post( $message );
            } );
            add_action( 'after_plugin_row_radio-player/plugin.php', function () use($min_wp) {
                $message = '
                <tr class="plugin-update-tr active">
                    <td class="plugin-update colspanchange" colspan="4">
                        <div class="update-message notice inline notice-error notice-alt">
                            <p>
                                <strong>Radio Player</strong> requires WordPress version <strong>' . esc_html( $min_wp ) . '</strong> or higher. Please update your WordPress.
                            </p>           
                        </div>
                    </td>
                </tr>
                ';
                echo wp_kses_post( $message );
            } );
        }
    }

    /**
     * Include required core files used in admin and on the frontend.
     *
     * @return void
     * @since 1.0.0
     *
     */
    public function includes() {
        // Core includes
        require_once RADIO_PLAYER_INCLUDES . '/class-safe-http.php';
        include_once RADIO_PLAYER_INCLUDES . '/functions.php';
        include_once RADIO_PLAYER_INCLUDES . '/class-enqueue.php';
        include_once RADIO_PLAYER_INCLUDES . '/class-hooks.php';
        include_once RADIO_PLAYER_INCLUDES . '/class-shortcode.php';
        include_once RADIO_PLAYER_INCLUDES . '/class-ajax.php';
        require_once RADIO_PLAYER_INCLUDES . '/class-player-locations.php';
        require_once RADIO_PLAYER_INCLUDES . '/class-stream-data.php';
        // 3.0 engine
        require_once RADIO_PLAYER_INCLUDES . '/class-stations.php';
        require_once RADIO_PLAYER_INCLUDES . '/class-playlist-resolver.php';
        require_once RADIO_PLAYER_INCLUDES . '/class-artwork.php';
        require_once RADIO_PLAYER_INCLUDES . '/class-metadata.php';
        require_once RADIO_PLAYER_INCLUDES . '/class-track-history.php';
        require_once RADIO_PLAYER_INCLUDES . '/class-stream-tester.php';
        require_once RADIO_PLAYER_INCLUDES . '/class-cache-compat.php';
        require_once RADIO_PLAYER_INCLUDES . '/class-rest.php';
        require_once RADIO_PLAYER_INCLUDES . '/class-widgets.php';
        // Elementor
        require_once RADIO_PLAYER_PATH . '/elementor/class-elementor.php';
        // Page builders: Divi, Beaver Builder, WPBakery, Bricks, classic widgets
        require_once RADIO_PLAYER_PATH . '/integrations/class-integrations.php';
        // Block
        include_once RADIO_PLAYER_PATH . '/block/class-block.php';
        // Admin includes
        if ( is_admin() ) {
            include_once RADIO_PLAYER_INCLUDES . '/class-admin.php';
            include_once RADIO_PLAYER_INCLUDES . '/class-notices.php';
            include_once RADIO_PLAYER_INCLUDES . '/class-dashboard.php';
            include_once RADIO_PLAYER_INCLUDES . '/class-setup-wizard.php';
        }
    }

    /**
     * Once per version, make sure every table exists.
     *
     * An upgrade that was skipped or cut short (version already saved, a lock held,
     * a timeout) used to leave the 3.0 track history table missing until the
     * plugin was reinstalled.
     */
    private function maybe_repair_tables() {
        if ( get_option( 'radio_player_tables_checked' ) === RADIO_PLAYER_VERSION || get_transient( 'radio_player_tables_retry' ) ) {
            return;
        }
        global $wpdb;
        $history = Radio_Player_Track_History::table();
        $stats = $wpdb->prefix . 'radio_player_statistics';
        $players = $wpdb->prefix . 'radio_player_players';
        $exists = function ( $table ) use($wpdb) {
            return $table === $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $table ) ) );
        };
        $missing = !$exists( $history ) || !$exists( $stats ) || !$exists( $players ) || !$wpdb->get_var( $wpdb->prepare( "SHOW COLUMNS FROM {$stats} LIKE %s", 'station_uid' ) );
        if ( $missing ) {
            if ( !class_exists( 'Radio_Player_Install' ) ) {
                include_once RADIO_PLAYER_INCLUDES . '/class-install.php';
            }
            Radio_Player_Install::create_tables();
            if ( !$exists( $history ) ) {
                set_transient( 'radio_player_tables_retry', 1, HOUR_IN_SECONDS );
                // Try again later.
                return;
            }
        }
        update_option( 'radio_player_tables_checked', RADIO_PLAYER_VERSION );
    }

    /**
     * Dashboard widget while statistics are turned off.
     */
    public function paused_stats_widget() {
        if ( !current_user_can( 'manage_options' ) || !radio_player_get_setting( 'enableDashboardWidget', false ) ) {
            return;
        }
        wp_add_dashboard_widget( 'radio_player_chart', esc_html__( 'Radio Player Stats', 'radio-player' ), function () {
            echo '<div id="radio-player-chart-widget"></div>';
        } );
    }

    /**
     * Hook into actions and filters.
     *
     * @since 1.0.0
     */
    private function init_hooks() {
        add_action( 'admin_notices', [$this, 'print_notices'], 15 );
        // Run pending upgrades as soon as a new version is loaded (also on the frontend),
        // so stations get their stable ids before visitors request metadata.
        add_action( 'init', [$this, 'maybe_update'], 5 );
    }

    public function maybe_update() {
        $installed = get_option( 'radio_player_version' );
        // Never installed here: a site added to a network after the plugin was network-activated,
        // or a site of the network other than the one the activation ran on.
        if ( empty( $installed ) ) {
            if ( !get_transient( 'radio_player_installing' ) ) {
                set_transient( 'radio_player_installing', 1, MINUTE_IN_SECONDS );
                if ( !class_exists( 'Radio_Player_Install' ) ) {
                    include_once RADIO_PLAYER_INCLUDES . '/class-install.php';
                }
                Radio_Player_Install::activate();
                delete_transient( 'radio_player_installing' );
            }
            return;
        }
        if ( version_compare( $installed, RADIO_PLAYER_VERSION, '>=' ) ) {
            $this->maybe_repair_tables();
            return;
        }
        // Prevent concurrent upgrades.
        if ( get_transient( 'radio_player_updating' ) ) {
            return;
        }
        set_transient( 'radio_player_updating', 1, 5 * MINUTE_IN_SECONDS );
        if ( !class_exists( 'Radio_Player_Update' ) ) {
            require_once RADIO_PLAYER_INCLUDES . '/class-update.php';
        }
        ( new Radio_Player_Update() )->perform_updates();
        delete_transient( 'radio_player_updating' );
    }

    public function add_notice( $class, $message ) {
        $notices = get_option( sanitize_key( 'radio_player_notices' ), [] );
        if ( is_string( $message ) && is_string( $class ) && !wp_list_filter( $notices, array(
            'message' => $message,
        ) ) ) {
            $notices[] = array(
                'message' => $message,
                'class'   => $class,
            );
            update_option( sanitize_key( 'radio_player_notices' ), $notices );
        }
    }

    /**
     * Prince admin notice
     *
     * @return void
     * @since 1.0.0
     *
     */
    public function print_notices() {
        $notices = get_option( sanitize_key( 'radio_player_notices' ), [] );
        foreach ( $notices as $notice ) {
            ?>
            <div class="notice notice-large is-dismissible radio-player-admin-notice notice-<?php 
            echo esc_attr( $notice['class'] );
            ?>">
                <?php 
            echo wp_kses( $notice['message'], [
                'div'    => [
                    'class' => [],
                ],
                'a'      => [
                    'href'   => [],
                    'class'  => [],
                    'target' => [],
                    'rel'    => [],
                ],
                'strong' => [
                    'class' => [],
                ],
                'br'     => [],
                'em'     => [],
                'img'    => [
                    'src'    => [],
                    'alt'    => [],
                    'width'  => [],
                    'height' => [],
                ],
                'h4'     => [
                    'class' => [],
                ],
                'h3'     => [
                    'class' => [],
                ],
                'ul'     => [
                    'class' => [],
                ],
                'ol'     => [],
                'li'     => [],
                'span'   => [
                    'class' => [],
                ],
                'i'      => [
                    'class' => [],
                ],
                'style'  => [],
                'script' => [],
                'p'      => [
                    'class' => [],
                ],
            ] );
            ?>
            </div>
            <?php 
            update_option( sanitize_key( 'radio_player_notices' ), [] );
        }
    }

    public function is_pro_active() {
        if ( !function_exists( 'rp_fs' ) ) {
            return false;
        }
        return rp_fs()->can_use_premium_code__premium_only();
    }

    /**
     * Main Radio_Player Instance.
     *
     * Ensures only one instance of Radio_Player is loaded or can be loaded.
     *
     * @return Radio_Player - Main instance.
     * @since 1.0.0
     * @static
     */
    public static function instance() {
        if ( is_null( self::$instance ) ) {
            self::$instance = new self();
        }
        return self::$instance;
    }

}

// kickoff radio_player
if ( !function_exists( 'radio_player' ) ) {
    function radio_player() {
        return Radio_Player::instance();
    }

}
radio_player();