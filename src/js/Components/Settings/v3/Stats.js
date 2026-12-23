import Icon from "../../Dashboard/Icon";
import {Card, Row, Toggle, Seg, Select, ChipsInput, Button, Note, isPro} from "./ui";
import {exportStatistics} from "../../../includes/functions";

const {__, sprintf} = wp.i18n;
const {useState, useEffect} = React;
const PRO_MSG = __('Upgrade to PRO to collect listening statistics.', 'radio-player');

export default function Stats({data, set}) {
    const {
        enableStats = false, statsMinSeconds = 10, statsIgnoreAdmins = true, enableDashboardWidget = false,
        emailReport = false, reportingEmail = radioPlayer.admin_email || '', emailReportInterval = 'weekly', statsRetention = 0,
        emailReportDay = 1, emailReportTime = '09:00', emailReportSections = ['chart', 'errors', 'stations'], emailReportSkipEmpty = false,
    } = data;
    const [busy, setBusy] = useState('');
    const [status, setStatus] = useState(null);
    const sections = Array.isArray(emailReportSections) ? emailReportSections : [];
    const reportSettings = () => JSON.stringify({reportingEmail, emailReportInterval, emailReportDay, emailReportTime, emailReportSections: sections, emailReportSkipEmpty});

    useEffect(() => {
        if (!emailReport || !isPro()) return;
        wp.ajax.post('rp_email_report_preview', {status_only: 1, nonce: radioPlayer.nonce}).done(setStatus);
    }, [emailReport, emailReportInterval, emailReportDay, emailReportTime]);

    const test = () => {
        setBusy('test');
        wp.ajax.post('rp_send_test_report', {settings: reportSettings(), nonce: radioPlayer.nonce})
            .done(r => Swal.fire({icon: 'success', title: sprintf(__('Test report sent to %s', 'radio-player'), r.to), toast: true, position: 'top-end', timer: 3000, showConfirmButton: false}))
            .fail(e => Swal.fire({icon: 'error', title: typeof e === 'string' ? e : __('The email could not be sent.', 'radio-player')}))
            .always(() => setBusy(''));
    };
    const toggleSection = k => set({emailReportSections: sections.includes(k) ? sections.filter(x => x !== k) : [...sections, k]});
    const DAYS = [__('Monday', 'radio-player'), __('Tuesday', 'radio-player'), __('Wednesday', 'radio-player'), __('Thursday', 'radio-player'), __('Friday', 'radio-player'), __('Saturday', 'radio-player'), __('Sunday', 'radio-player')];
    const TIMES = Array.from({length: 24}, (_, h) => `${String(h).padStart(2, '0')}:00`);

    const clear = () => {
        Swal.fire({
            title: __('Delete all statistics?', 'radio-player'),
            text: __('Every recorded play and listening time will be removed. This can’t be undone.', 'radio-player'),
            icon: 'warning', showCancelButton: true, confirmButtonText: __('Delete statistics', 'radio-player'),
        }).then(r => {
            if (!r.isConfirmed) return;
            wp.ajax.post('rp_clear_statistics', {nonce: radioPlayer.nonce})
                .done(() => Swal.fire({icon: 'success', title: __('Statistics deleted', 'radio-player'), toast: true, timer: 2000, showConfirmButton: false}));
        });
    };

    const off = !isPro() || !enableStats;

    return (
        <>
            <Card icon="chart" tone="indigo" title={__('Tracking', 'radio-player')}>
                <Row id="enableStats" pro title={__('Collect statistics', 'radio-player')} desc={__('Count plays, listening time and top stations. Nothing personal is stored.', 'radio-player')}>
                    <Toggle pro proMsg={PRO_MSG} value={enableStats} label={__('Collect statistics', 'radio-player')} onChange={v => set({enableStats: v})}/>
                </Row>
                {!off && (
                    <>
                        <Row id="statsMinSeconds" title={__('Count a play after', 'radio-player')} desc={__('Short taps don’t count as a listen.', 'radio-player')}>
                            <Seg value={statsMinSeconds} label={__('Count a play after', 'radio-player')} onChange={v => set({statsMinSeconds: v})} options={[
                                {value: 0, icon: 'bolt', label: __('Instantly', 'radio-player')},
                                {value: 10, icon: 'clock', label: '10s'},
                                {value: 30, icon: 'clock', label: '30s'},
                            ]}/>
                        </Row>
                        <Row id="statsIgnoreAdmins" title={__('Ignore logged-in admins', 'radio-player')} desc={__('Your own testing doesn’t skew the numbers.', 'radio-player')}>
                            <Toggle value={statsIgnoreAdmins} label={__('Ignore logged-in admins', 'radio-player')} onChange={v => set({statsIgnoreAdmins: v})}/>
                        </Row>
                        <Row id="enableDashboardWidget" title={__('Dashboard widget', 'radio-player')} desc={__('A small summary on the WordPress Dashboard.', 'radio-player')}>
                            <Toggle value={enableDashboardWidget} label={__('Dashboard widget', 'radio-player')} onChange={v => set({enableDashboardWidget: v})}/>
                        </Row>
                    </>
                )}
            </Card>

            {!off && (
                <>
                    <Card icon="mail" tone="green" title={__('Email report', 'radio-player')}
                          aside={emailReport && status && status.next ? <span className="rp-set-mailnext"><Icon name="calendar" size={13}/>{sprintf(__('Next report: %s', 'radio-player'), status.next)}</span> : null}>
                        <Row id="emailReport" title={__('Send a report by email', 'radio-player')} desc={__('A summary of plays, listeners and top stations, straight to your inbox.', 'radio-player')}>
                            <Toggle value={emailReport} label={__('Send a report by email', 'radio-player')} onChange={v => set({emailReport: v})}/>
                        </Row>
                        {emailReport && (
                            <>
                                <Row id="reportingEmail" stack title={__('Send to', 'radio-player')} desc={__('Add as many people as you like. Press Enter after each address.', 'radio-player')}
                                     sub={<div className="rp-set-mailto"><ChipsInput value={String(reportingEmail || '').split(/[\s,;]+/).filter(Boolean).join('\n')} placeholder={__('Add an email…', 'radio-player')} onChange={v => set({reportingEmail: v})}/></div>}/>
                                <Row id="emailReportInterval" title={__('How often', 'radio-player')} desc={__('Reports cover the period since the last one, in your site’s time zone.', 'radio-player')}>
                                    <div className="rp-set-inline">
                                        <Seg value={emailReportInterval} label={__('How often', 'radio-player')} onChange={v => set({emailReportInterval: v})} options={[
                                            {value: 'daily', label: __('Daily', 'radio-player')},
                                            {value: 'weekly', label: __('Weekly', 'radio-player')},
                                            {value: 'monthly', label: __('Monthly', 'radio-player')},
                                        ]}/>
                                        {emailReportInterval === 'weekly' && (
                                            <Select icon="calendar" width={150} value={emailReportDay} label={__('Day', 'radio-player')} onChange={v => set({emailReportDay: parseInt(v, 10)})}
                                                    options={DAYS.map((d, i) => ({value: i + 1, label: d}))}/>
                                        )}
                                        <Select icon="clock" width={110} value={emailReportTime} label={__('Time', 'radio-player')} onChange={v => set({emailReportTime: v})}
                                                options={TIMES.map(t => ({value: t, label: t}))}/>
                                    </div>
                                </Row>
                                <Row id="emailReportSections" title={__('What to include', 'radio-player')} desc={__('The summary and key numbers are always included.', 'radio-player')}>
                                    <div className="rp-set-pills" role="group" aria-label={__('What to include', 'radio-player')}>
                                        {[
                                            ['chart', 'chart', __('Plays chart', 'radio-player')],
                                            ['errors', 'alert', __('Stream problems', 'radio-player')],
                                            ['stations', 'radio', __('Top stations', 'radio-player')],
                                        ].map(([k, ic, t]) => {
                                            const on = sections.includes(k);
                                            return (
                                                <button key={k} type="button" aria-pressed={on} className={`rp-set-pill ${on ? 'is-on' : ''}`} onClick={() => toggleSection(k)}>
                                                    <Icon name={ic} size={15}/>{t}<span className="rp-set-pill__tick" aria-hidden="true">{on && <Icon name="check" size={11} strokeWidth={3}/>}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </Row>
                                <Row id="emailReportSkipEmpty" title={__('Skip empty reports', 'radio-player')} desc={__('Don’t send when there were no plays in the period.', 'radio-player')}>
                                    <Toggle value={emailReportSkipEmpty} label={__('Skip empty reports', 'radio-player')} onChange={v => set({emailReportSkipEmpty: v})}/>
                                </Row>
                                <div className="rp-set-mailbar">
                                    <Button icon="send" busy={busy === 'test'} onClick={test}>{__('Send a test to me', 'radio-player')}</Button>
                                    <span className="rp-st-grow"/>
                                    {status && status.last && <span className="rp-set-mailbar__last"><Icon name="check" size={13} strokeWidth={2.6}/>{sprintf(__('Last sent %1$s to %2$d', 'radio-player'), status.last, status.lastCount)}</span>}
                                </div>
                            </>
                        )}
                    </Card>

                    <Card icon="history" tone="muted" title={__('Data', 'radio-player')}>
                        <Row id="statsRetention" title={__('Keep statistics for', 'radio-player')} desc={__('Older plays are removed once a day.', 'radio-player')}>
                            <Select icon="calendar" width={180} value={statsRetention} label={__('Keep statistics for', 'radio-player')} onChange={v => set({statsRetention: parseInt(v, 10)})}
                                    options={[[90, __('90 days', 'radio-player')], [180, __('6 months', 'radio-player')], [365, __('1 year', 'radio-player')], [730, __('2 years', 'radio-player')], [0, __('Forever', 'radio-player')]].map(([v, l]) => ({value: v, label: l}))}/>
                        </Row>
                        <Row id="exportStats" title={__('Export statistics', 'radio-player')} desc={__('Download every play and listening time as a CSV file.', 'radio-player')}>
                            <Button icon="download" onClick={() => exportStatistics('2000-01-01', new Date().toISOString().slice(0, 10), 'all')}>{__('Export CSV', 'radio-player')}</Button>
                        </Row>
                        <Row id="clearStats" title={__('Delete all statistics', 'radio-player')} desc={__('Clears every recorded play. This can’t be undone.', 'radio-player')}>
                            <Button icon="trash" tone="danger-soft" onClick={clear}>{__('Delete…', 'radio-player')}</Button>
                        </Row>
                    </Card>
                </>
            )}

            {!isPro() && <Note icon="chart" tone="violet">{__('Listening statistics are part of Radio Player PRO.', 'radio-player')}</Note>}
        </>
    );
}

