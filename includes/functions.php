<?php

defined( 'ABSPATH' ) || exit;
/**
 * Get metadata
 *
 * @param $post_id
 * @param $key
 * @param string $default
 *
 * @return mixed|string
 * @since 1.0.0
 */
function radio_player_get_meta(  $post_id, $key, $default = ''  ) {
    $meta = get_post_meta( $post_id, $key, true );
    return ( !empty( $meta ) ? $meta : $default );
}

function radio_player_get_setting(  $key, $default = ''  ) {
    $settings = radio_player_get_settings();
    if ( isset( $settings[$key] ) ) {
        return $settings[$key];
    }
    return $default;
}

function radio_player_get_settings() {
    $default_settings = [
        'httpPlayer'               => false,
        'volume'                   => 80,
        'customPopupSize'          => false,
        'popupWidth'               => 420,
        'popupHeight'              => 330,
        'excludeAll'               => false,
        'excludePages'             => [],
        'stickyStyle'              => 'fullwidth',
        'excludeExceptPages'       => [],
        'enableStats'              => false,
        'ads_report_recipients'    => get_bloginfo( 'admin_email' ),
        'metadataRefreshFrequency' => 30,
        'metadataIgnore'           => '',
        'deleteDataOnUninstall'    => false,
        'artworkLookup'            => true,
        'historyRetention'         => 90,
        'historyCollector'         => false,
        'keyboardShortcuts'        => true,
        'announceTracks'           => false,
        'autoReconnect'            => true,
        'persistentPlayback'       => false,
        'persistentExclude'        => '',
        'stickyLayout'             => 'player',
        'autoplayTarget'           => 'player',
        'autoplayPlayer'           => 0,
        'proxyMode'                => 'auto',
        'proxyMaxListeners'        => 10,
        'proxyWebServer'           => false,
    ];
    $saved_settings = get_option( 'radio_player_settings', [] );
    $settings = array_merge( $default_settings, $saved_settings );
    return ( !empty( $settings ) ? $settings : $default_settings );
}

function radio_player_get_players(  $id = false  ) {
    global $wpdb;
    $table_name = $wpdb->prefix . 'radio_player_players';
    if ( $id ) {
        $player = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM {$table_name} WHERE id = %d", $id ), ARRAY_A );
        return radio_player_get_formatted_player( $player );
    }
    $players = $wpdb->get_results( "SELECT * FROM {$table_name}", ARRAY_A );
    $formatted_players = [];
    if ( !empty( $players ) ) {
        foreach ( $players as $player ) {
            $formatted_players[] = radio_player_get_formatted_player( $player );
        }
    }
    if ( $id === 0 ) {
        return $formatted_players[0];
    }
    return $formatted_players;
}

function radio_player_get_formatted_player(  $player  ) {
    if ( empty( $player ) ) {
        return [];
    }
    $player['id'] = intval( $player['id'] );
    $player['status'] = filter_var( $player['status'], FILTER_VALIDATE_BOOLEAN );
    $player['config'] = maybe_unserialize( $player['config'] );
    $player['locations'] = ( !empty( $player['locations'] ) ? array_values( maybe_unserialize( $player['locations'] ) ) : [] );
    return $player;
}

function radio_player_get_stations(  $player_id, $station_index = false  ) {
    $player = radio_player_get_players( $player_id );
    if ( empty( $player ) ) {
        return [];
    }
    $stations = ( !empty( $player['config']['stations'] ) ? $player['config']['stations'] : [] );
    // Support index 0 and other numeric values
    if ( $station_index !== false && isset( $stations[$station_index] ) ) {
        return $stations[$station_index];
    }
    return ( is_array( $stations ) ? $stations : [] );
}

function radio_player_sanitize_array(  $array  ) {
    if ( !is_array( $array ) ) {
        return [];
    }
    foreach ( $array as $key => &$value ) {
        if ( is_array( $value ) ) {
            $value = radio_player_sanitize_array( $value );
        } elseif ( is_bool( $value ) || is_int( $value ) || is_float( $value ) || null === $value ) {
            // Real booleans and numbers from JSON stay as they are (wp_kses_post would turn false into '').
            continue;
        } else {
            if ( in_array( $value, ['true', 'false'], true ) ) {
                $value = filter_var( $value, FILTER_VALIDATE_BOOLEAN );
            } elseif ( is_numeric( $value ) ) {
                if ( strpos( $value, '.' ) !== false ) {
                    $value = floatval( $value );
                } elseif ( filter_var( $value, FILTER_VALIDATE_INT ) !== false && $value <= PHP_INT_MAX ) {
                    $value = intval( $value );
                } else {
                    // Keep large integers or non-integer values as string
                    $value = $value;
                }
            } elseif ( is_string( $value ) && preg_match( '#^https?://\\S+$#i', trim( $value ) ) ) {
                // Links keep their "&" (wp_kses_post would turn it into "&amp;" and break streams with several parameters).
                $value = esc_url_raw( trim( $value ) );
            } else {
                $value = wp_kses_post( $value );
            }
        }
    }
    return $array;
}

function radio_players_format_duration(  $seconds  ) {
    $seconds = (int) $seconds;
    if ( $seconds < 1 ) {
        return '00:00:00';
    }
    $h = str_pad(
        floor( $seconds / 3600 ),
        2,
        '0',
        STR_PAD_LEFT
    );
    $m = str_pad(
        floor( $seconds % 3600 / 60 ),
        2,
        '0',
        STR_PAD_LEFT
    );
    $s = str_pad(
        $seconds % 60,
        2,
        '0',
        STR_PAD_LEFT
    );
    return "{$h}:{$m}:{$s}";
}

/**
 * Autoplay moved from each player to Settings › Playback (3.0).
 * Runs once: if any player had autoplay on, turn the site setting on for the
 * most recently edited one.
 */
function radio_player_migrate_autoplay() {
    $settings = (array) get_option( 'radio_player_settings', [] );
    if ( array_key_exists( 'autoplay', $settings ) ) {
        return;
    }
    $players = (array) radio_player_get_players();
    $chosen = null;
    foreach ( $players as $player ) {
        if ( empty( $player['config'] ) || !is_array( $player['config'] ) || empty( $player['config']['autoplay'] ) ) {
            continue;
        }
        $time = ( strtotime( $player['updated_at'] ?? $player['created_at'] ?? '' ) ?: 0 );
        if ( !$chosen || $time >= $chosen['time'] ) {
            $chosen = [
                'id'   => intval( $player['id'] ),
                'time' => $time,
            ];
        }
    }
    $settings['autoplay'] = !empty( $chosen );
    $settings['autoplayTarget'] = 'player';
    $settings['autoplayPlayer'] = ( $chosen ? $chosen['id'] : 0 );
    update_option( 'radio_player_settings', $settings );
}

add_action( 'admin_init', 'radio_player_migrate_autoplay' );
/**
 * How long the server keeps a station's now-playing data.
 *
 * Half the "Check for new songs" interval (at least 5 seconds), so a new song
 * shows within about one and a half intervals while each stream is still asked
 * at most twice per interval, however many people are listening.
 * "Once" keeps it a minute.
 *
 * @return int Seconds.
 */
function radio_player_metadata_cache_ttl() {
    $frequency = radio_player_get_setting( 'metadataRefreshFrequency', 30 );
    $ttl = ( is_numeric( $frequency ) ? (int) ceil( (int) $frequency / 2 ) : 60 );
    return (int) apply_filters( 'radio_player/metadata_cache_ttl', max( 5, min( 300, $ttl ) ) );
}
