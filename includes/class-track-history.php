<?php
/**
 * Track history: records every track change per station and serves
 * Recently Played, history search and top tracks / artists.
 *
 * @since 3.0.0
 */

defined( 'ABSPATH' ) || exit();

class Radio_Player_Track_History {

	const CRON_COLLECT = 'radio_player_collect_history';
	const CRON_CLEANUP = 'radio_player_cleanup_history';

	private static $instance = null;

	public function __construct() {
		add_filter( 'cron_schedules', [ $this, 'cron_schedules' ] );
		add_action( 'init', [ $this, 'schedule_events' ] );
		add_action( self::CRON_COLLECT, [ __CLASS__, 'collect' ] );
		add_action( self::CRON_CLEANUP, [ __CLASS__, 'cleanup' ] );
	}

	public static function table(): string {
		global $wpdb;

		return $wpdb->prefix . 'radio_player_tracks';
	}

	public static function table_sql( string $charset_collate ): string {
		$table = self::table();

		return "CREATE TABLE $table (
			id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
			station_uid varchar(32) NOT NULL,
			track_id char(16) NOT NULL,
			title varchar(255) NOT NULL DEFAULT '',
			artist varchar(255) NOT NULL DEFAULT '',
			album varchar(255) NOT NULL DEFAULT '',
			artwork text NULL,
			duration int(11) NOT NULL DEFAULT 0,
			listeners int(11) NULL,
			played_at datetime NOT NULL,
			PRIMARY KEY  (id),
			KEY station_played (station_uid,played_at),
			KEY track_id (track_id),
			KEY played_at (played_at)
		) $charset_collate;";
	}

	public static function table_exists(): bool {
		global $wpdb;
		static $exists = null;

		if ( null === $exists ) {
			$exists = self::table() === $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', self::table() ) );
		}

		return $exists;
	}

	/*--------------------------------------------------------------
	# Recording
	--------------------------------------------------------------*/

	/**
	 * Record a track change.
	 */
	public static function record( string $uid, array $track ) {
		global $wpdb;

		if ( empty( $track['title'] ) || ! self::table_exists() ) {
			return;
		}

		$track_id = $track['track_id'] ?? Radio_Player_Metadata::track_id( $track['artist'] ?? '', $track['title'] );
		$table    = self::table();

		// Skip if the same track was logged for this station in the last 30 minutes.
		$recent = $wpdb->get_var( $wpdb->prepare(
			"SELECT id FROM $table WHERE station_uid = %s AND track_id = %s AND played_at > %s LIMIT 1",
			$uid,
			$track_id,
			gmdate( 'Y-m-d H:i:s', time() - 30 * MINUTE_IN_SECONDS )
		) );

		if ( $recent ) {
			return;
		}

		$played_at = ! empty( $track['changed_at'] ) ? (int) $track['changed_at'] : time();

		self::insert( $uid, $track_id, $track, $played_at );
	}

	/**
	 * Import a provider's own song history (rows with played_at timestamps).
	 */
	public static function import_native( string $uid, array $rows ) {
		global $wpdb;

		if ( empty( $rows ) || ! self::table_exists() ) {
			return;
		}

		// Do this at most once every 5 minutes per station.
		$flag = 'radio_player_hist_import_' . $uid;
		if ( get_transient( $flag ) ) {
			return;
		}
		set_transient( $flag, 1, 5 * MINUTE_IN_SECONDS );

		$table = self::table();

		foreach ( $rows as $row ) {
			if ( empty( $row['played_at'] ) || empty( $row['title'] ) ) {
				continue;
			}

			$played_at = (int) $row['played_at'];

			$exists = $wpdb->get_var( $wpdb->prepare(
				"SELECT id FROM $table WHERE station_uid = %s AND track_id = %s AND played_at BETWEEN %s AND %s LIMIT 1",
				$uid,
				$row['track_id'],
				gmdate( 'Y-m-d H:i:s', $played_at - 300 ),
				gmdate( 'Y-m-d H:i:s', $played_at + 300 )
			) );

			if ( ! $exists ) {
				self::insert( $uid, $row['track_id'], $row, $played_at );
			}
		}
	}

	private static function insert( string $uid, string $track_id, array $track, int $played_at ) {
		global $wpdb;

		$wpdb->insert( self::table(), [
			'station_uid' => $uid,
			'track_id'    => $track_id,
			'title'       => mb_substr( (string) $track['title'], 0, 255 ),
			'artist'      => mb_substr( (string) ( $track['artist'] ?? '' ), 0, 255 ),
			'album'       => mb_substr( (string) ( $track['album'] ?? '' ), 0, 255 ),
			'artwork'     => (string) ( $track['art'] ?? '' ),
			'duration'    => (int) ( $track['duration'] ?? 0 ),
			'listeners'   => isset( $track['listeners'] ) && is_numeric( $track['listeners'] ) ? (int) $track['listeners'] : null,
			'played_at'   => gmdate( 'Y-m-d H:i:s', $played_at ),
		], [ '%s', '%s', '%s', '%s', '%s', '%s', '%d', '%d', '%s' ] );

		do_action( 'radio_player/track_recorded', $uid, $track );
	}

	/*--------------------------------------------------------------
	# Queries
	--------------------------------------------------------------*/

	/**
	 * Get history rows.
	 *
	 * @param array $args station (uid), limit, page, search, date (Y-m-d, site time), hour (0-23).
	 */
	public static function get_history( array $args ): array {
		global $wpdb;

		if ( ! self::table_exists() ) {
			return [ 'items' => [], 'total' => 0 ];
		}

		$args = wp_parse_args( $args, [
			'station' => '',
			'limit'   => 10,
			'page'    => 1,
			'search'  => '',
			'date'    => '',
			'hour'    => '',
		] );

		$table  = self::table();
		$where  = [ '1=1' ];
		$params = [];

		if ( $args['station'] ) {
			$stations     = array_filter( array_map( 'sanitize_key', (array) $args['station'] ) );
			$where[]      = 'station_uid IN (' . implode( ',', array_fill( 0, count( $stations ), '%s' ) ) . ')';
			$params       = array_merge( $params, $stations );
		}

		if ( '' !== $args['search'] ) {
			$like     = '%' . $wpdb->esc_like( $args['search'] ) . '%';
			$where[]  = '(title LIKE %s OR artist LIKE %s)';
			$params[] = $like;
			$params[] = $like;
		}

		if ( $args['date'] && preg_match( '/^\d{4}-\d{2}-\d{2}$/', $args['date'] ) ) {
			$hour  = '' !== $args['hour'] && null !== $args['hour'] ? max( 0, min( 23, (int) $args['hour'] ) ) : null;
			$start = $args['date'] . ' ' . ( null === $hour ? '00:00:00' : sprintf( '%02d:00:00', $hour ) );
			$end   = $args['date'] . ' ' . ( null === $hour ? '23:59:59' : sprintf( '%02d:59:59', $hour ) );

			$where[]  = 'played_at BETWEEN %s AND %s';
			$params[] = get_gmt_from_date( $start );
			$params[] = get_gmt_from_date( $end );
		}

		$limit  = max( 1, min( 100, (int) $args['limit'] ) );
		$offset = ( max( 1, (int) $args['page'] ) - 1 ) * $limit;
		$sql_w  = implode( ' AND ', $where );

		$total_sql = "SELECT COUNT(*) FROM $table WHERE $sql_w";
		$total     = (int) ( $params ? $wpdb->get_var( $wpdb->prepare( $total_sql, $params ) ) : $wpdb->get_var( $total_sql ) );

		$sql  = "SELECT * FROM $table WHERE $sql_w ORDER BY played_at DESC, id DESC LIMIT %d OFFSET %d";
		$rows = $wpdb->get_results( $wpdb->prepare( $sql, array_merge( $params, [ $limit, $offset ] ) ), ARRAY_A );

		return [
			'items' => array_map( [ __CLASS__, 'format_row' ], (array) $rows ),
			'total' => $total,
		];
	}

	public static function format_row( array $row ): array {
		$ts = strtotime( $row['played_at'] . ' UTC' );

		return [
			'id'        => (int) $row['id'],
			'station'   => $row['station_uid'],
			'track_id'  => $row['track_id'],
			'title'     => $row['title'],
			'artist'    => $row['artist'],
			'album'     => $row['album'],
			'art'       => $row['artwork'],
			'duration'  => (int) $row['duration'],
			'listeners' => null !== $row['listeners'] ? (int) $row['listeners'] : null,
			'played_at' => $ts,
		];
	}

	/**
	 * Most played tracks.
	 */
	public static function top_tracks( array $args ): array {
		return self::top( $args, 'track' );
	}

	/**
	 * Most played artists.
	 */
	public static function top_artists( array $args ): array {
		return self::top( $args, 'artist' );
	}

	private static function top( array $args, string $type ): array {
		global $wpdb;

		if ( ! self::table_exists() ) {
			return [];
		}

		$args = wp_parse_args( $args, [ 'station' => '', 'start' => '', 'end' => '', 'limit' => 10 ] );

		$table  = self::table();
		$where  = [ "title <> ''" ];
		$params = [];

		if ( $args['station'] ) {
			$where[]  = 'station_uid = %s';
			$params[] = sanitize_key( $args['station'] );
		}

		if ( $args['start'] && $args['end'] ) {
			$where[]  = 'played_at BETWEEN %s AND %s';
			$params[] = get_gmt_from_date( $args['start'] . ' 00:00:00' );
			$params[] = get_gmt_from_date( $args['end'] . ' 23:59:59' );
		}

		if ( 'artist' === $type ) {
			$where[] = "artist <> ''";
			$select  = 'artist, COUNT(*) AS plays, MAX(artwork) AS art, COUNT(DISTINCT track_id) AS tracks';
			$group   = 'artist';
		} else {
			$select = 'track_id, MAX(title) AS title, MAX(artist) AS artist, MAX(artwork) AS art, MAX(station_uid) AS station, COUNT(*) AS plays, MAX(played_at) AS last_played';
			$group  = 'track_id';
		}

		$sql      = "SELECT $select FROM $table WHERE " . implode( ' AND ', $where ) . " GROUP BY $group ORDER BY plays DESC LIMIT %d";
		$params[] = max( 1, min( 100, (int) $args['limit'] ) );

		$rows = (array) $wpdb->get_results( $wpdb->prepare( $sql, $params ), ARRAY_A );

		return array_map( static function ( $row ) {
			$row['plays'] = (int) $row['plays'];
			if ( isset( $row['tracks'] ) ) {
				$row['tracks'] = (int) $row['tracks'];
			}
			if ( isset( $row['last_played'] ) ) {
				$row['last_played'] = strtotime( $row['last_played'] . ' UTC' );
			}

			return $row;
		}, $rows );
	}

	/**
	 * Totals for the Songs tab: songs played, different songs and artists.
	 */
	public static function summary( array $args ): array {
		global $wpdb;

		$empty = [ 'played' => 0, 'songs' => 0, 'artists' => 0 ];
		if ( ! self::table_exists() ) {
			return $empty;
		}

		$args   = wp_parse_args( $args, [ 'station' => '', 'start' => '', 'end' => '' ] );
		$table  = self::table();
		$where  = [ "title <> ''" ];
		$params = [];

		if ( $args['station'] ) {
			$where[]  = 'station_uid = %s';
			$params[] = sanitize_key( $args['station'] );
		}

		if ( $args['start'] && $args['end'] ) {
			$where[]  = 'played_at BETWEEN %s AND %s';
			$params[] = get_gmt_from_date( $args['start'] . ' 00:00:00' );
			$params[] = get_gmt_from_date( $args['end'] . ' 23:59:59' );
		}

		$sql = "SELECT COUNT(*) AS played, COUNT(DISTINCT track_id) AS songs, COUNT(DISTINCT NULLIF(artist, '')) AS artists FROM $table WHERE " . implode( ' AND ', $where );
		$row = $params ? $wpdb->get_row( $wpdb->prepare( $sql, $params ), ARRAY_A ) : $wpdb->get_row( $sql, ARRAY_A ); // phpcs:ignore

		return $row ? array_map( 'intval', $row ) : $empty;
	}

	/*--------------------------------------------------------------
	# Cron
	--------------------------------------------------------------*/

	public function cron_schedules( $schedules ) {
		$schedules['radio_player_minute'] = [
			'interval' => 60,
			'display'  => __( 'Every minute (Radio Player)', 'radio-player' ),
		];

		return $schedules;
	}

	public function schedule_events() {
		if ( ! wp_next_scheduled( self::CRON_CLEANUP ) ) {
			wp_schedule_event( time() + HOUR_IN_SECONDS, 'daily', self::CRON_CLEANUP );
		}

		$collect = radio_player()->is_pro_active() && radio_player_get_setting( 'historyCollector', false );
		$next    = wp_next_scheduled( self::CRON_COLLECT );

		if ( $collect && ! $next ) {
			wp_schedule_event( time() + 60, 'radio_player_minute', self::CRON_COLLECT );
		} elseif ( ! $collect && $next ) {
			wp_clear_scheduled_hook( self::CRON_COLLECT );
		}
	}

	/**
	 * Background collector: fetch now playing for every station with history enabled.
	 */
	public static function collect() {
		// One run at a time, and never more than once a minute, so slow stations can't pile up
		// background requests that tie up the server (and slow down admin pages).
		if ( get_transient( 'radio_player_collector_lock' ) ) {
			return;
		}

		$last = (int) get_option( 'radio_player_collector_last_run', 0 );
		if ( $last && time() - $last < 50 ) {
			return;
		}

		set_transient( 'radio_player_collector_lock', 1, 2 * MINUTE_IN_SECONDS );
		update_option( 'radio_player_collector_last_run', time(), false );

		$started  = microtime( true );
		$stations = array_values( Radio_Player_Stations::all() );
		shuffle( $stations ); // Fair order, so a slow station can't always push the same ones out.

		foreach ( $stations as $station ) {
			// Stop after ~25 seconds; the rest are picked up on the next run.
			if ( microtime( true ) - $started > 25 ) {
				break;
			}

			if ( ! empty( $station['history'] ) && 'local' !== ( $station['source_type'] ?? 'stream' ) ) {
				Radio_Player_Metadata::get_now_playing( $station );
			}
		}

		delete_transient( 'radio_player_collector_lock' );
	}

	/**
	 * Delete rows older than the retention period.
	 */
	public static function cleanup() {
		global $wpdb;

		if ( ! self::table_exists() ) {
			return;
		}

		$days = (int) radio_player_get_setting( 'historyRetention', 90 );

		if ( $days < 1 ) {
			return;
		}

		$table = self::table();
		$wpdb->query( $wpdb->prepare( "DELETE FROM $table WHERE played_at < %s", gmdate( 'Y-m-d H:i:s', time() - $days * DAY_IN_SECONDS ) ) );
	}

	/**
	 * Delete all history (optionally for one station).
	 */
	public static function clear( string $station = '' ) {
		global $wpdb;

		if ( ! self::table_exists() ) {
			return;
		}

		$table = self::table();

		if ( $station ) {
			$wpdb->delete( $table, [ 'station_uid' => $station ], [ '%s' ] );
		} else {
			$wpdb->query( "TRUNCATE TABLE $table" );
		}
	}

	public static function instance() {
		if ( null === self::$instance ) {
			self::$instance = new self();
		}

		return self::$instance;
	}
}

Radio_Player_Track_History::instance();
