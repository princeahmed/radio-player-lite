<?php
defined( 'ABSPATH' ) || exit();

/**
 * Public-network-only HTTP transport. Validation and connection use the same IP.
 * Never fall back to a transport which resolves the hostname again.
 */
class Radio_Player_Safe_HTTP {

	/** Validate without opening a connection. Requests must still use create_handle(). */
	public static function is_safe_url( string $url ): bool {
		return false !== self::resolve_url( $url );
	}

	/**
	 * Return a canonical URL and its public addresses, or fail closed.
	 * Reject ambiguous authorities rather than relying on different URL parsers.
	 */
	private static function resolve_url( string $url ) {
		if ( '' === $url || strlen( $url ) > 4096 || preg_match( '/[\x00-\x20\x7f\\\\]/', $url ) ) {
			return false;
		}

		$parts = wp_parse_url( $url );
		if ( ! is_array( $parts ) || empty( $parts['scheme'] ) || empty( $parts['host'] )
			|| isset( $parts['user'] ) || isset( $parts['pass'] ) ) {
			return false;
		}

		$scheme = strtolower( $parts['scheme'] );
		if ( ! in_array( $scheme, [ 'http', 'https' ], true ) ) {
			return false;
		}
		$port = $parts['port'] ?? ( 'https' === $scheme ? 443 : 80 );
		if ( $port < 1 || $port > 65535 ) {
			return false;
		}

		$host = strtolower( $parts['host'] );
		$is_ipv6 = '[' === $host[0] && ']' === substr( $host, -1 );
		$ip = $is_ipv6 ? substr( $host, 1, -1 ) : $host;
		if ( false !== filter_var( $ip, FILTER_VALIDATE_IP ) ) {
			if ( ! self::is_public_ip( $ip ) || ( strpos( $ip, ':' ) !== false ) !== $is_ipv6 ) {
				return false;
			}
			$addresses = [ $ip ];
		} else {
			$host = rtrim( $host, '.' );
			if ( ! self::is_dns_name( $host ) ) {
				return false;
			}
			$addresses = self::resolve_host( $host );
			if ( false === $addresses ) {
				return false;
			}
		}

		$canonical = $scheme . '://' . $host . ':' . $port . ( $parts['path'] ?? '/' );
		if ( isset( $parts['query'] ) ) {
			$canonical .= '?' . $parts['query'];
		}

		return [ 'url' => $canonical, 'host' => $host, 'port' => $port, 'addresses' => $addresses ];
	}

	private static function is_dns_name( string $host ): bool {
		// A numeric final label may be interpreted by cURL as an alternate IPv4 form.
		return strlen( $host ) <= 253
			&& (bool) preg_match( '/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/D', $host )
			&& ! preg_match( '/(?:^|\.)(?:localhost|local|internal|home|lan)$/D', $host );
	}

	private static function resolve_host( string $host, array $visited = [] ) {
		if ( ! function_exists( 'dns_get_record' ) || isset( $visited[ $host ] ) || count( $visited ) >= 8 ) {
			return false;
		}
		$visited[ $host ] = true;
		// Absolute DNS names prevent resolver search suffixes from changing the target.
		$records = @dns_get_record( $host . '.', DNS_A | DNS_AAAA | DNS_CNAME );
		if ( ! is_array( $records ) || empty( $records ) ) {
			return false;
		}
		$addresses = [];
		foreach ( $records as $record ) {
			if ( 'CNAME' === ( $record['type'] ?? '' ) ) {
				$target = strtolower( rtrim( $record['target'] ?? '', '.' ) );
				$resolved = self::is_dns_name( $target ) ? self::resolve_host( $target, $visited ) : false;
				if ( false === $resolved ) {
					return false;
				}
				$addresses = array_merge( $addresses, $resolved );
				continue;
			}
			$ip = $record['ip'] ?? $record['ipv6'] ?? '';
			// Reject the entire answer, including mixed public/private A and AAAA records.
			if ( ! self::is_public_ip( $ip ) ) {
				return false;
			}
			$addresses[] = $ip;
		}

		if ( empty( $addresses ) ) {
			return false;
		}

		// IPv4 first: many hosts publish an IPv6 address the web server itself cannot route to,
		// which made reachable streams look offline.
		$addresses = array_values( array_unique( $addresses ) );
		usort( $addresses, static function ( $x, $y ) {
			return ( false !== strpos( $x, ':' ) ) <=> ( false !== strpos( $y, ':' ) );
		} );

		return $addresses;
	}

	private static function in_range( string $ip, string $network, int $bits ): bool {
		$address = inet_pton( $ip );
		$prefix = inet_pton( $network );
		if ( false === $address || false === $prefix || strlen( $address ) !== strlen( $prefix ) ) {
			return false;
		}
		$bytes = intdiv( $bits, 8 );
		$remaining = $bits % 8;
		return substr( $address, 0, $bytes ) === substr( $prefix, 0, $bytes )
			&& ( 0 === $remaining || ( ord( $address[ $bytes ] ) & ( 0xff << ( 8 - $remaining ) ) ) === ( ord( $prefix[ $bytes ] ) & ( 0xff << ( 8 - $remaining ) ) ) );
	}

	private static function is_public_ip( string $ip ): bool {
		if ( false === filter_var( $ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE ) ) {
			return false;
		}
		if ( strpos( $ip, ':' ) !== false ) {
			// Global unicast only; exclude transition, protocol-assignment and documentation ranges.
			return self::in_range( $ip, '2000::', 3 )
				&& ! self::in_range( $ip, '2001::', 23 )
				&& ! self::in_range( $ip, '2001:db8::', 32 )
				&& ! self::in_range( $ip, '2002::', 16 )
				&& ! self::in_range( $ip, '3fff::', 20 );
		}
		// FILTER_FLAG_NO_RES_RANGE alone does not exclude all non-public IPv4 space.
		foreach ( [
			[ '0.0.0.0', 8 ], [ '10.0.0.0', 8 ], [ '100.64.0.0', 10 ],
			[ '127.0.0.0', 8 ], [ '169.254.0.0', 16 ], [ '172.16.0.0', 12 ],
			[ '192.0.0.0', 24 ], [ '192.0.2.0', 24 ], [ '192.88.99.0', 24 ],
			[ '192.168.0.0', 16 ], [ '198.18.0.0', 15 ], [ '198.51.100.0', 24 ],
			[ '203.0.113.0', 24 ], [ '224.0.0.0', 4 ], [ '240.0.0.0', 4 ],
		] as $range ) {
			if ( self::in_range( $ip, $range[0], $range[1] ) ) {
				return false;
			}
		}
		return true;
	}

	/**
	 * Create a fresh, pinned connection retaining the hostname for Host and TLS/SNI.
	 * Callers may attach streaming callbacks, but must not replace transport options.
	 * Returns null if the safe transport is unavailable (including missing cURL).
	 */
	public static function create_handle( string $url, int $timeout = 8, array $headers = [] ) {
		if ( ! function_exists( 'curl_init' ) || ! defined( 'CURLOPT_RESOLVE' ) ) {
			return null;
		}
		$target = self::resolve_url( $url );
		if ( false === $target ) {
			return null;
		}
		if ( class_exists( 'WP_Http' ) && ( new WP_Http() )->block_request( $target['url'] ) ) {
			return null;
		}
		foreach ( $headers as $header ) {
			if ( ! is_string( $header ) || preg_match( '/[\r\n\x00]/', $header ) || ! preg_match( '/^(?:Accept|Icy-MetaData|User-Agent):/i', $header ) ) {
				return null;
			}
		}
		$handle = curl_init( $target['url'] );
		if ( ! $handle ) {
			return null;
		}
		$ip = $target['addresses'][0];
		$options = [
			CURLOPT_FOLLOWLOCATION => false,
			CURLOPT_MAXREDIRS      => 0,
			CURLOPT_PROTOCOLS      => CURLPROTO_HTTP | CURLPROTO_HTTPS,
			CURLOPT_REDIR_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS,
			CURLOPT_SSL_VERIFYHOST => 2,
			CURLOPT_SSL_VERIFYPEER => true,
			CURLOPT_PROXY          => '',
			CURLOPT_NOPROXY        => '*',
			CURLOPT_FRESH_CONNECT  => true,
			CURLOPT_FORBID_REUSE   => true,
			CURLOPT_RETURNTRANSFER => true,
			CURLOPT_TIMEOUT        => max( 1, min( 15, $timeout ) ),
			CURLOPT_CONNECTTIMEOUT => max( 1, min( 5, $timeout ) ),
			CURLOPT_HTTPHEADER     => $headers,
			CURLOPT_USERAGENT      => 'Radio-Player/HTTP',
			CURLOPT_HTTP200ALIASES => [ 'ICY 200 OK' ],
			CURLOPT_IPRESOLVE      => strpos( $ip, ':' ) !== false ? CURL_IPRESOLVE_V6 : CURL_IPRESOLVE_V4,
		];
		if ( false === filter_var( trim( $target['host'], '[]' ), FILTER_VALIDATE_IP ) ) {
			$address = strpos( $ip, ':' ) !== false ? '[' . $ip . ']' : $ip;
			$options[ CURLOPT_RESOLVE ] = [ $target['host'] . ':' . $target['port'] . ':' . $address ];
		}
		if ( defined( 'WPINC' ) && is_readable( ABSPATH . WPINC . '/certificates/ca-bundle.crt' ) ) {
			$options[ CURLOPT_CAINFO ] = ABSPATH . WPINC . '/certificates/ca-bundle.crt';
		}
		if ( ! curl_setopt_array( $handle, $options ) ) {
			curl_close( $handle );
			return null;
		}
		return $handle;
	}

	/** HTTP status of the last request() / request_follow() call (0 when no response arrived). */
	public static $last_status = 0;

	/** Short machine-readable reason the last request failed: blocked, network, status, too_large, redirects. */
	public static $last_error = '';

	/**
	 * GET/HEAD that follows up to $max_redirects redirects. Every hop is validated and
	 * pinned again by request(), so a redirect can never reach a private or local address.
	 */
	public static function request_follow( string $url, string $method = 'GET', int $timeout = 8, array $headers = [], int $max_redirects = 3 ) {
		for ( $hop = 0; $hop <= $max_redirects; $hop ++ ) {
			$response = self::request( $url, $method, $timeout, $headers, true );

			if ( false === $response ) {
				return false;
			}

			if ( $response['status'] < 300 || $response['status'] >= 400 ) {
				return $response;
			}

			$location = $response['headers']['location'][0] ?? '';
			if ( '' === $location ) {
				self::$last_error = 'status';
				return false;
			}

			$url = self::absolute_url( $location, $url );
		}

		self::$last_error = 'redirects';

		return false;
	}

	/** Resolve a redirect Location against the URL that sent it. */
	private static function absolute_url( string $location, string $base ): string {
		if ( preg_match( '#^https?://#i', $location ) ) {
			return $location;
		}

		$parts  = wp_parse_url( $base );
		$origin = $parts['scheme'] . '://' . $parts['host'] . ( isset( $parts['port'] ) ? ':' . $parts['port'] : '' );

		if ( 0 === strpos( $location, '//' ) ) {
			return $parts['scheme'] . ':' . $location;
		}

		if ( 0 === strpos( $location, '/' ) ) {
			return $origin . $location;
		}

		$dir = isset( $parts['path'] ) ? preg_replace( '#/[^/]*$#', '/', $parts['path'] ) : '/';

		return $origin . $dir . $location;
	}

	/**
	 * Bounded GET/HEAD request; redirects are deliberately never followed here.
	 * With $allow_redirect a 3xx response is returned (status and headers) instead of
	 * failing, so request_follow() can validate the next hop itself.
	 */
	public static function request( string $url, string $method = 'GET', int $timeout = 8, array $headers = [], bool $allow_redirect = false ) {
		self::$last_status = 0;
		self::$last_error  = '';

		if ( ! in_array( $method, [ 'GET', 'HEAD' ], true ) ) {
			return false;
		}
		$handle = self::create_handle( $url, $timeout, $headers );
		if ( ! $handle ) {
			self::$last_error = 'blocked';
			return false;
		}
		$body = '';
		$response_headers = [];
		$header_bytes = 0;
		$too_large = false;
		$configured = curl_setopt_array( $handle, [
			CURLOPT_NOBODY => 'HEAD' === $method,
			CURLOPT_HEADERFUNCTION => static function ( $ch, $line ) use ( &$response_headers, &$header_bytes, &$too_large ) {
				$length = strlen( $line );
				$header_bytes += $length;
				if ( $header_bytes > 65536 ) {
					$too_large = true;
					return 0;
				}
				if ( preg_match( '/^HTTP\/\S+\s+\d+/', $line ) ) {
					$response_headers = [];
				} elseif ( strpos( $line, ':' ) !== false ) {
					list( $name, $value ) = explode( ':', $line, 2 );
					$response_headers[ strtolower( trim( $name ) ) ][] = trim( $value );
				}
				return $length;
			},
			CURLOPT_WRITEFUNCTION => static function ( $ch, $chunk ) use ( &$body, &$too_large ) {
				if ( strlen( $body ) + strlen( $chunk ) > 1048576 ) {
					$too_large = true;
					return 0;
				}
				$body .= $chunk;
				return strlen( $chunk );
			},
		] );
		$result = $configured ? curl_exec( $handle ) : false;
		$status = (int) curl_getinfo( $handle, CURLINFO_HTTP_CODE );
		curl_close( $handle );
		self::$last_status = $status;
		if ( $too_large ) {
			self::$last_error = 'too_large';
			return false;
		}
		if ( $allow_redirect && $status >= 300 && $status < 400 ) {
			return [ 'status' => $status, 'headers' => $response_headers, 'body' => '' ];
		}
		if ( false === $result || $status < 200 || $status >= 300 ) {
			self::$last_error = $status ? 'status' : 'network';
			return false;
		}
		return [ 'status' => $status, 'headers' => $response_headers, 'body' => $body ];
	}
}
