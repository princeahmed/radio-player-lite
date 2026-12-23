<?php
/**
 * Statistics email report.
 *
 * Built with tables and inline styles so it renders the same in Gmail, Outlook and Apple Mail.
 *
 * @var array $r Report data from Radio_Player_Email_Report::build().
 */
defined( 'ABSPATH' ) || exit;

$font  = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
$ink   = '#0f172a';
$muted = '#64748b';
$faint = '#94a3b8';
$line  = '#e8ecf1';
$green = '#15803d';
$has   = function ( $key ) use ( $r ) {
	return in_array( $key, $r['sections'], true );
};
$chip  = function ( $change ) {
	if ( null === $change ) {
		return '';
	}
	if ( 0 === $change ) {
		return '<span style="display:inline-block;padding:2px 7px;border-radius:999px;background:#f1f5f9;color:#64748b;font-size:11px;font-weight:600;line-height:16px;">0%</span>';
	}
	$up = $change > 0;

	return sprintf(
		'<span style="display:inline-block;padding:2px 7px;border-radius:999px;background:%s;color:%s;font-size:11px;font-weight:600;line-height:16px;white-space:nowrap;">%s %s%%</span>',
		$up ? '#dcfce7' : '#fee2e2',
		$up ? '#15803d' : '#b91c1c',
		$up ? '&#9650;' : '&#9660;',
		esc_html( number_format_i18n( abs( $change ) ) )
	);
};
$palette = [ [ '#22c55e', '#ffffff' ], [ '#f97316', '#ffffff' ], [ '#8b5cf6', '#ffffff' ] ];
?>
<!doctype html>
<html lang="<?php echo esc_attr( get_bloginfo( 'language' ) ); ?>">
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width,initial-scale=1">
	<meta name="color-scheme" content="light">
	<title><?php echo esc_html( $r['subject'] ); ?></title>
	<style>
		@media (max-width: 620px) {
			.rp-wrap { padding: 0 !important; }
			.rp-card { border-radius: 0 !important; border-left: 0 !important; border-right: 0 !important; }
			.rp-card { border-radius: 0 !important; }
			.rp-pad { padding-left: 20px !important; padding-right: 20px !important; }
			.rp-h1 { font-size: 22px !important; }
			.rp-kpi-val { font-size: 21px !important; }
			.rp-kpis { padding-left: 14px !important; padding-right: 14px !important; }
			.rp-bar { width: 12px !important; }
			.rp-bar-prev { width: 6px !important; }
		}
	</style>
</head>
<body style="margin:0;padding:0;background:#eef1f5;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;"><?php echo esc_html( $r['preheader'] ); ?></div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef1f5;">
	<tr>
		<td class="rp-wrap" align="center" style="padding:32px 12px;">
			<!--[if mso]><table role="presentation" width="600" align="center" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
			<table role="presentation" class="rp-card" width="100%" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:20px;overflow:hidden;font-family:<?php echo esc_attr( $font ); ?>;color:<?php echo esc_attr( $ink ); ?>;border:1px solid <?php echo esc_attr( $line ); ?>;">

				<!-- Header -->
				<tr>
					<td class="rp-pad" style="padding:20px 28px;border-bottom:1px solid <?php echo esc_attr( $line ); ?>;">
						<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
							<tr>
								<td width="40" style="vertical-align:middle;"><img src="<?php echo esc_url( $r['logo'] ); ?>" width="32" height="32" alt="Radio Player" style="display:block;border:0;border-radius:8px;"></td>
								<td style="vertical-align:middle;font-size:14px;font-weight:600;">Radio Player</td>
								<td align="right" style="vertical-align:middle;font-size:12px;color:<?php echo esc_attr( $muted ); ?>;"><?php echo esc_html( $r['host'] ); ?></td>
							</tr>
						</table>
					</td>
				</tr>

				<?php if ( ! $r['plays'] ) : ?>
					<!-- Quiet period -->
					<tr>
						<td class="rp-pad" align="center" style="padding:36px 28px 8px;">
							<div style="font-size:12px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:<?php echo esc_attr( $muted ); ?>;"><?php echo esc_html( $r['tag'] ); ?></div>
							<h1 class="rp-h1" style="margin:12px 0 8px;font-size:24px;line-height:1.25;font-weight:700;"><?php esc_html_e( 'No plays in this period', 'radio-player' ); ?></h1>
							<p style="margin:0;font-size:14px;line-height:1.6;color:#475569;">
								<?php
								if ( $r['prev_plays'] ) {
									/* translators: 1: "last week"…, 2: number of plays. */
									echo esc_html( sprintf( __( 'Nobody pressed play. %1$s had %2$s plays, so something may have changed.', 'radio-player' ), ucfirst( $r['before'] ), number_format_i18n( $r['prev_plays'] ) ) );
								} else {
									esc_html_e( 'Nobody pressed play. Here are a few things to check.', 'radio-player' );
								}
								?>
							</p>
						</td>
					</tr>
					<tr>
						<td class="rp-pad" style="padding:18px 28px 6px;">
							<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
								<?php
								$tips = [
									[ __( 'Check your stream URLs', 'radio-player' ), __( 'Tools & health tests every station in one click.', 'radio-player' ) ],
									[ __( 'Make sure a player is on a page', 'radio-player' ), __( 'Plays are only counted where visitors can see a player.', 'radio-player' ) ],
									[ __( 'Is statistics still on?', 'radio-player' ), __( 'Counting stops when statistics is turned off.', 'radio-player' ) ],
								];
								foreach ( $tips as $tip ) :
									?>
									<tr>
										<td style="padding:12px 0;border-top:1px solid <?php echo esc_attr( $line ); ?>;font-size:13px;line-height:1.5;">
											<strong style="font-weight:600;"><?php echo esc_html( $tip[0] ); ?></strong><br>
											<span style="color:<?php echo esc_attr( $muted ); ?>;"><?php echo esc_html( $tip[1] ); ?></span>
										</td>
									</tr>
								<?php endforeach; ?>
							</table>
						</td>
					</tr>
					<tr>
						<td align="center" style="padding:18px 28px 32px;">
							<a href="<?php echo esc_url( $r['urls']['health'] ); ?>" style="display:inline-block;padding:12px 22px;border-radius:12px;background:<?php echo esc_attr( $green ); ?>;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;"><?php esc_html_e( 'Run a health check', 'radio-player' ); ?></a>
						</td>
					</tr>
				<?php else : ?>

					<!-- Headline -->
					<tr>
						<td class="rp-pad" style="padding:28px 28px 6px;">
							<span style="display:inline-block;padding:4px 10px;border-radius:999px;background:#f0fdf4;color:<?php echo esc_attr( $green ); ?>;font-size:11px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;"><?php echo esc_html( $r['tag'] ); ?></span>
							<h1 class="rp-h1" style="margin:14px 0 8px;font-size:26px;line-height:1.25;font-weight:700;letter-spacing:-.02em;">
								<?php
								/* translators: 1: number of plays (highlighted), 2: "this week", "yesterday"… */
								printf(
									esc_html__( 'Your stations were played %1$s %2$s', 'radio-player' ),
									'<span style="color:' . esc_attr( $green ) . ';">' . esc_html( sprintf( _n( '%s time', '%s times', $r['plays'], 'radio-player' ), number_format_i18n( $r['plays'] ) ) ) . '</span>',
									esc_html( $r['when'] )
								);
								?>
							</h1>
							<p style="margin:0;font-size:14px;line-height:1.6;color:#475569;"><?php echo esc_html( $r['summary'] ); ?></p>
						</td>
					</tr>

					<!-- Key numbers -->
					<tr>
						<td class="rp-kpis" style="padding:14px 22px 0;">
							<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
								<?php foreach ( array_chunk( $r['kpis'], 2 ) as $pair ) : ?>
									<tr>
										<?php foreach ( $pair as $k ) : ?>
											<td width="50%" style="padding:6px;vertical-align:top;">
												<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid <?php echo esc_attr( $line ); ?>;border-radius:14px;">
													<tr>
														<td style="padding:14px 16px;">
															<div style="font-size:12px;color:<?php echo esc_attr( $muted ); ?>;"><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:<?php echo esc_attr( $k['tone'][1] ); ?>;margin-right:6px;vertical-align:middle;"></span><?php echo esc_html( $k['label'] ); ?></div>
															<div style="margin-top:8px;"><span class="rp-kpi-val" style="font-size:26px;font-weight:700;letter-spacing:-.02em;color:<?php echo esc_attr( $ink ); ?>;vertical-align:middle;"><?php echo esc_html( $k['value'] ); ?></span> <?php echo $chip( $k['change'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></div>
															<div style="font-size:11px;color:<?php echo esc_attr( $faint ); ?>;margin-top:3px;"><?php echo esc_html( $r['vs'] ); ?></div>
														</td>
													</tr>
												</table>
											</td>
										<?php endforeach; ?>
									</tr>
								<?php endforeach; ?>
							</table>
						</td>
					</tr>

					<?php if ( $has( 'chart' ) && count( $r['series'] ) > 1 ) :
						$max = max( 1, max( $r['series'] ), max( $r['pseries'] ) );
						?>
						<!-- Chart -->
						<tr>
							<td class="rp-pad" style="padding:24px 28px 0;">
								<div style="font-size:15px;font-weight:600;margin-bottom:12px;"><?php echo esc_html( $r['chart_title'] ); ?></div>
								<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid <?php echo esc_attr( $line ); ?>;border-radius:14px;">
									<tr>
										<td style="padding:16px 10px 12px;">
											<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
												<tr>
													<?php foreach ( $r['series'] as $i => $v ) :
														$top = $i === $r['peak'];
														$h   = max( 2, (int) round( $v / $max * 100 ) );
														$ph  = max( 2, (int) round( ( $r['pseries'][ $i ] ?? 0 ) / $max * 100 ) );
														?>
														<td align="center" valign="bottom" style="padding:0 3px;">
															<div style="font-size:10px;line-height:14px;color:<?php echo $top ? esc_attr( $green ) : esc_attr( $faint ); ?>;font-weight:<?php echo $top ? 600 : 400; ?>;"><?php echo esc_html( number_format_i18n( $v ) ); ?></div>
															<table role="presentation" cellpadding="0" cellspacing="0" style="margin:4px auto 0;">
																<tr>
																	<td valign="bottom" style="height:100px;padding-right:3px;"><div class="rp-bar-prev" style="width:8px;height:<?php echo (int) $ph; ?>px;border-radius:3px 3px 0 0;background:#e2e8f0;font-size:0;line-height:0;">&nbsp;</div></td>
																	<td valign="bottom" style="height:100px;"><div class="rp-bar" style="width:18px;height:<?php echo (int) $h; ?>px;border-radius:4px 4px 0 0;background:<?php echo $top ? '#16a34a' : '#86efac'; ?>;font-size:0;line-height:0;">&nbsp;</div></td>
																</tr>
															</table>
															<div style="font-size:11px;color:<?php echo esc_attr( $muted ); ?>;margin-top:6px;"><?php echo esc_html( $r['labels'][ $i ] ?? '' ); ?></div>
														</td>
													<?php endforeach; ?>
												</tr>
											</table>
											<div style="text-align:center;margin-top:10px;font-size:11px;color:<?php echo esc_attr( $muted ); ?>;">
												<span style="display:inline-block;width:9px;height:9px;border-radius:3px;background:#86efac;vertical-align:middle;margin-right:5px;"></span><?php echo esc_html( ucfirst( $r['when'] ) ); ?>
												&nbsp;&nbsp;
												<span style="display:inline-block;width:9px;height:9px;border-radius:3px;background:#e2e8f0;vertical-align:middle;margin-right:5px;"></span><?php echo esc_html( ucfirst( $r['before'] ) ); ?>
											</div>
										</td>
									</tr>
								</table>
							</td>
						</tr>
					<?php endif; ?>

					<?php if ( $r['failing'] ) : ?>
						<!-- Needs attention -->
						<tr>
							<td class="rp-pad" style="padding:22px 28px 0;">
								<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fff7ed;border:1px solid #fed7aa;border-radius:14px;">
									<tr>
										<td style="padding:14px 16px;font-size:13px;line-height:1.5;color:#7c2d12;">
											<strong style="display:block;font-weight:600;color:#9a3412;">&#9888; <?php
												/* translators: 1: station name, 2: number of errors. */
												echo esc_html( sprintf( _n( '%1$s failed to load %2$s time', '%1$s failed to load %2$s times', $r['failing']['errors'], 'radio-player' ), $r['failing']['title'], number_format_i18n( $r['failing']['errors'] ) ) );
												?></strong>
											<?php esc_html_e( 'Check that the stream URL still works.', 'radio-player' ); ?>
											<div style="margin-top:8px;"><a href="<?php echo esc_url( $r['urls']['activity'] ); ?>" style="color:#c2410c;font-weight:600;text-decoration:none;font-size:12px;"><?php esc_html_e( 'See the errors', 'radio-player' ); ?> &rarr;</a></div>
										</td>
									</tr>
								</table>
							</td>
						</tr>
					<?php endif; ?>

					<?php if ( $has( 'stations' ) && $r['stations'] ) : ?>
						<!-- Top stations -->
						<tr>
							<td class="rp-pad" style="padding:24px 28px 0;">
								<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:6px;">
									<tr>
										<td style="font-size:15px;font-weight:600;"><?php esc_html_e( 'Top stations', 'radio-player' ); ?></td>
										<td align="right" style="font-size:12px;color:<?php echo esc_attr( $faint ); ?>;"><?php esc_html_e( 'Plays · change', 'radio-player' ); ?></td>
									</tr>
								</table>
								<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
									<?php foreach ( $r['stations'] as $n => $s ) :
										$last = $n === count( $r['stations'] ) - 1;
										$bd   = $last ? '' : 'border-bottom:1px solid ' . $line . ';';
										$c    = $palette[ $n % 3 ];
										?>
										<tr>
											<td width="22" style="padding:10px 0;<?php echo esc_attr( $bd ); ?>font-size:12px;font-weight:600;color:<?php echo esc_attr( $faint ); ?>;"><?php echo (int) $n + 1; ?></td>
											<td width="40" style="padding:10px 0;<?php echo esc_attr( $bd ); ?>">
												<?php if ( $s['thumbnail'] ) : ?>
													<img src="<?php echo esc_url( $s['thumbnail'] ); ?>" width="30" height="30" alt="" style="display:block;border:0;border-radius:8px;object-fit:cover;">
												<?php else : ?>
													<div style="width:30px;height:30px;border-radius:8px;background:<?php echo esc_attr( $c[0] ); ?>;color:<?php echo esc_attr( $c[1] ); ?>;font-size:12px;font-weight:700;line-height:30px;text-align:center;"><?php echo esc_html( mb_strtoupper( mb_substr( $s['title'], 0, 1 ) ) ); ?></div>
												<?php endif; ?>
											</td>
											<td style="padding:10px 0;<?php echo esc_attr( $bd ); ?>font-size:13px;font-weight:600;color:<?php echo esc_attr( $ink ); ?>;"><?php echo esc_html( $s['title'] ); ?></td>
											<td align="right" style="padding:10px 10px 10px 0;<?php echo esc_attr( $bd ); ?>font-size:13px;white-space:nowrap;"><strong style="font-weight:600;"><?php echo esc_html( number_format_i18n( $s['plays'] ) ); ?></strong> <span style="font-size:11px;color:<?php echo esc_attr( $faint ); ?>;"><?php echo esc_html( _n( 'play', 'plays', $s['plays'], 'radio-player' ) ); ?></span></td>
											<td align="right" width="60" style="padding:10px 0;<?php echo esc_attr( $bd ); ?>"><?php echo $chip( $s['change'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></td>
										</tr>
									<?php endforeach; ?>
								</table>
							</td>
						</tr>
					<?php endif; ?>

					<!-- Button -->
					<tr>
						<td align="center" style="padding:28px 28px 32px;">
							<a href="<?php echo esc_url( $r['urls']['stats'] ); ?>" style="display:inline-block;padding:12px 22px;border-radius:12px;background:<?php echo esc_attr( $green ); ?>;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;"><?php esc_html_e( 'Open full statistics', 'radio-player' ); ?> &rarr;</a>
						</td>
					</tr>
				<?php endif; ?>

				<!-- Footer -->
				<tr>
					<td class="rp-pad" align="center" style="padding:18px 28px 22px;border-top:1px solid <?php echo esc_attr( $line ); ?>;background:#fafbfc;font-size:12px;line-height:1.6;color:<?php echo esc_attr( $faint ); ?>;">
						<?php
						/* translators: 1: "every Monday"…, 2: site name. */
						echo esc_html( sprintf( __( 'You get this %1$s because email reports are on for %2$s.', 'radio-player' ), $r['every'], $r['site'] ) );
						?>
						<br>
						<a href="<?php echo esc_url( $r['urls']['settings'] ); ?>" style="color:<?php echo esc_attr( $muted ); ?>;"><?php esc_html_e( 'Change how often', 'radio-player' ); ?></a>
						&nbsp;·&nbsp;
						<a href="<?php echo esc_url( $r['urls']['settings'] ); ?>" style="color:<?php echo esc_attr( $muted ); ?>;"><?php esc_html_e( 'Turn off email reports', 'radio-player' ); ?></a>
					</td>
				</tr>
			</table>
			<!--[if mso]></td></tr></table><![endif]-->
		</td>
	</tr>
</table>
</body>
</html>
