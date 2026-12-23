/**
 * Settings 3.0: grouped pages, search, auto-save or an unsaved-changes bar.
 */
import Icon from "./Dashboard/Icon";
import Playback from "./Settings/v3/Playback";
import Sticky from "./Settings/v3/Sticky";
import Popup from "./Settings/v3/Popup";
import NowPlaying from "./Settings/v3/NowPlaying";
import Stats from "./Settings/v3/Stats";
import Css from "./Settings/v3/Css";
import Tools from "./Settings/v3/Tools";
import HttpStreams from "./Settings/v3/HttpStreams";
import Integrations from "./Settings/v3/Integrations";

const {useState, useEffect, useRef, useMemo} = React;
const {__, sprintf, _n} = wp.i18n;

const PAGES = () => [
    {group: __('Player', 'radio-player'), key: 'playback', icon: 'play', tone: 'sky', title: __('Playback', 'radio-player'), desc: __('How players start, sound and behave for every visitor.', 'radio-player'), Comp: Playback},
    {group: __('Player', 'radio-player'), key: 'sticky', icon: 'sticky', tone: 'violet', title: __('Sticky player', 'radio-player'), desc: __('A player that stays on screen while visitors move between pages.', 'radio-player'), Comp: Sticky},
    {group: __('Player', 'radio-player'), key: 'popup', icon: 'popup', tone: 'pink', title: __('Popup player', 'radio-player'), desc: __('Let visitors listen in a separate small window.', 'radio-player'), Comp: Popup},
    {group: __('Data', 'radio-player'), key: 'nowplaying', icon: 'music', tone: 'amber', title: __('Now playing & history', 'radio-player'), desc: __('Song titles, artwork and the history behind Recently Played.', 'radio-player'), Comp: NowPlaying},
    {group: __('Data', 'radio-player'), key: 'stats', icon: 'chart', tone: 'indigo', title: __('Statistics', 'radio-player'), desc: __('What gets counted, who gets reports, and how long data is kept.', 'radio-player'), Comp: Stats},
    {group: __('Display', 'radio-player'), key: 'integrations', icon: 'addon', tone: 'green', title: __('Integrations', 'radio-player'), desc: __('Shortcodes, blocks and page builders: every way to show Radio Player on your site.', 'radio-player'), Comp: Integrations},
    {group: __('Add-ons', 'radio-player'), key: 'proxy', icon: 'http', tone: 'green', title: __('HTTP streams', 'radio-player'), desc: __('Play http:// stations on your https:// site by passing them through a secure relay.', 'radio-player'), Comp: HttpStreams},
    {group: __('Advanced', 'radio-player'), key: 'css', icon: 'code', tone: 'muted', title: __('Custom CSS', 'radio-player'), desc: __('Fine-tune how players look with your own CSS.', 'radio-player'), Comp: Css},
    {group: __('Advanced', 'radio-player'), key: 'tools', icon: 'pulse', tone: 'red', title: __('Tools & health', 'radio-player'), desc: __('Check that everything works, and back up, move or reset your setup.', 'radio-player'), Comp: Tools},
];

/* Search index: page, row id, label, extra words. Labels double as the unsaved-changes names. */
const INDEX = () => [
    ['playback', 'autoplay', __('Autoplay', 'radio-player'), 'start automatically page load'],
    ['playback', 'volume', __('Default volume', 'radio-player'), 'sound level'],
    ['playback', 'autoReconnect', __('Reconnect automatically', 'radio-player'), 'retry backup stream drop'],
    ['playback', 'resumeLocalPlayback', __('Resume audio files', 'radio-player'), 'continue mp3'],
    ['playback', 'persistentPlayback', __('Keep playing across pages', 'radio-player'), 'persistent ajax navigation'],
    ['playback', 'keyboardShortcuts', __('Keyboard shortcuts', 'radio-player'), 'space mute keys'],
    ['playback', 'announceTracks', __('Announce song changes', 'radio-player'), 'screen reader accessibility'],
    ['playback', 'openPlaylist', __('Open the station list by default', 'radio-player'), 'playlist'],
    ['playback', 'playlist_height', __('Station list height', 'radio-player'), 'playlist'],
    ['sticky', 'stickyPlayer', __('Sticky player', 'radio-player'), 'bar footer fixed'],
    ['sticky', 'stickyMode', __('Players in the sticky bar', 'radio-player'), 'several multiple switch'],
    ['sticky', 'stickySwitcher', __('Sticky player stations view', 'radio-player'), 'stations pills tabs dropdown playlist switch'],
    ['sticky', 'minimizePlayerImage', __('Minimized image', 'radio-player'), 'sticky collapsed'],
    ['sticky', 'excludePages', __('Where the sticky player shows', 'radio-player'), 'exclude pages only'],
    ['sticky', 'displayOnMobile', __('Show sticky player on phones', 'radio-player'), 'mobile'],
    ['sticky', 'alwaysSticky', __('Play every player in the sticky bar', 'radio-player'), 'always sticky'],
    ['sticky', 'stickyTriggers', __('Sticky triggers', 'radio-player'), 'css selector button'],
    ['popup', 'alwaysPopup', __('Open players in a popup', 'radio-player'), 'window'],
    ['popup', 'popupButton', __('Pop out option', 'radio-player'), 'popup button menu'],
    ['popup', 'customPopupSize', __('Popup window size', 'radio-player'), 'width height'],
    ['popup', 'popupHeaderContent', __('Popup header', 'radio-player'), 'html'],
    ['popup', 'popupFooterContent', __('Popup footer', 'radio-player'), 'html'],
    ['popup', 'popupTriggers', __('Popup triggers', 'radio-player'), 'css selector button'],
    ['nowplaying', 'metadataRefreshFrequency', __('Check for new songs', 'radio-player'), 'refresh metadata rate server cache'],
    ['nowplaying', 'artworkLookup', __('Find missing artwork', 'radio-player'), 'album cover itunes'],
    ['nowplaying', 'metaDataTextSpeed', __('Scroll long titles', 'radio-player'), 'marquee speed'],
    ['nowplaying', 'metadataIgnore', __('Ignore list', 'radio-player'), 'ads jingles hide titles'],
    ['nowplaying', 'historyRetention', __('Keep song history for', 'radio-player'), 'track history retention'],
    ['nowplaying', 'historyCollector', __('Record when nobody is listening', 'radio-player'), 'collector cron history'],
    ['stats', 'enableStats', __('Collect statistics', 'radio-player'), 'analytics plays'],
    ['stats', 'statsMinSeconds', __('Count a play after', 'radio-player'), 'statistics minimum'],
    ['stats', 'statsIgnoreAdmins', __('Ignore logged-in admins', 'radio-player'), 'statistics'],
    ['stats', 'enableDashboardWidget', __('Dashboard widget', 'radio-player'), 'statistics'],
    ['stats', 'emailReport', __('Email report', 'radio-player'), 'statistics weekly monthly daily mail'],
    ['stats', 'reportingEmail', __('Email report recipients', 'radio-player'), 'send to email address'],
    ['stats', 'emailReportInterval', __('Email report schedule', 'radio-player'), 'how often day time weekly monthly daily'],
    ['stats', 'emailReportSections', __('Email report sections', 'radio-player'), 'include chart stations errors'],
    ['stats', 'emailReportSkipEmpty', __('Skip empty email reports', 'radio-player'), 'no plays'],
    ['stats', 'statsRetention', __('Keep statistics for', 'radio-player'), 'retention'],
    ['integrations', 'list', __('Shortcodes and page builders', 'radio-player'), 'shortcode block elementor divi beaver builder wpbakery bricks widget embed display integrations'],
    ['proxy', 'httpPlayer', __('Play HTTP streams on this site', 'radio-player'), 'proxy relay http https mixed content'],
    ['proxy', 'proxyMode', __('Where streams are relayed', 'radio-player'), 'proxy relay own server plugin relay automatic'],
    ['proxy', 'proxyMaxListeners', __('Listeners on your server at once', 'radio-player'), 'proxy relay limit php workers'],
    ['proxy', 'metadataProxy', __('Song info from the plugin relay', 'radio-player'), 'metadata proxy title'],
    ['proxy', 'proxyWebServer', __('Relay with your web server', 'radio-player'), 'nginx apache rule proxy'],
    ['css', 'customCSS', __('Custom CSS', 'radio-player'), 'style code'],
    ['tools', 'autoSave', __('Save changes automatically', 'radio-player'), 'auto save'],
    ['tools', 'export', __('Export, import and reset', 'radio-player'), 'backup migrate'],
    ['tools', 'health', __('Health check', 'radio-player'), 'diagnostics test streams'],
];

const SLOW_KEYS = ['proxyMaxListeners', 'customCSS', 'popupHeaderContent', 'popupFooterContent', 'persistentExclude', 'reportingEmail', 'popupWidth', 'popupHeight', 'stickyTriggers', 'popupTriggers', 'metadataIgnore', 'playlist_height_custom'];
const LEGACY_TABS = {http: 'proxy', general: 'playback', metadata: 'nowplaying', history: 'nowplaying', statistics: 'stats', playlist: 'playback', diagnostics: 'tools'};

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

function getInitialPage(pages) {
    const keys = pages.map(p => p.key);
    const fromUrl = new URLSearchParams(window.location.search).get('tab');
    let stored = null;
    try { stored = localStorage.getItem('radio_player_settings_tab'); } catch (e) {}
    const pick = k => LEGACY_TABS[k] || k;
    if (fromUrl && keys.includes(pick(fromUrl))) return pick(fromUrl);
    if (stored && keys.includes(pick(stored))) return pick(stored);
    return 'playback';
}

function Search({pages, onPick}) {
    const [q, setQ] = useState('');
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);
    const ref = useRef(null);
    const index = useMemo(INDEX, []);

    const results = q.trim().length < 2 ? [] : index.filter(([, , label, extra]) => (label + ' ' + extra).toLowerCase().includes(q.trim().toLowerCase())).slice(0, 8);

    useEffect(() => {
        const onKey = e => {
            if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) && !document.activeElement?.closest?.('.CodeMirror')) {
                e.preventDefault();
                ref.current?.focus();
            }
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, []);

    const pick = r => {
        onPick(r[0], r[1]);
        setQ('');
        setOpen(false);
        ref.current?.blur();
    };

    return (
        <div className="rp-set-search">
            <Icon name="search" size={15}/>
            <input ref={ref} value={q} placeholder={__('Search settings…', 'radio-player')} aria-label={__('Search settings', 'radio-player')}
                   onChange={e => { setQ(e.target.value); setOpen(true); setActive(0); }}
                   onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
                   onKeyDown={e => {
                       if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(a + 1, results.length - 1)); }
                       if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(a - 1, 0)); }
                       if (e.key === 'Enter' && results[active]) pick(results[active]);
                       if (e.key === 'Escape') { setQ(''); ref.current?.blur(); }
                   }}/>
            <kbd>/</kbd>
            {open && q.trim().length >= 2 && (
                <div className="rp-set-search__menu" role="listbox">
                    {results.length ? results.map((r, i) => {
                        const p = pages.find(x => x.key === r[0]);
                        return (
                            <button key={r[1]} type="button" role="option" aria-selected={i === active} className={i === active ? 'is-active' : ''}
                                    onMouseDown={e => e.preventDefault()} onClick={() => pick(r)}>
                                <span className="rp-set-ico is-muted"><Icon name={p.icon} size={13}/></span>
                                <span><b>{r[2]}</b><small>{p.title}</small></span>
                            </button>
                        );
                    }) : <p className="rp-set-search__none">{__('No settings match.', 'radio-player')}</p>}
                </div>
            )}
        </div>
    );
}

export default function Settings() {
    const pages = useMemo(PAGES, []);
    const [data, setData] = useState(() => ({...(radioPlayer.settings || {})}));
    const [saved, setSaved] = useState(() => ({...(radioPlayer.settings || {})}));
    const [page, setPage] = useState(() => getInitialPage(pages));
    const [status, setStatus] = useState('saved');
    const mainRef = useRef(null);
    const autoSave = data.autoSave !== false;

    const changed = useMemo(() => {
        const keys = new Set([...Object.keys(data), ...Object.keys(saved)]);
        return [...keys].filter(k => !same(data[k], saved[k]));
    }, [data, saved]);

    const set = patch => setData(d => ({...d, ...patch}));

    const save = (next = data) => {
        setStatus('saving');
        return wp.ajax.post('rp_update_settings', {data: next, nonce: radioPlayer.nonce})
            .done(() => {
                setSaved(next);
                radioPlayer.settings = next;
                setStatus('saved');
            })
            .fail(() => setStatus('error'));
    };

    const replaceAll = (next, persist) => {
        setData(next);
        if (persist) save(next);
    };

    // Auto-save (debounced; slower for text you type).
    useEffect(() => {
        if (!changed.length) return;
        if (!autoSave && !changed.includes('autoSave')) {
            setStatus('dirty');
            return;
        }
        const delay = changed.some(k => SLOW_KEYS.includes(k)) ? 1200 : 450;
        const t = setTimeout(() => save(data), delay);
        return () => clearTimeout(t);
    }, [data]);

    useEffect(() => {
        if (!changed.length && status === 'dirty') setStatus('saved');
    }, [changed.length]);

    // Warn before leaving with unsaved changes.
    useEffect(() => {
        const onLeave = e => {
            if (!autoSave && changed.length) { e.preventDefault(); e.returnValue = ''; }
        };
        window.addEventListener('beforeunload', onLeave);
        return () => window.removeEventListener('beforeunload', onLeave);
    }, [autoSave, changed.length]);

    useEffect(() => {
        try { localStorage.setItem('radio_player_settings_tab', page); } catch (e) {}
        const url = new URL(window.location.href);
        url.searchParams.set('tab', page);
        window.history.replaceState(null, '', url);
    }, [page]);

    const goTo = (key, rowId) => {
        setPage(key);
        requestAnimationFrame(() => setTimeout(() => {
            const el = rowId && document.getElementById(`rp-set-${rowId}`);
            if (el) {
                el.scrollIntoView({behavior: 'smooth', block: 'center'});
                el.classList.add('is-flash');
                setTimeout(() => el.classList.remove('is-flash'), 1600);
            } else {
                window.scrollTo({top: 0, behavior: 'smooth'});
            }
        }, 60));
    };

    const current = pages.find(p => p.key === page) || pages[0];

    const Comp = current.Comp;
    const labels = Object.fromEntries(INDEX().map(r => [r[1], r[2]]));
    const changedNames = [...new Set(changed.map(k => labels[k]).filter(Boolean))];
    const groups = [...new Set(pages.map(p => p.group))];

    const statusEl = {
        saving: <span className="rp-set-status is-saving"><span className="rp-b-spinner"/>{__('Saving…', 'radio-player')}</span>,
        saved: <span className="rp-set-status is-saved"><Icon name="check" size={14} strokeWidth={2.6}/>{__('All changes saved', 'radio-player')}</span>,
        error: <span className="rp-set-status is-error"><Icon name="alert" size={14}/>{__('Couldn’t save', 'radio-player')}<button type="button" onClick={() => save()}>{__('Retry', 'radio-player')}</button></span>,
        dirty: <span className="rp-set-status is-dirty"><i/>{__('Unsaved changes', 'radio-player')}</span>,
    }[status];

    return (
        <div className="rp-set">
            <header className="rp-set-top">
                <span className="rp-b-ico is-muted rp-page-ico" aria-hidden="true"><Icon name="gear" size={20}/></span>
                <div className="rp-set-top__titles">
                    <h1>{__('Settings', 'radio-player')}</h1>
                    <p>{__('Site-wide options for every player.', 'radio-player')}</p>
                </div>
                <span className="rp-set-grow"/>
                <Search pages={pages} onPick={goTo}/>
                <span className="rp-set-top__sep"/>
                {!autoSave && changed.length > 0 ? (
                    <div className="rp-set-top__save">
                        <span className="rp-set-status is-dirty" title={changedNames.join(', ')}><i/>{sprintf(_n('%d unsaved change', '%d unsaved changes', changed.length, 'radio-player'), changed.length)}</span>
                        <button type="button" className="rp-b-btn rp-b-btn--sm rp-b-btn--line" onClick={() => setData(saved)}><Icon name="undo" size={14}/>{__('Discard', 'radio-player')}</button>
                        <button type="button" className="rp-b-btn rp-b-btn--sm rp-b-btn--primary" disabled={status === 'saving'} onClick={() => save()}>
                            {status === 'saving' ? <span className="rp-b-spinner is-light"/> : <Icon name="check" size={14} strokeWidth={2.6}/>}{__('Save changes', 'radio-player')}
                        </button>
                    </div>
                ) : statusEl}
            </header>

            <div className="rp-set-body">
                <nav className="rp-set-nav" aria-label={__('Settings sections', 'radio-player')}>
                    {groups.map(g => (
                        <div key={g} className="rp-set-nav__group">
                            <span className="rp-set-nav__label">{g}</span>
                            {pages.filter(p => p.group === g).map(p => (
                                <button key={p.key} type="button" className={`rp-set-nav__item ${page === p.key ? 'is-on' : ''}`} aria-current={page === p.key ? 'page' : undefined} onClick={() => goTo(p.key)} data-tip={p.desc}>
                                    <span className={`rp-set-ico ${page === p.key ? 'is-green' : 'is-muted'}`}><Icon name={p.icon} size={15}/></span>
                                    {p.title}
                                </button>
                            ))}
                        </div>
                    ))}
                    <span className="rp-set-grow"/>
                    <a className="rp-set-nav__guide" href="https://softlabbd.com/docs-category/radio-player/" target="_blank" rel="noreferrer"><Icon name="bookOpen" size={16}/>{__('Settings guide', 'radio-player')}<Icon name="external" size={13}/></a>
                </nav>

                <main className="rp-set-main" ref={mainRef}>
                    <header className="rp-set-head">
                        <span className="rp-set-head__ico"><Icon name={current.icon} size={18}/></span>
                        <div className="rp-set-head__text">
                            <h2>{current.title}</h2>
                            <p>{current.desc}</p>
                        </div>
                        {current.key === 'stats' && radioPlayer.isPro && (
                            <a className="rp-b-btn rp-b-btn--sm rp-b-btn--line" href={`${radioPlayer.admin_url}admin.php?page=radio-player-statistics`}><Icon name="chart" size={14}/>{__('Open Statistics', 'radio-player')}</a>
                        )}
                    </header>
                    <Comp key={current.key} data={data} set={set} goTo={goTo} replaceAll={replaceAll}/>
                </main>
            </div>

        </div>
    );
}
