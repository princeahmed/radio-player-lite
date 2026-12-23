/**
 * Settings › HTTP streams (Radio Player Proxy add-on 2.0).
 *
 * The add-on holds the logic (relay, checks, REST API); this page is its UI.
 */
import Icon from "../../Dashboard/Icon";
import {Card, Row, Toggle, Seg, TextInput, Note, Button} from "./ui";

const {useState, useEffect, useRef} = React;
const {__, sprintf, _n} = wp.i18n;

const API = '/radio-player-proxy/v1';
const TEST_SECONDS = 20;
const ADDON_URL = 'https://softlabbd.com/radio-player-proxy/';
const UNREACHABLE = ['connect', 'timeout', 'dns', 'blocked-address'];

const passes = r => !!r && r.reach && r.steady && r.complete && r.first_ms !== null && r.first_ms <= 5000;

function ago(then, now) {
    const s = Math.max(0, now - then);
    if (s < 90) return __('just now', 'radio-player');
    if (s < 3600) return sprintf(_n('%d minute ago', '%d minutes ago', Math.round(s / 60), 'radio-player'), Math.round(s / 60));
    if (s < 86400) return sprintf(_n('%d hour ago', '%d hours ago', Math.round(s / 3600), 'radio-player'), Math.round(s / 3600));
    return sprintf(_n('%d day ago', '%d days ago', Math.round(s / 86400), 'radio-player'), Math.round(s / 86400));
}

function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    const el = document.createElement('textarea');
    el.value = text;
    document.body.appendChild(el);
    el.select();
    try { document.execCommand('copy'); } catch (e) {}
    el.remove();
    return Promise.resolve();
}

/**
 * Test one relay path from this browser, the way a listener would reach it:
 * through the same CDN, web server and PHP. The relay sends 4 KB every 250 ms.
 */
async function testTransport(test, onProgress) {
    const out = {reach: false, first_ms: null, steady: false, complete: false, bytes: 0, seconds: 0};

    try {
        const ping = await fetch(test.ping, {cache: 'no-store', credentials: 'omit'});
        const json = await ping.json();
        if (!json || !json.ok) return out;
        out.reach = true;
    } catch (e) {
        return out;
    }

    const started = performance.now();
    const stamps = [];

    try {
        const res = await fetch(`${test.stream}&d=${TEST_SECONDS}`, {cache: 'no-store', credentials: 'omit'});
        if (!res.ok || !res.body) return out;

        const reader = res.body.getReader();

        for (; ;) {
            const {done, value} = await reader.read();
            if (done) break;

            const at = performance.now() - started;
            if (out.first_ms === null) out.first_ms = Math.round(at);
            out.bytes += value.length;
            stamps.push(at);
            onProgress(Math.min(1, at / (TEST_SECONDS * 1000)));
        }
    } catch (e) {
        // A cut connection ends here; what arrived so far still counts.
    }

    const expected = TEST_SECONDS * 4 * 4096;
    let gap = 0;
    for (let n = 1; n < stamps.length; n++) gap = Math.max(gap, stamps[n] - stamps[n - 1]);

    out.seconds = Math.round(out.bytes / (4 * 4096));
    out.complete = out.bytes >= expected * 0.9;
    out.steady = stamps.length > 8 && gap < 3000 && (stamps[stamps.length - 1] - stamps[0]) > Math.min(out.seconds, TEST_SECONDS) * 1000 * 0.6;

    return out;
}

function Promo() {
    return (
        <Card icon="http" title={__('Radio Player Proxy add-on', 'radio-player')}>
            <div className="rp-set-pad rp-set-stack">
                <span>{__('Browsers block http:// streams on https:// sites. The Proxy add-on passes them through a secure relay: your own server first, with the plugin relay as automatic backup. It also fills in missing song titles.', 'radio-player')}</span>
                <a className="rp-b-btn rp-b-btn--sm rp-b-btn--primary" href={ADDON_URL} target="_blank" rel="noreferrer"><Icon name="external" size={14}/>{__('Get the add-on', 'radio-player')}</a>
            </div>
        </Card>
    );
}

function Outdated() {
    return (
        <Card icon="http" title={__('Update the Proxy add-on', 'radio-player')}>
            <div className="rp-set-pad rp-set-stack">
                <Note icon="warn" tone="amber">{__('These settings need Radio Player Proxy 2.0. Until you update, HTTP streams keep playing through the plugin relay.', 'radio-player')}</Note>
                <a className="rp-b-btn rp-b-btn--sm rp-b-btn--primary" href={`${radioPlayer.admin_url}plugins.php`}><Icon name="refresh" size={14}/>{__('Update the add-on', 'radio-player')}</a>
            </div>
        </Card>
    );
}

function Check({tone, icon, title, text, children}) {
    return (
        <div className="rp-set-check">
            <span className={`rp-set-ico is-${tone}`}><Icon name={icon} size={14}/></span>
            <div><b>{title}</b><small>{text}</small></div>
            {children}
        </div>
    );
}

function Manager({data, set}) {
    const [info, setInfo] = useState(null);
    const [error, setError] = useState('');
    const [testing, setTesting] = useState(null);
    const [busy, setBusy] = useState({});
    const [ruleOpen, setRuleOpen] = useState(false);
    const [ruleKind, setRuleKind] = useState('nginx');
    const [copied, setCopied] = useState('');
    const autoTested = useRef(false);

    const enabled = !!data.httpPlayer;
    const mode = ['auto', 'local', 'cloud'].includes(data.proxyMode) ? data.proxyMode : 'auto';
    const max = data.proxyMaxListeners ?? 10;

    const call = (path, body) => wp.apiFetch({path: API + path, method: body ? 'POST' : 'GET', data: body})
        .then(res => { setInfo(res); setError(''); return res; })
        .catch(e => { setError(e?.message || __('The add-on did not answer.', 'radio-player')); });

    useEffect(() => { call('/status'); }, []);

    const runTest = async (source = info) => {
        if (!source || testing) return;

        const results = {direct: null, wp: null};

        for (const test of source.tests) {
            setTesting({transport: test.transport, progress: 0});
            results[test.transport] = await testTransport(test, progress => setTesting({transport: test.transport, progress}));
            if (passes(results[test.transport])) break;
        }

        await call('/test', results);
        setTesting(null);
    };

    // Test once a day when the page is opened.
    useEffect(() => {
        if (!info || autoTested.current || !enabled || mode === 'cloud' || !info.is_ssl) return;
        autoTested.current = true;
        if (!info.server.tested_at || info.now - info.server.tested_at > 86400) runTest(info);
    }, [info, enabled, mode]);

    const act = async (key, path) => {
        setBusy(b => ({...b, [key]: path}));
        await call(path, {key});
        setBusy(b => ({...b, [key]: ''}));
    };

    const testAll = async () => {
        setBusy(b => ({...b, all: 'run'}));
        for (const st of (info?.stations || [])) await act(st.key, '/check');
        setBusy(b => ({...b, all: ''}));
    };

    const copy = (id, text) => copyText(text).then(() => {
        setCopied(id);
        setTimeout(() => setCopied(''), 1800);
    });

    if (!info) {
        return (
            <Card icon="swap" title={__('Relay', 'radio-player')}>
                <div className="rp-set-pad">{error ? <Note icon="alert" tone="red">{error}</Note> : <span className="rp-b-spinner"/>}</div>
            </Card>
        );
    }

    const server = info.server;
    const stations = info.stations || [];
    const localOk = server.local_ok;
    const best = passes(server.direct) ? server.direct : (passes(server.wp) ? server.wp : (server.direct && server.direct.reach ? server.direct : (server.wp || server.direct)));
    const tested = stations.filter(s => s.ok !== null);
    const unreachable = tested.filter(s => !s.ok && UNREACHABLE.includes(s.error));

    /* Where a station is relayed, from the settings on screen. */
    const where = st => {
        if (!enabled) return {tone: '', ico: 'muted', icon: 'off', label: __('Off', 'radio-player')};
        if (mode === 'cloud') return {tone: 'is-blue', ico: 'sky', icon: 'cloud', label: __('Plugin relay', 'radio-player')};
        if (mode === 'local') return {tone: 'is-green', ico: 'green', icon: 'server', label: __('Your server', 'radio-player')};
        if (localOk === false) return {tone: 'is-blue', ico: 'sky', icon: 'cloud', label: __('Plugin relay', 'radio-player')};
        if (st.ok === false && UNREACHABLE.includes(st.error)) return {tone: 'is-blue', ico: 'sky', icon: 'info', label: __('Plugin relay', 'radio-player')};
        if (st.paused_until) return {tone: 'is-amber', ico: 'amber', icon: 'warn', label: __('Plugin relay · paused', 'radio-player')};
        return {tone: 'is-green', ico: 'green', icon: 'check', label: __('Your server', 'radio-player')};
    };

    const why = st => {
        if (st.https) return __('also answers on https://, so no relay is needed', 'radio-player');
        if (st.paused_until && mode === 'auto') {
            return sprintf(__('dropped several times; your server is tried again in %d min', 'radio-player'), Math.max(1, Math.round((st.paused_until - info.now) / 60)));
        }
        if (st.ok === null) return __('not checked yet', 'radio-player');
        if (st.ok) return __('reachable from your server', 'radio-player');

        let port = '';
        try { port = new URL(st.url).port || '80'; } catch (e) {}

        if (st.error === 'connect' || st.error === 'timeout') return sprintf(__('your server can’t connect; the host may block outgoing port %s', 'radio-player'), port);
        if (st.error === 'dns') return __('your server can’t find this address', 'radio-player');
        if (st.error === 'blocked-address') return __('private network address, not allowed', 'radio-player');
        if (st.error === 'not-audio') return __('answers with a web page, not audio', 'radio-player');
        if (st.http_status) return sprintf(__('the station answered with HTTP %d', 'radio-player'), st.http_status);
        return __('the station did not answer', 'radio-player');
    };

    const kindLabel = {backup: __('backup stream', 'radio-player'), quality: __('quality option', 'radio-player')};

    const overall = !enabled ? {tone: '', label: __('Off', 'radio-player')}
        : !info.is_ssl ? {tone: '', label: __('Not needed on http://', 'radio-player')}
            : mode === 'cloud' ? {tone: 'is-blue', label: __('Working · on the plugin relay', 'radio-player')}
                : localOk === null ? {tone: '', label: __('Not tested yet', 'radio-player')}
                    : localOk ? {tone: 'is-green', label: __('Working · relayed by your server', 'radio-player')}
                        : mode === 'auto' ? {tone: 'is-blue', label: __('Working · on the plugin relay', 'radio-player')}
                            : {tone: 'is-red', label: __('Your server can’t relay', 'radio-player')};

    const modes = [
        {value: 'auto', icon: 'wand', title: __('Automatic', 'radio-player'), badge: __('Recommended', 'radio-player'), desc: __('Your server first, plugin relay as backup', 'radio-player')},
        {value: 'local', icon: 'server', title: __('Your server only', 'radio-player'), desc: __('Audio never leaves your hosting', 'radio-player')},
        {value: 'cloud', icon: 'cloud', title: __('Plugin relay only', 'radio-player'), desc: __('No load on your hosting', 'radio-player')},
    ];

    const modeNote = {
        auto: __('Your server relays each stream. If it fails, is full, or can’t reach a station, listeners move to the plugin relay on their own, without an error.', 'radio-player'),
        local: __('Only your server is used. A station your server can’t relay will not play, and listeners above the limit have to try again.', 'radio-player'),
        cloud: __('Every HTTP stream goes through the plugin relay. Your hosting carries no audio traffic.', 'radio-player'),
    }[mode];

    const hostNote = sprintf(
        __('Hello, my WordPress site streams live radio through this script: %s\nThe audio arrives late or is cut off. Could you please turn off output buffering and compression for this URL, and allow it to run without a time limit?', 'radio-player'),
        (info.tests[0]?.ping || '').replace(/[?&]a=ping$/, '')
    );

    const untested = !best;
    const delayOk = !!best && best.reach && best.steady && best.first_ms !== null && best.first_ms <= 5000;
    const longOk = !!best && best.complete;
    const rule = info.rules?.[ruleKind] || '';

    return (
        <>
            {!info.is_ssl && <Note icon="info">{__('This site runs on http://, so browsers play HTTP streams directly and no relay is used. These settings start to matter once the site is on https://.', 'radio-player')}</Note>}
            {error && <Note icon="alert" tone="red">{error}</Note>}

            <Card icon="swap" title={__('Relay', 'radio-player')} aside={<span className={`rp-b-chip ${overall.tone}`}><i className="rp-b-dot"/>{overall.label}</span>}>
                <Row id="httpPlayer" title={__('Play HTTP streams on this site', 'radio-player')} desc={__('For every station whose stream URL starts with http://. HTTPS streams always play directly.', 'radio-player')}>
                    <Toggle value={enabled} label={__('Play HTTP streams on this site', 'radio-player')} onChange={v => set({httpPlayer: v})}/>
                </Row>

                {enabled && (
                    <Row id="proxyMode" stack title={__('Where streams are relayed', 'radio-player')} desc={__('Choose who carries the audio between the station and your listeners.', 'radio-player')}
                         sub={(
                             <div className="rp-set-stack">
                                 <Note icon="info">{modeNote}</Note>
                                 {mode === 'auto' && localOk === false && <Note icon="warn" tone="amber">{__('Your server can’t relay streams right now, so listeners use the plugin relay. Nothing is broken. Your server takes over as soon as it passes the test below.', 'radio-player')}</Note>}
                                 {mode === 'local' && localOk === false && (
                                     <Note icon="alert" tone="red">
                                         {__('HTTP stations may not play: your server did not pass the relay test below.', 'radio-player')}{' '}
                                         <button type="button" className="rp-b-link" onClick={() => set({proxyMode: 'auto'})}>{__('Switch to Automatic', 'radio-player')}</button>
                                     </Note>
                                 )}
                                 {mode !== 'local' && !info.cloud && <Note icon="warn" tone="amber">{__('The plugin relay needs an active add-on license on this site. Until then only your own server is used.', 'radio-player')}</Note>}
                             </div>
                         )}>
                        <div className="rp-set-options" role="radiogroup" aria-label={__('Where streams are relayed', 'radio-player')}>
                            {modes.map(m => (
                                <button key={m.value} type="button" role="radio" aria-checked={mode === m.value}
                                        className={`rp-set-option ${mode === m.value ? 'is-on' : ''}`} onClick={() => set({proxyMode: m.value})}>
                                    <Icon name={m.icon} size={17}/>
                                    <span><b>{m.title}{m.badge && <em className="rp-set-badge">{m.badge}</em>}</b><small>{m.desc}</small></span>
                                    <i className="rp-set-radio"/>
                                </button>
                            ))}
                        </div>
                    </Row>
                )}
            </Card>

            {enabled && mode !== 'cloud' && (
                <Card icon="server" title={__('Your server', 'radio-player')}
                      aside={(
                          <>
                              {testing
                                  ? <span className="rp-b-chip"><span className="rp-b-spinner"/>{sprintf(__('Testing… %d%%', 'radio-player'), Math.round(testing.progress * 100))}</span>
                                  : <span className={`rp-b-chip is-sm ${localOk === null ? '' : localOk ? 'is-green' : 'is-amber'}`}>{localOk === null ? __('Not tested yet', 'radio-player') : localOk ? __('Can relay streams', 'radio-player') : __('Can’t relay streams', 'radio-player')}</span>}
                              {!testing && !!server.tested_at && <span className="rp-set-muted">{sprintf(__('Tested %s', 'radio-player'), ago(server.tested_at, info.now))}</span>}
                              <Button icon="refresh" busy={!!testing} onClick={() => runTest()}>{server.tested_at ? __('Test again', 'radio-player') : __('Test now', 'radio-player')}</Button>
                          </>
                      )}>

                    <Check tone={untested ? 'muted' : delayOk ? 'green' : 'red'} icon={untested ? 'timer' : delayOk ? 'check' : 'alert'}
                           title={__('Sends audio without delay', 'radio-player')}
                           text={untested ? __('Not tested yet.', 'radio-player')
                               : delayOk ? __('Nothing on your host (buffering, compression, CDN) holds the audio back.', 'radio-player')
                                   : !best.reach ? __('The relay could not be reached on your server. A security rule may block it.', 'radio-player')
                                       : best.first_ms === null ? __('No audio arrived. Your host holds the output back or stopped the script.', 'radio-player')
                                           : sprintf(__('The audio arrived late or in bursts (first bytes after %s s). Ask your host to turn off output buffering and compression for the relay URL, or exclude it from your CDN.', 'radio-player'), (best.first_ms / 1000).toFixed(1))}>
                        {!untested && !delayOk && <Button icon={copied === 'host' ? 'check' : 'copy'} onClick={() => copy('host', hostNote)}>{copied === 'host' ? __('Copied', 'radio-player') : __('Copy note for host', 'radio-player')}</Button>}
                    </Check>

                    <Check tone={untested ? 'muted' : longOk ? 'green' : 'red'} icon={untested ? 'timer' : longOk ? 'check' : 'alert'}
                           title={__('Keeps long connections open', 'radio-player')}
                           text={untested ? __('Not tested yet.', 'radio-player')
                               : longOk ? sprintf(__('A %d-second test stream was not cut off.', 'radio-player'), TEST_SECONDS)
                                   : sprintf(__('The test stream was cut after about %d seconds. This needs a higher time limit from your host, or a VPS.', 'radio-player'), best.seconds || 0)}/>

                    <Check tone={!tested.length ? 'muted' : unreachable.length ? 'amber' : 'green'} icon={!tested.length ? 'radio' : unreachable.length ? 'warn' : 'check'}
                           title={__('Reaches stream servers', 'radio-player')}
                           text={!stations.length ? __('You have no HTTP stations yet.', 'radio-player')
                               : !tested.length ? __('Not checked yet. Use “Test all” below.', 'radio-player')
                                   : unreachable.length ? sprintf(_n('%1$d of %2$d checked streams can’t be reached from your server. It uses the plugin relay.', '%1$d of %2$d checked streams can’t be reached from your server. They use the plugin relay.', unreachable.length, 'radio-player'), unreachable.length, tested.length)
                                       : __('Outgoing connections to your stations are allowed.', 'radio-player')}/>

                    <Row id="proxyMaxListeners" title={__('Listeners on your server at once', 'radio-player')}
                         desc={mode === 'auto'
                             ? __('Each listener keeps one PHP worker busy. Extra listeners go to the plugin relay, so your site stays fast. 0 means no limit.', 'radio-player')
                             : __('Each listener keeps one PHP worker busy. Extra listeners can’t connect until someone leaves. 0 means no limit.', 'radio-player')}>
                        <TextInput type="number" width={160} icon="headphones" value={max} suffix={__('max', 'radio-player')} label={__('Listeners on your server at once', 'radio-player')}
                                   onChange={v => set({proxyMaxListeners: Math.max(0, Math.min(1000, parseInt(v, 10) || 0))})}/>
                    </Row>

                    <div className="rp-set-pad rp-set-hint">
                        {[
                            server.transport === 'direct' ? __('Relay path: direct script', 'radio-player') : server.transport === 'wp' ? __('Relay path: through WordPress', 'radio-player') : '',
                            sprintf(_n('%d listener right now', '%d listeners right now', server.listeners, 'radio-player'), server.listeners),
                            server.curl ? 'cURL' : __('sockets (no cURL)', 'radio-player'),
                            server.software,
                        ].filter(Boolean).join(' · ')}
                    </div>
                </Card>
            )}

            {enabled && (
                <Card icon="radio" title={__('HTTP stations', 'radio-player')}
                      aside={!!stations.length && (
                          <>
                              <span className="rp-set-muted">{sprintf(_n('%d stream', '%d streams', stations.length, 'radio-player'), stations.length)}</span>
                              <Button icon="refresh" busy={!!busy.all} onClick={testAll}>{__('Test all', 'radio-player')}</Button>
                          </>
                      )}>
                    {!stations.length && <div className="rp-set-pad rp-set-hint">{__('None of your stations use http://, so there is nothing to relay.', 'radio-player')}</div>}

                    {stations.map(st => {
                        const w = st.https ? {tone: '', ico: 'muted', icon: 'lock', label: __('HTTPS available', 'radio-player')} : where(st);
                        const working = busy[st.key];

                        return (
                            <div key={st.key} className="rp-set-check">
                                <span className={`rp-set-ico is-${w.ico}`}><Icon name={w.icon} size={14}/></span>
                                <div>
                                    <b>{st.title || __('Untitled station', 'radio-player')}{kindLabel[st.kind] && <span className="rp-set-muted"> · {kindLabel[st.kind]}</span>}</b>
                                    <small><span className="rp-set-check__url">{st.url.replace(/^http:\/\//i, '')}</span> · {why(st)}</small>
                                </div>
                                <span className={`rp-b-chip ${w.tone}`}>{w.label}</span>
                                <span className="rp-set-inline">
                                    {st.https && st.kind === 'main' && (
                                        <button type="button" className="rp-b-btn rp-b-btn--xs rp-b-btn--soft" disabled={!!working} onClick={() => act(st.key, '/use-https')}>
                                            {working === '/use-https' ? <span className="rp-b-spinner"/> : <Icon name="link" size={13}/>}{__('Use HTTPS URL', 'radio-player')}
                                        </button>
                                    )}
                                    {!st.https && !!st.paused_until && mode === 'auto' && (
                                        <button type="button" className="rp-b-btn rp-b-btn--xs rp-b-btn--line" disabled={!!working} onClick={() => act(st.key, '/retry')}>
                                            {working === '/retry' ? <span className="rp-b-spinner"/> : <Icon name="undo" size={13}/>}{__('Retry now', 'radio-player')}
                                        </button>
                                    )}
                                    <button type="button" className="rp-b-btn rp-b-btn--xs rp-b-btn--line" disabled={!!working} onClick={() => act(st.key, '/check')}>
                                        {working === '/check' ? <span className="rp-b-spinner"/> : <Icon name="refresh" size={13}/>}{__('Test', 'radio-player')}
                                    </button>
                                </span>
                            </div>
                        );
                    })}
                </Card>
            )}

            <Card icon="music" title={__('Song info', 'radio-player')}>
                <Row id="metadataProxy" title={__('Use the plugin relay when no song title is found', 'radio-player')} desc={__('Your server looks first. The plugin relay is only asked for stations where it comes back empty.', 'radio-player')}>
                    <Toggle value={!!data.metadataProxy} label={__('Use the plugin relay when no song title is found', 'radio-player')} onChange={v => set({metadataProxy: v})}/>
                </Row>
            </Card>

            {enabled && mode !== 'cloud' && (
                <Card icon="sliders" title={__('Advanced', 'radio-player')}>
                    <Row id="proxyWebServer" title={__('Relay with your web server instead of PHP', 'radio-player')}
                         desc={__('For VPS and dedicated servers. An nginx or Apache rule relays streams without PHP workers, so the listener limit no longer applies.', 'radio-player')}
                         sub={ruleOpen && (
                             <div className="rp-set-rule">
                                 {!info.rules?.count
                                     ? <Note icon="info">{__('Add an HTTP station first; the rule is written for your stations.', 'radio-player')}</Note>
                                     : (
                                         <>
                                             <div className="rp-set-inline">
                                                 <Seg value={ruleKind} label={__('Web server', 'radio-player')} onChange={setRuleKind} options={[{value: 'nginx', label: 'nginx'}, {value: 'apache', label: 'Apache'}]}/>
                                                 <span className="rp-set-grow"/>
                                                 <Button icon={copied === 'rule' ? 'check' : 'copy'} onClick={() => copy('rule', rule)}>{copied === 'rule' ? __('Copied', 'radio-player') : __('Copy rule', 'radio-player')}</Button>
                                             </div>
                                             <textarea className="rp-set-textarea is-code" readOnly rows={8} value={rule} aria-label={__('Web server rule', 'radio-player')} onFocus={e => e.target.select()}/>
                                             <label className="rp-b-switch-row">
                                                 <Toggle value={!!data.proxyWebServer} label={__('Use the web server rule', 'radio-player')} onChange={v => set({proxyWebServer: v})}/>
                                                 <span>{__('I added the rule: use it first', 'radio-player')}</span>
                                             </label>
                                             <small className="rp-set-hint">{__('Add the rule again after you add or change an HTTP station. Stations without a rule keep using the PHP relay.', 'radio-player')}</small>
                                         </>
                                     )}
                             </div>
                         )}>
                        <Button icon="code" onClick={() => setRuleOpen(o => !o)}>{ruleOpen ? __('Hide server rule', 'radio-player') : __('Show server rule', 'radio-player')}</Button>
                    </Row>
                </Card>
            )}
        </>
    );
}

export default function HttpStreams({data, set}) {
    if (!radioPlayer.can_proxy_player_addon) return <Promo/>;
    if (!radioPlayer.proxy || !radioPlayer.proxy.version) return <Outdated/>;

    return <Manager data={data} set={set}/>;
}
