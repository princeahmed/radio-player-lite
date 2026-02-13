<?php defined( 'ABSPATH' ) or die( 'No script kiddies please!' ); ?>

<?php
// Ensure expected variables exist and have safe defaults.
$length   = isset( $length ) ? (int) $length : 0;
$players  = isset( $players ) ? (array) $players : array();
$stations = isset( $stations ) ? (array) $stations : array();
$logs     = isset( $logs ) ? (array) $logs : array();
?>

<div class="email-wrap" style="background:#f6f8fb;padding:40px 0;">
    <table align="center" cellpadding="0" cellspacing="0" width="100%"
           style="max-width:720px; margin:auto; background:#ffffff; border-radius:6px; overflow:hidden; box-shadow:0 2px 5px rgba(0,0,0,0.05); font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">

        <!-- Header -->
        <tr>
            <td style="background:#2E86DE;padding:24px 30px;text-align:center;">
                <h1 style="color:#fff;font-size:22px;font-weight:700;margin:0;text-transform:uppercase;">
                    <?php
                    // Safely build the heading: translated strings escaped, and the day count localized/escaped.
                    $days       = number_format_i18n( $length );

                    // translators: %s is the number of days (e.g. "1 Day", "5 Days").
                    $days_label = sprintf( _n( '%s Day', '%s Days', $length, 'radio-player' ), $days );

                    echo esc_html( sprintf( '%s %s', esc_html__( 'Radio Player Statistics — Last', 'radio-player' ), $days_label ) );
                    ?>
                </h1>
            </td>
        </tr>

        <!-- Section Renderer -->
        <?php
        if ( ! function_exists( 'radio_player_render_section_title' ) ) {
            function radio_player_render_section_title( $title ) {
                echo '<tr><td style="padding:30px 30px 10px;">\n';
                echo '<h2 style="color:#2E86DE;font-size:18px;font-weight:600;margin:0 0 10px 0;border-bottom:1px solid #eaeaea;padding-bottom:10px;">' . esc_html( $title ) . '</h2>\n';
                echo '</td></tr>';
            }
        }

        if ( ! function_exists( 'radio_player_render_table_header' ) ) {
            function radio_player_render_table_header( $columns ) {
                echo '<thead><tr>';
                foreach ( $columns as $col ) {
                    echo '<th style="padding:12px;background:#f1f4f8;border:1px solid #e1e7ec;text-align:left;font-size:14px;color:#333;font-weight:600;">' . esc_html( $col ) . '</th>';
                }
                echo '</tr></thead>';
            }
        }

        // Renders a table cell safely. By default escapes all output. If $allow_html is true,
        // only a small set of safe HTML (anchors with href/style/target/rel) is allowed via wp_kses.
        if ( ! function_exists( 'radio_player_render_table_cell' ) ) {
            function radio_player_render_table_cell( $text, $allow_html = false ) {
                $cell_style = 'padding:10px;border:1px solid #eaeaea;background:#ffffff;font-size:13px;color:#555;';
                if ( $allow_html ) {
                    $allowed = array(
                            'a'      => array(
                                    'href'   => true,
                                    'style'  => true,
                                    'target' => true,
                                    'rel'    => true,
                            ),
                            'strong' => array(),
                            'em'     => array(),
                            'span'   => array( 'style' => true ),
                    );

                    echo '<td style="' . esc_attr( $cell_style ) . '">' . wp_kses( $text, $allowed ) . '</td>';
                } else {
                    echo '<td style="' . esc_attr( $cell_style ) . '">' . esc_html( $text ) . '</td>';
                }
            }
        }

        ?>

        <!-- Most Played Players -->
        <?php radio_player_render_section_title( __( 'Most Played Players', 'radio-player' ) ); ?>
        <tr>
            <td style="padding:0 30px 30px;">
                <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
                    <?php radio_player_render_table_header( [
                            __( 'Player', 'radio-player' ),
                            __( 'Unique Listeners', 'radio-player' ),
                            __( 'Play Count', 'radio-player' ),
                            __( 'Play Duration', 'radio-player' ),
                    ] ); ?>
                    <tbody>
                    <?php foreach ( $players as $player ) {

                        $player_id = isset( $player['player_id'] ) ? intval( $player['player_id'] ) : 0;

                        // Build a safe admin URL for the player link.
                        $player_url = esc_url( add_query_arg( array(
                                'page' => 'radio-player',
                                'id'   => $player_id
                        ), admin_url( 'admin.php' ) ) );

                        $player_title_text = isset( $player['player_title'] ) ? $player['player_title'] : '';
                        $player_link       = '<a href="' . $player_url . '" style="color:#2E86DE;text-decoration:none;">' . esc_html( $player_title_text ) . '</a>';

                        ?>
                        <tr>
                            <?php
                            radio_player_render_table_cell( $player_link, true );
                            radio_player_render_table_cell( isset( $player['total_users'] ) ? intval( $player['total_users'] ) : 0 );
                            radio_player_render_table_cell( isset( $player['total_plays'] ) ? intval( $player['total_plays'] ) : 0 );
                            radio_player_render_table_cell( isset( $player['total_duration'] ) ? radio_players_format_duration( $player['total_duration'] ) : __( '0s', 'radio-player' ) );
                            ?>
                        </tr>
                    <?php } ?>
                    </tbody>
                </table>
            </td>
        </tr>

        <!-- Most Played Stations -->
        <?php radio_player_render_section_title( __( 'Most Played Stations', 'radio-player' ) ); ?>
        <tr>
            <td style="padding:0 30px 30px;">
                <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
                    <?php radio_player_render_table_header( [
                            __( 'Station', 'radio-player' ),
                            __( 'Player', 'radio-player' ),
                            __( 'Unique Listeners', 'radio-player' ),
                            __( 'Play Count', 'radio-player' ),
                            __( 'Play Duration', 'radio-player' ),
                    ] ); ?>
                    <tbody>
                    <?php foreach ( $stations as $station ) {

                        $station_player_id = isset( $station['player_id'] ) ? intval( $station['player_id'] ) : 0;
                        $station_id        = isset( $station['station'] ) ? intval( $station['station'] ) : 0;

                        $station_url        = esc_url( add_query_arg( array(
                                'page'    => 'radio-player',
                                'id'      => $station_player_id,
                                'station' => $station_id
                        ), admin_url( 'admin.php' ) ) );
                        $station_title_text = isset( $station['station_title'] ) ? $station['station_title'] : '';
                        $station_link       = '<a href="' . $station_url . '" style="color:#2E86DE;text-decoration:none;">' . esc_html( $station_title_text ) . '</a>';

                        ?>
                        <tr>
                            <?php
                            radio_player_render_table_cell( $station_link, true );
                            radio_player_render_table_cell( isset( $station['player_title'] ) ? $station['player_title'] : '' );
                            radio_player_render_table_cell( isset( $station['total_users'] ) ? intval( $station['total_users'] ) : 0 );
                            radio_player_render_table_cell( isset( $station['total_plays'] ) ? intval( $station['total_plays'] ) : 0 );
                            radio_player_render_table_cell( isset( $station['total_duration'] ) ? radio_players_format_duration( $station['total_duration'] ) : __( '0s', 'radio-player' ) );
                            ?>
                        </tr>
                    <?php } ?>
                    </tbody>
                </table>
            </td>
        </tr>

        <!-- Play Count by Date -->
        <?php radio_player_render_section_title( __( 'Play Count by Date', 'radio-player' ) ); ?>
        <tr>
            <td style="padding:0 30px 30px;">
                <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
                    <?php radio_player_render_table_header( [
                            __( 'Date', 'radio-player' ),
                            __( 'Total Plays', 'radio-player' ),
                            __( 'Unique Listeners', 'radio-player' ),
                    ] ); ?>
                    <tbody>
                    <?php
                    $grouped_logs = array();
                    foreach ( $logs as $log ) {
                        $date_only                    = date( 'Y-m-d', strtotime( isset( $log['date'] ) ? $log['date'] : '' ) );
                        $grouped_logs[ $date_only ][] = $log;
                    }
                    foreach ( $grouped_logs as $date => $group ) {
                        echo '<tr>';
                        radio_player_render_table_cell( $date );
                        radio_player_render_table_cell( count( $group ) );
                        radio_player_render_table_cell( count( array_unique( wp_list_pluck( $group, 'ip' ) ) ) );
                        echo '</tr>';
                    }
                    ?>
                    </tbody>
                </table>
            </td>
        </tr>

        <!-- Play Duration by Date -->
        <?php radio_player_render_section_title( __( 'Play Duration by Date', 'radio-player' ) ); ?>
        <tr>
            <td style="padding:0 30px 40px;">
                <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
                    <?php radio_player_render_table_header( [
                            __( 'Date', 'radio-player' ),
                            __( 'Total Duration', 'radio-player' ),
                            __( 'Unique Listeners', 'radio-player' ),
                    ] ); ?>
                    <tbody>
                    <?php
                    foreach ( $grouped_logs as $date => $group ) {
                        echo '<tr>';
                        radio_player_render_table_cell( $date );
                        radio_player_render_table_cell( radio_players_format_duration( array_sum( wp_list_pluck( $group, 'duration' ) ) ) );
                        radio_player_render_table_cell( count( array_unique( wp_list_pluck( $group, 'ip' ) ) ) );
                        echo '</tr>';
                    }
                    ?>
                    </tbody>
                </table>
            </td>
        </tr>

        <!-- Footer -->
        <tr>
            <td style="background:#f5f6fa;padding:20px 30px;text-align:center;color:#888;font-size:12px;">
                <?php echo esc_html__( 'This email was generated by Radio Player on', 'radio-player' ); ?>
                <a href="<?php echo esc_url( site_url() ); ?>"
                   style="color:#2E86DE;text-decoration:none;"><?php echo esc_html( get_bloginfo( 'name' ) ); ?></a>.
            </td>
        </tr>

    </table>
</div>
