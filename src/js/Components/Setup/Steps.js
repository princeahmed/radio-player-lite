import Icon from "../Dashboard/Icon";
import {setupData} from "./data";
import {LAYOUT_OPTIONS} from "../App/Form/Design";
import Confetti from "./Confetti";

const {useState, useEffect, useRef} = React;
const {__, sprintf} = wp.i18n;

function ProTag() {
    return <span className="rp-wiz-pro">PRO</span>;
}

function upsell(message) {
    Swal.fire({
        icon: 'info',
        title: __('This is a PRO feature', 'radio-player'),
        text: message,
        showCancelButton: true,
        confirmButtonText: __('Upgrade to PRO', 'radio-player'),
        cancelButtonText: __('Not now', 'radio-player'),
        customClass: {container: 'radio-player-swal'},
    }).then(r => r.isConfirmed && window.open(setupData().upgrade, '_blank'));
}

/* ---------------------------------------------------------------- Welcome */

export function Welcome({onStart, onLater}) {
    const items = [
        ['radio', 'green', __('Add your station', 'radio-player'), __('Paste a stream link, we check it', 'radio-player')],
        ['palette', 'lav', __('Choose a look', 'radio-player'), __('Layout, colour and extras', 'radio-player')],
        ['send', 'peach', __('Publish it', 'radio-player'), __('A new page, every page or a shortcode', 'radio-player')],
    ];
    const bars = [40, 70, 55, 90, 60, 80, 45, 95, 65, 50, 85, 40, 70, 55, 75, 45];

    return (
        <main className="rp-wiz-welcome">
            <div className="rp-wiz-welcome__card">
                <div className="rp-wiz-welcome__text">
                    <span className="rp-wiz-welcome__pill"><Icon name="clock" size={14}/>{__('About 2 minutes', 'radio-player')}</span>
                    <div>
                        <h1>{__('Get your station on air', 'radio-player')}</h1>
                        <p className="rp-wiz-welcome__lead">{__('Three quick steps and your radio is playing on your website. You can change everything later.', 'radio-player')}</p>
                    </div>
                    <ol className="rp-wiz-welcome__list" aria-label={__('Setup steps', 'radio-player')}>
                        {items.map(([icon, tone, t, x], i) => (
                            <li key={t}>
                                <span className={`rp-wiz-ico is-${tone}`}><Icon name={icon} size={20}/></span>
                                <span className="rp-wiz-welcome__item"><b>{t}</b><small>{x}</small></span>
                                <span className="rp-wiz-welcome__n">{i + 1}</span>
                            </li>
                        ))}
                    </ol>
                    <div className="rp-wiz-welcome__actions">
                        <button type="button" className="rp-wiz-btn rp-wiz-btn--primary rp-wiz-btn--lg" onClick={onStart}>{__('Start setup', 'radio-player')}<Icon name="arrow"/></button>
                        <button type="button" className="rp-wiz-btn rp-wiz-btn--ghost" onClick={onLater}>{__('Skip, I’ll set it up later', 'radio-player')}</button>
                    </div>
                </div>

                <div className="rp-wiz-welcome__art" aria-hidden="true">
                    <span className="rp-wiz-dots"/>
                    <div className="rp-wiz-art">
                        <div className="rp-wiz-art__card">
                            <div className="rp-wiz-art__cover"><span/><i/></div>
                            <div className="rp-wiz-art__station">Radio Padma<em><i/>LIVE</em></div>
                            <div className="rp-wiz-art__song">Réveiller les morts</div>
                            <div className="rp-wiz-art__artist">Xam Hurricane</div>
                            <div className="rp-wiz-art__ctrl">
                                <span className="rp-wiz-art__play"><Icon name="pause" size={20}/></span>
                                <span className="rp-wiz-art__eq">{bars.map((h, i) => <i key={i} style={{height: `${h}%`, opacity: .35 + .65 * ((i * 7) % 10) / 10}}/>)}</span>
                                <span className="rp-wiz-art__vol"><Icon name="volume" size={20}/></span>
                            </div>
                        </div>
                        <span className="rp-wiz-bubble is-green is-1"><span><Icon name="check" size={24} strokeWidth={2.6}/></span></span>
                        <span className="rp-wiz-bubble is-lav is-2"><span><Icon name="headphones" size={24}/></span></span>
                        <span className="rp-wiz-bubble is-peach is-3"><span><Icon name="music" size={24}/></span></span>
                        <span className="rp-wiz-bubble is-rose is-4"><span><Icon name="heart" size={20}/></span></span>
                    </div>
                </div>
            </div>
        </main>
    );
}

/* ---------------------------------------------------------------- Station */

function pickLogo(onPick) {
    if (!window.wp || !wp.media) return;
    const frame = wp.media({title: __('Choose a station logo', 'radio-player'), library: {type: 'image'}, multiple: false});
    frame.on('select', () => {
        const file = frame.state().get('selection').first().toJSON();
        onPick(file.sizes?.medium?.url || file.url);
    });
    frame.open();
}

export function StationStep({stations, setStations, report, setReport}) {
    const main = stations[0];
    const [testing, setTesting] = useState(false);
    const lastTested = useRef('');

    const update = (i, patch) => setStations(list => list.map((s, j) => j === i ? {...s, ...patch} : s));

    const debounce = useRef(null);
    const isUrl = v => /^https?:\/\/[^\s.]+\.[^\s]+/i.test((v || '').trim());

    // Only the newest check may update the screen; older ones are aborted or ignored.
    const request = useRef({id: 0, controller: null, timer: null});

    const stopRequest = () => {
        const r = request.current;
        clearTimeout(r.timer);
        if (r.controller) r.controller.abort();
        r.controller = null;
    };

    useEffect(() => () => {
        clearTimeout(debounce.current);
        stopRequest();
    }, []);

    const test = (value) => {
        const url = ((value !== undefined ? value : main.stream) || '').trim();
        if (!url || url === lastTested.current) return;
        lastTested.current = url;

        stopRequest();
        const id = ++request.current.id;
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        request.current.controller = controller;
        const current = () => id === request.current.id;

        setTesting(true);
        setReport(null);

        // Never spin for ever: give up after 30 seconds and offer a retry.
        request.current.timer = setTimeout(() => {
            if (!current()) return;
            stopRequest();
            request.current.id++;
            lastTested.current = '';
            setTesting(false);
            setReport({reachable: false, errors: [__('The check took too long. The stream may be slow or offline. Try again.', 'radio-player')]});
        }, 30000);

        wp.apiFetch({path: '/radio-player/v1/stream-test', method: 'POST', data: {stream: url}, ...(controller ? {signal: controller.signal} : {})})
            .then(r => {
                if (!current()) return;
                setReport(r);
                update(0, {stream: r.resolved || url, cors: !!r.cors, ...(!main.title && r.name ? {title: r.name} : {})});
            })
            .catch(e => {
                if (!current() || (e && e.name === 'AbortError')) return;
                lastTested.current = '';
                setReport({reachable: false, errors: [(e && e.message) || __('The test failed.', 'radio-player')]});
            })
            .finally(() => {
                if (!current()) return;
                clearTimeout(request.current.timer);
                request.current.controller = null;
                setTesting(false);
            });
    };

    const ok = report && report.reachable && !(report.errors || []).length;
    const np = report && report.now_playing;
    const meta = ok ? [
        report.format || report.bitrate ? ['wave', [report.format, report.bitrate && `${report.bitrate} kbps`].filter(Boolean).join(' · ')] : null,
        np && np.title ? ['music', __('Song info found', 'radio-player')] : null,
        report.server_type || report.server ? ['signal', report.server_type || report.server] : null,
    ].filter(Boolean) : [];

    return (
        <>
            <div className="rp-wiz-head">
                <h1>{__('Add your station', 'radio-player')}</h1>
                <p className="rp-wiz-lead">{__('Paste your stream link. We check it right away and fill in what we can.', 'radio-player')}</p>
            </div>
            <div>
                <label className="rp-wiz-label" htmlFor="rp-wiz-stream">{__('Stream URL', 'radio-player')}</label>
                <div className={`rp-wiz-input ${ok ? 'is-ok' : ''} ${report && !ok ? 'is-warn' : ''}`}>
                    <Icon name="link" size={18}/>
                    <input id="rp-wiz-stream" type="url" value={main.stream} placeholder="https://stream.example.com/live"
                           onChange={e => {
                               const value = e.target.value;
                               update(0, {stream: value});
                               if (report) setReport(null);
                               lastTested.current = '';
                               if (testing) {
                                   stopRequest();
                                   request.current.id++;
                                   setTesting(false);
                               }
                               // Typing: check once the URL looks complete and the user pauses.
                               clearTimeout(debounce.current);
                               if (isUrl(value)) debounce.current = setTimeout(() => test(value), 900);
                           }}
                           onPaste={e => {
                               // Pasting: check straight away.
                               const value = (e.clipboardData || window.clipboardData).getData('text').trim();
                               if (!isUrl(value)) return;
                               e.preventDefault();
                               clearTimeout(debounce.current);
                               update(0, {stream: value});
                               setReport(null);
                               lastTested.current = '';
                               test(value);
                           }}
                           onBlur={() => test()} onKeyDown={e => e.key === 'Enter' && test()}/>
                    {testing ? <span className="rp-wiz-input__state is-loading" role="status"><span className="rp-wiz-spinner" aria-hidden="true"/>{__('Checking…', 'radio-player')}</span>
                        : ok ? <span className="rp-wiz-input__state is-ok"><Icon name="check" strokeWidth={3}/>{__('Works', 'radio-player')}</span>
                            : <button type="button" className="rp-wiz-btn rp-wiz-btn--line rp-wiz-btn--sm" disabled={!main.stream} onClick={() => {
                                lastTested.current = '';
                                test();
                            }}>{__('Check stream', 'radio-player')}</button>}
                </div>
                {!report && <p className="rp-wiz-hint">{__('Works with Shoutcast, Icecast, AzuraCast, Radio.co, HLS and playlist files.', 'radio-player')}</p>}
                {ok && (
                    <p className="rp-wiz-meta" role="status">
                        {meta.map(([icon, text]) => <span key={icon}><Icon name={icon} size={14}/>{text}</span>)}
                        {np && np.title && <span className="is-np"><Icon name="play" size={12}/>{np.artist ? `${np.artist} – ` : ''}{np.title}</span>}
                    </p>
                )}
                {report && !ok && (
                    <p className="rp-wiz-meta is-warn" role="status"><Icon name="alert" size={15}/>{(report.errors || [])[0] || __('We couldn’t confirm this stream. Some streams block server checks but still play in browsers. You can continue.', 'radio-player')}</p>
                )}
            </div>

            <div className="rp-wiz-namerow">
                <div>
                    <span className="rp-wiz-label">{__('Logo', 'radio-player')}</span>
                    <div className={`rp-wiz-logo2 ${main.thumbnail ? 'has-img' : ''}`}>
                        <button type="button" className="rp-wiz-logo2__btn" onClick={() => pickLogo(url => update(0, {thumbnail: url}))}
                                aria-label={main.thumbnail ? __('Change logo', 'radio-player') : __('Upload logo', 'radio-player')}>
                            {main.thumbnail ? <img src={main.thumbnail} alt=""/> : <Icon name="upload" size={20}/>}
                        </button>
                        {!!main.thumbnail && <button type="button" className="rp-wiz-logo2__x" aria-label={__('Remove logo', 'radio-player')} onClick={() => update(0, {thumbnail: ''})}><Icon name="close" size={12} strokeWidth={2.6}/></button>}
                    </div>
                </div>
                <div className="rp-wiz-namerow__name">
                    <label className="rp-wiz-label" htmlFor="rp-wiz-name">{__('Station name', 'radio-player')}</label>
                    <div className="rp-wiz-input"><input id="rp-wiz-name" type="text" value={main.title} placeholder={__('My Radio', 'radio-player')} onChange={e => update(0, {title: e.target.value})}/></div>
                </div>
            </div>
            <p className="rp-wiz-hint is-tight">{__('Logo is optional: a square image, shown when a song has no artwork.', 'radio-player')}</p>

            {stations.slice(1).map((s, idx) => {
                const i = idx + 1;
                return (
                    <div className="rp-wiz-extra" key={i}>
                        <span className="rp-wiz-extra__n">{i + 1}</span>
                        <div className="rp-wiz-input"><input type="text" value={s.title} placeholder={__('Station name', 'radio-player')} aria-label={__('Station name', 'radio-player')} onChange={e => update(i, {title: e.target.value})}/></div>
                        <div className="rp-wiz-input"><input type="url" value={s.stream} placeholder={__('Stream URL', 'radio-player')} aria-label={__('Stream URL', 'radio-player')} onChange={e => update(i, {stream: e.target.value})}/></div>
                        <button type="button" className="rp-wiz-iconbtn" aria-label={__('Remove station', 'radio-player')} onClick={() => setStations(list => list.filter((_, j) => j !== i))}><Icon name="trash"/></button>
                    </div>
                );
            })}

            <button type="button" className="rp-wiz-link" onClick={() => setStations(list => [...list, {title: '', stream: '', thumbnail: ''}])}>
                <Icon name="plus" strokeWidth={2.4}/>{__('Add another station', 'radio-player')}
            </button>
        </>
    );
}

/* ---------------------------------------------------------------- Look & extras */

const COLORS = ['#1f7a4c', '#2a6fa6', '#5150c4', '#b23c64', '#c2621f', '#1f2937'];

export function LookStep({look, setLook, features, setFeatures, isPro}) {
    const set = patch => setLook(l => ({...l, ...patch}));
    const custom = !COLORS.includes(look.accent_color) && !look.accent_adaptive;

    const extras = [
        ['songinfo', 'music', 'green', __('Song info & artwork', 'radio-player'), false],
        ['history', 'history', 'peach', __('Recently played', 'radio-player'), true],
        ['statistics', 'chart', 'lav', __('Listener stats', 'radio-player'), true],
        ['persistent', 'layers', 'sky', __('Keep playing across pages', 'radio-player'), true],
        ['extras', 'timer', 'rose', __('Sleep timer & share', 'radio-player'), false],
    ];

    return (
        <>
            <div className="rp-wiz-head">
                <h1>{__('Make it yours', 'radio-player')}</h1>
                <p className="rp-wiz-lead">{__('Pick a layout, a colour and the extras you want. Everything updates in the preview.', 'radio-player')}</p>
            </div>

            <div>
                <span className="rp-wiz-label">{__('Layout', 'radio-player')}</span>
                <div className="rp-wiz-layouts" role="radiogroup" aria-label={__('Layout', 'radio-player')}>
                    {LAYOUT_OPTIONS().map(l => {
                        const locked = l.pro && !isPro;
                        return (
                            <button key={l.id} type="button" role="radio" aria-checked={look.layout === l.id}
                                    className={`rp-wiz-layout ${look.layout === l.id ? 'is-on' : ''}`}
                                    onClick={() => locked ? upsell(__('The Hero and Station grid layouts are part of Radio Player PRO.', 'radio-player')) : set({layout: l.id})}>
                                <span className={`rp-wiz-thumb is-${l.id}`} aria-hidden="true">
                                    {l.id === 'bar' && <><i className="d"/><i className="l"/></>}
                                    {l.id === 'card' && <><i className="a"/><i className="l"/><i className="d"/></>}
                                    {l.id === 'button' && <i className="p"><i className="t"/><b/></i>}
                                    {l.id === 'hero' && <><i className="d"/><i className="l"/></>}
                                    {l.id === 'grid' && Array.from({length: 6}).map((_, i) => <i key={i} className="t"/>)}
                                </span>
                                <span className="rp-wiz-layout__name">{l.title}{locked && <Icon name="lock" size={12}/>}</span>
                            </button>
                        );
                    })}
                </div>
            </div>

            <div className="rp-wiz-pair">
                <div>
                    <span className="rp-wiz-label">{__('Theme', 'radio-player')}</span>
                    <div className="rp-wiz-seg" role="radiogroup" aria-label={__('Theme', 'radio-player')}>
                        {[['light', 'sun', __('Light', 'radio-player')], ['dark', 'moon', __('Dark', 'radio-player')], ['auto', 'monitor', __('Auto', 'radio-player')]].map(([v, icon, l]) => (
                            <button key={v} type="button" role="radio" aria-checked={look.theme_mode === v} className={look.theme_mode === v ? 'is-on' : ''} onClick={() => set({theme_mode: v})}><Icon name={icon} size={16}/>{l}</button>
                        ))}
                    </div>
                </div>
                <div>
                    <span className="rp-wiz-label">{__('Colour', 'radio-player')}</span>
                    <div className="rp-wiz-colors" role="radiogroup" aria-label={__('Colour', 'radio-player')}>
                        {COLORS.map(c => (
                            <button key={c} type="button" role="radio" aria-checked={!look.accent_adaptive && look.accent_color === c} aria-label={c}
                                    className={`rp-wiz-swatch ${!look.accent_adaptive && look.accent_color === c ? 'is-on' : ''}`} style={{'--c': c}}
                                    onClick={() => set({accent_color: c, accent_adaptive: false})}/>
                        ))}
                        <label className={`rp-wiz-custom ${custom ? 'is-on' : ''}`} style={custom ? {'--c': look.accent_color} : undefined} aria-label={__('Custom colour', 'radio-player')} title={__('Custom colour', 'radio-player')}>
                            <input type="color" value={custom ? look.accent_color : '#1f7a4c'} onChange={e => set({accent_color: e.target.value, accent_adaptive: false})}/>
                            {!custom && <Icon name="plus" size={14} strokeWidth={2.4}/>}
                        </label>
                    </div>
                    <label className="rp-wiz-check">
                        <input type="checkbox" checked={look.accent_adaptive} onChange={() => isPro ? set({accent_adaptive: !look.accent_adaptive}) : upsell(__('Colours that follow each song’s artwork are part of Radio Player PRO.', 'radio-player'))}/>
                        {__('Match each song’s artwork', 'radio-player')}{!isPro && <ProTag/>}
                    </label>
                </div>
            </div>

            <div>
                <span className="rp-wiz-label">{__('Extras', 'radio-player')}</span>
                <div className="rp-wiz-extras">
                    {extras.map(([key, icon, tone, title, pro]) => {
                        const locked = pro && !isPro;
                        const on = !locked && !!features[key];
                        return (
                            <button key={key} type="button" role="switch" aria-checked={on} className={`rp-wiz-xtra ${on ? 'is-on' : ''}`}
                                    onClick={() => locked ? upsell(sprintf(__('%s is part of Radio Player PRO.', 'radio-player'), title)) : setFeatures(f => ({...f, [key]: !f[key]}))}>
                                <span className={`rp-wiz-ico is-sm is-${tone}`}><Icon name={icon} size={18}/></span>
                                <span className="rp-wiz-xtra__t">{title}{locked && <ProTag/>}</span>
                                <span className={`rp-wiz-switch ${on ? 'is-on' : ''}`} aria-hidden="true"/>
                            </button>
                        );
                    })}
                </div>
            </div>
        </>
    );
}

/* ---------------------------------------------------------------- Publish */

export function PublishStep({publish, setPublish, isPro}) {
    const [pages, setPages] = useState(null);
    const set = patch => setPublish(p => ({...p, ...patch}));
    const host = (radioPlayer.site_url || '').replace(/^https?:\/\//, '').replace(/\/$/, '');
    const slug = (publish.title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

    useEffect(() => {
        if (publish.type !== 'existing_page' || pages) return;
        wp.ajax.post('rp_get_pages', {nonce: radioPlayer.nonce}).done(setPages).fail(() => setPages([]));
    }, [publish.type]);

    const options = [
        ['new_page', 'page', 'green', __('New page', 'radio-player'), __('We create a page with your player on it', 'radio-player'), false],
        ['existing_page', 'doc', 'lav', __('Existing page', 'radio-player'), __('Add the player to a page you pick', 'radio-player'), false],
        ['sticky', 'sticky', 'peach', __('Every page', 'radio-player'), __('A sticky bar at the bottom of your site', 'radio-player'), true],
        ['manual', 'code', 'sand', __('I’ll add it myself', 'radio-player'), __('Shortcode, block or Elementor widget', 'radio-player'), false],
    ];

    return (
        <>
            <div className="rp-wiz-head">
                <h1>{__('Put it on your site', 'radio-player')}</h1>
                <p className="rp-wiz-lead">{__('Choose where listeners will find your player.', 'radio-player')}</p>
            </div>
            <div className="rp-wiz-stack" role="radiogroup" aria-label={__('Where to show the player', 'radio-player')}>
                {options.map(([key, icon, tone, title, text, pro]) => {
                    const locked = pro && !isPro;
                    const on = publish.type === key;
                    return (
                        <div key={key} className={`rp-wiz-opt is-col ${on ? 'is-on' : ''}`}>
                            <button type="button" role="radio" aria-checked={on} className="rp-wiz-opt__head"
                                    onClick={() => locked ? upsell(__('The sticky player is part of Radio Player PRO.', 'radio-player')) : set({type: key})}>
                                <span className={`rp-wiz-ico is-${tone}`}><Icon name={icon} size={20}/></span>
                                <span className="rp-wiz-opt__text"><b>{title}{locked && <ProTag/>}</b><small>{text}</small></span>
                                <span className={`rp-wiz-radio ${on ? 'is-on' : ''}`} aria-hidden="true"/>
                            </button>
                            {on && key === 'new_page' && (
                                <div className="rp-wiz-opt__field">
                                    <label className="rp-wiz-label" htmlFor="rp-wiz-page-title">{__('Page title', 'radio-player')}</label>
                                    <div className="rp-wiz-input is-sm"><input id="rp-wiz-page-title" type="text" value={publish.title} onChange={e => set({title: e.target.value})}/></div>
                                    {!!slug && <p className="rp-wiz-hint">{`${host}/${slug}`}</p>}
                                </div>
                            )}
                            {on && key === 'existing_page' && (
                                <div className="rp-wiz-opt__field">
                                    <label className="rp-wiz-label" htmlFor="rp-wiz-page">{__('Page', 'radio-player')}</label>
                                    <div className="rp-wiz-input is-sm">
                                        <select id="rp-wiz-page" value={publish.pageId || ''} onChange={e => set({pageId: parseInt(e.target.value) || 0})}>
                                            <option value="">{pages ? __('Choose a page…', 'radio-player') : __('Loading pages…', 'radio-player')}</option>
                                            {(pages || []).map(p => <option key={p.id} value={p.id}>{p.title || `#${p.id}`}</option>)}
                                        </select>
                                    </div>
                                    <p className="rp-wiz-hint">{__('The player goes at the top of the page.', 'radio-player')}</p>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </>
    );
}

/* ---------------------------------------------------------------- Done */

export function Done({result, config, isPro, onCopy}) {
    const d = setupData();
    const checkRef = useRef(null);
    const r = result || {};
    const layout = (LAYOUT_OPTIONS().find(l => l.id === config.layout) || {}).title;
    const theme = {light: __('Light', 'radio-player'), dark: __('Dark', 'radio-player'), auto: __('Auto', 'radio-player')}[config.theme_mode];
    const where = r.publish === 'manual' ? __('Shortcode', 'radio-player') : r.publish === 'sticky' ? __('Every page', 'radio-player') : (r.page && r.page.title);

    const text = r.publish === 'manual'
        ? sprintf(__('%s is ready. Paste the shortcode wherever you want the player to appear.', 'radio-player'), config.title)
        : r.publish === 'sticky'
            ? sprintf(__('%s now plays on every page of your site.', 'radio-player'), config.title)
            : sprintf(__('%1$s is now playing on your “%2$s” page.', 'radio-player'), config.title, where);

    return (
        <main className="rp-wiz-done">
            <div className="rp-wiz-done__card">
                <Confetti origin={checkRef}/>
                <span className="rp-wiz-done__check" ref={checkRef}><Icon name="check" size={38} strokeWidth={3}/></span>
                <h1>{__('You’re on air', 'radio-player')}</h1>
                <p className="rp-wiz-lead">{text}</p>

                <ul className="rp-wiz-summary">
                    <li><span className="rp-wiz-ico is-xs is-green"><Icon name="radio" size={16}/></span>{config.stations.length > 1 ? sprintf(__('%d stations', 'radio-player'), config.stations.length) : config.title}</li>
                    <li><span className="rp-wiz-ico is-xs is-lav"><Icon name="palette" size={16}/></span>{[layout, theme].filter(Boolean).join(' · ')}</li>
                    {!!where && <li><span className="rp-wiz-ico is-xs is-peach"><Icon name={r.publish === 'manual' ? 'code' : 'page'} size={16}/></span>{where}</li>}
                </ul>

                {r.publish === 'manual' && (
                    <button type="button" className="rp-wiz-code" onClick={onCopy}><code>{r.shortcode}</code><Icon name="copy"/>{__('Copy', 'radio-player')}</button>
                )}

                <div className="rp-wiz-row is-center">
                    {r.page && r.page.url && <a className="rp-wiz-btn rp-wiz-btn--primary" href={r.page.url} target="_blank" rel="noreferrer"><Icon name="ext"/>{r.publish === 'sticky' ? __('View your site', 'radio-player') : __('View your page', 'radio-player')}</a>}
                    <a className="rp-wiz-btn rp-wiz-btn--line" href={r.edit}><Icon name="edit"/>{__('Customize player', 'radio-player')}</a>
                </div>
                <a className="rp-wiz-done__dash" href={d.dashboard}><Icon name="home" size={16}/>{__('Go to dashboard', 'radio-player')}</a>

                {!isPro && (
                    <div className="rp-wiz-upsell">
                        <span className="rp-wiz-ico is-peach"><Icon name="star" size={20}/></span>
                        <div><b>{__('Want song history, stats and a sticky player?', 'radio-player')}</b><small>{__('Upgrade any time. Your setup stays as it is.', 'radio-player')}</small></div>
                        <a className="rp-wiz-upsell__btn" href={d.upgrade}>{__('Get PRO', 'radio-player')}</a>
                    </div>
                )}
            </div>
        </main>
    );
}
