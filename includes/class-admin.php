<?php

defined( 'ABSPATH' ) || exit;
class Radio_Player_Admin {
    /** @var null */
    private static $instance = null;

    public $admin_pages = [];

    public function __construct() {
        add_action( 'admin_menu', [$this, 'admin_menu'] );
        add_action( 'admin_menu', [$this, 'sort_admin_menu'], 9999 );
        add_action( 'admin_init', [$this, 'init_update'] );
        // Notices live in class-notices.php. Kept for offers closed from older markup.
        add_action( 'wp_ajax_rp_dismiss_offer_notice', [$this, 'dismiss_offer_notice'] );
    }

    private function verify_admin_ajax_request() {
        check_ajax_referer( 'radio-player', 'nonce' );
        if ( !current_user_can( 'manage_options' ) ) {
            wp_send_json_error( esc_html__( 'Permission denied.', 'radio-player' ), 403 );
        }
    }

    public function get_offer_notice() {
        $offer = get_transient( 'radio_player_offer_notice' );
        if ( false === $offer ) {
            // URL of the API on your server that returns offer data.
            $api_url = 'https://softlabbd.com/offers.php?plugin=radio-player';
            // Send GET request to your server to get offer data.
            $response = Radio_Player_Safe_HTTP::request( $api_url );
            // Check for errors.
            if ( false === $response ) {
                return;
            }
            // Parse the response body.
            $offer_json = $response['body'];
            $offer = json_decode( $offer_json, true );
            // Ensure we have an array and sanitize expected fields before saving.
            if ( is_array( $offer ) ) {
                if ( isset( $offer['start_date'] ) ) {
                    $offer['start_date'] = sanitize_text_field( $offer['start_date'] );
                }
                if ( isset( $offer['end_date'] ) ) {
                    $offer['end_date'] = sanitize_text_field( $offer['end_date'] );
                }
                if ( isset( $offer['html'] ) ) {
                    // Allow safe HTML (same tags allowed in post content).
                    $offer['html'] = wp_kses( $offer['html'], [
                        'a'      => [
                            'href'   => [],
                            'title'  => [],
                            'target' => [],
                            'class'  => [],
                        ],
                        'strong' => [],
                        'em'     => [],
                        'br'     => [],
                        'p'      => [],
                        'span'   => [
                            'class' => [],
                        ],
                        'div'    => [
                            'class' => [],
                        ],
                        'img'    => [
                            'src'    => [],
                            'alt'    => [],
                            'width'  => [],
                            'height' => [],
                            'class'  => [],
                        ],
                        'h4'     => [
                            'class' => [],
                        ],
                        'h3'     => [
                            'class' => [],
                        ],
                        'i'      => [
                            'class' => [],
                        ],
                        'style'  => [],
                    ] );
                }
            }
            set_transient( 'radio_player_offer_notice', $offer, DAY_IN_SECONDS );
        }
        if ( empty( $offer ) ) {
            return;
        }
        if ( !empty( $offer['dismissed'] ) ) {
            return;
        }
        $start_date = strtotime( $offer['start_date'] );
        $end_date = strtotime( $offer['end_date'] );
        $current_date = strtotime( gmdate( 'Y-m-d' ) );
        if ( $current_date < $start_date || $current_date > $end_date ) {
            return false;
        }
        return $offer;
    }

    public function dismiss_offer_notice() {
        $this->verify_admin_ajax_request();
        $offer = get_transient( 'radio_player_offer_notice' );
        if ( false !== $offer ) {
            $offer['dismissed'] = true;
            set_transient( 'radio_player_offer_notice', $offer, 3 * DAY_IN_SECONDS );
        }
        wp_send_json_success();
    }

    public function init_update() {
        if ( !class_exists( 'Radio_Player_Update' ) ) {
            include RADIO_PLAYER_INCLUDES . '/class-update.php';
        }
        $updater = new Radio_Player_Update();
        if ( $updater->needs_update() ) {
            $updater->perform_updates();
        }
    }

    /**
     * Add admin menu
     * @since 1.0.0
     */
    public function admin_menu() {
        $slug = 'radio-player';
        $capability = 'manage_options';
        $this->admin_pages['players_page'] = add_menu_page(
            esc_html__( 'Radio Player', 'radio-player' ),
            esc_html__( 'Radio Player', 'radio-player' ),
            $capability,
            $slug,
            [$this, 'render_radio_player_page'],
            RADIO_PLAYER_ASSETS . '/images/play.svg',
            57
        );
        // All players page
        $this->admin_pages['players_page'] = add_submenu_page(
            $slug,
            esc_html__( 'Players', 'radio-player' ),
            esc_html__( 'Players', 'radio-player' ),
            $capability,
            'radio-player'
        );
        // Dashboard (home). Registered first so the top-level menu opens it.
        $this->admin_pages['dashboard_page'] = add_submenu_page(
            $slug,
            esc_html__( 'Dashboard - Radio Player', 'radio-player' ),
            esc_html__( 'Dashboard', 'radio-player' ),
            $capability,
            Radio_Player_Dashboard::SLUG,
            [$this, 'render_dashboard_page'],
            0
        );
        // Old Getting Started page: now the Dashboard.
        $old_getting_started = add_submenu_page(
            '',
            esc_html__( 'Getting Started', 'radio-player' ),
            '',
            $capability,
            'radio-player-getting-started',
            '__return_null'
        );
        if ( $old_getting_started ) {
            add_action( 'load-' . $old_getting_started, [$this, 'redirect_getting_started_page'] );
        }
        // Settings page
        $this->admin_pages['settings_page'] = add_submenu_page(
            $slug,
            esc_html__( 'Settings - Radio Player', 'radio-player' ),
            esc_html__( 'Settings', 'radio-player' ),
            $capability,
            'radio-player-settings',
            [$this, 'render_settings_page'],
            10
        );
        // Old Track History page (3.0 beta) moved into Statistics: hidden page that redirects.
        $old_history = add_submenu_page(
            '',
            esc_html__( 'Track History', 'radio-player' ),
            '',
            $capability,
            'radio-player-history',
            '__return_null'
        );
        if ( $old_history ) {
            add_action( 'load-' . $old_history, [$this, 'redirect_history_page'] );
        }
        $this->admin_pages = apply_filters(
            'radio_player/admin_pages',
            $this->admin_pages,
            $slug,
            $capability
        );
    }

    /**
     * Keep the submenu in a fixed order: Dashboard, Players, Ads, Statistics, Settings,
     * then everything else (Account, Add-Ons, other add-on pages) as registered.
     */
    public function sort_admin_menu() {
        global $submenu;
        if ( empty( $submenu['radio-player'] ) || !is_array( $submenu['radio-player'] ) ) {
            return;
        }
        // Ads (the Ads add-on's page) sits right under Players.
        $order = [
            Radio_Player_Dashboard::SLUG,
            'radio-player',
            'radio-player-ads',
            'radio-player-statistics',
            'radio-player-settings'
        ];
        $items = array_values( $submenu['radio-player'] );
        $rank = function ( $item, $i ) use($order) {
            $pos = array_search( $item[2] ?? '', $order, true );
            return ( false === $pos ? 100 + $i : $pos );
        };
        $keyed = [];
        foreach ( $items as $i => $item ) {
            $keyed[] = [$rank( $item, $i ), $item];
        }
        usort( $keyed, function ( $a, $b ) {
            return $a[0] - $b[0];
        } );
        $submenu['radio-player'] = array_column( $keyed, 1 );
    }

    public function render_radio_player_page() {
        // Print the players with the page so the list renders at once, without a second request.
        $players = array_values( array_filter( (array) radio_player_get_players() ) );
        usort( $players, function ( $a, $b ) {
            return (int) $b['id'] - (int) $a['id'];
        } );
        ?>
        <script>window.radioPlayerInitialPlayers = <?php 
        echo wp_json_encode( $players );
        ?>;</script>
        <div id="radio-player-app"></div>
    <?php 
    }

    /**
     * Dashboard page callback.
     *
     * @since 3.0.0
     */
    public function render_dashboard_page() {
        ?>
        <script>
            window.radioPlayerDashboard = <?php 
        echo wp_json_encode( Radio_Player_Dashboard::data(), JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT );
        ?>;
        </script>
        <div id="radio-player-dashboard" class="rp-dash-root"></div>
        <?php 
    }

    /**
     * The old Getting Started page is now the Dashboard.
     */
    public function redirect_getting_started_page() {
        wp_safe_redirect( admin_url( 'admin.php?page=' . Radio_Player_Dashboard::SLUG ) );
        exit;
    }

    /**
     * Whether any player records track history.
     */
    private function has_track_history() {
        foreach ( Radio_Player_Stations::all( false ) as $station ) {
            if ( !empty( $station['history'] ) ) {
                return true;
            }
        }
        return false;
    }

    /**
     * The old Track History page (3.0 beta) now lives in Statistics.
     */
    public function redirect_history_page() {
        wp_safe_redirect( admin_url( 'admin.php?page=radio-player-statistics&tab=history' ) );
        exit;
    }

    public function render_statistics_page() {
        $stations = [];
        foreach ( Radio_Player_Stations::all( false ) as $uid => $station ) {
            $stations[] = [
                'uid'       => $uid,
                'title'     => $station['title'] ?? '',
                'thumbnail' => $station['thumbnail'] ?? '',
                'player'    => (int) $station['player_id'],
                'history'   => !empty( $station['history'] ),
            ];
        }
        $players = [];
        foreach ( (array) radio_player_get_players() as $player ) {
            $list = [];
            foreach ( (array) ($player['config']['stations'] ?? []) as $station ) {
                $list[] = [
                    'title'     => sanitize_text_field( $station['title'] ?? '' ),
                    'uid'       => sanitize_key( $station['uid'] ?? '' ),
                    'thumbnail' => esc_url_raw( $station['thumbnail'] ?? '' ),
                ];
            }
            $players[] = [
                'id'       => (string) $player['id'],
                'title'    => sanitize_text_field( $player['title'] ?? '' ),
                'stations' => $list,
            ];
        }
        ?>
        <script>
            window.radioPlayerHistoryStations = <?php 
        echo wp_json_encode( $stations, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT );
        ?>;
            window.radioPlayerStatsPlayers = <?php 
        echo wp_json_encode( $players, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT );
        ?>;
        </script>
        <div id="radio-player-statistics"></div>
    <?php 
    }

    public function render_settings_page() {
        ?>
        <script>
            const adminEmail = <?php 
        echo wp_json_encode( get_option( 'admin_email' ), JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT );
        ?>;

            <?php 
        ?>

        </script>

        <div id="radio-player-settings" class="radio-player-settings"></div>
    <?php 
    }

    public function is_radio_player_admin_page() {
        $admin_pages = $this->admin_pages;
        global $current_screen;
        if ( is_object( $current_screen ) && in_array( $current_screen->id, $admin_pages ) ) {
            return true;
        }
        return false;
    }

    /**
     * @return Radio_Player_Admin|null
     */
    public static function instance() {
        if ( is_null( self::$instance ) ) {
            self::$instance = new self();
        }
        return self::$instance;
    }

}

Radio_Player_Admin::instance();