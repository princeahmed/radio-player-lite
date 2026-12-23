/**
 * Builder › Stations: live streams and audio files, as an ordered list of cards.
 */
import CreatableSelect from "react-select/creatable";
import {arrayMoveImmutable} from "array-move";
import {SortableContainer, SortableElement} from "react-sortable-hoc";
import AppContext from "../../../contexts/AppContext";
import StationExtras from "../Form/StationExtras";
import {showProModal} from "../../../includes/functions";
import Icon from "../../Dashboard/Icon";
import {PanelHead, PanelFoot, Seg} from "./ui";

const {useState, useContext, useEffect, useRef} = React;
const {__, _n, sprintf} = wp.i18n;

const placeholderLogo = () => radioPlayer.plugin_url + '/assets/images/placeholder.png';
const isUrl = v => /^https?:\/\/[^\s.]+\.[^\s]+/i.test((v || '').trim());

const pickMedia = (type, onPick) => {
    const frame = wp.media({
        title: type === 'audio' ? __('Select an audio file', 'radio-player') : __('Select a logo', 'radio-player'),
        library: {type},
        button: {text: __('Select', 'radio-player')},
        multiple: false,
    });
    frame.on('select', () => {
        const file = frame.state().get('selection').first().toJSON();
        onPick(type === 'image' ? (file.sizes?.medium?.url || file.url) : file.url, file);
    });
    frame.open();
};

const hostOf = (url) => {
    try {
        const u = new URL(url);
        return (u.host + u.pathname).replace(/\/$/, '');
    } catch (e) {
        return url || '';
    }
};

const fileOf = (url) => (url || '').split('?')[0].split('/').pop();

/**
 * Check a stream from this browser, the way a listener's browser loads it.
 * Used when the site's server cannot reach the stream (hosts often block the
 * ports radio servers use), so a stream that is live is not shown as offline.
 */
function browserCheck(url) {
    return new Promise(resolve => {
        if (/^http:/i.test(url) && location.protocol === 'https:') return resolve(false);

        if (/\.m3u8(\?|$)/i.test(url)) {
            const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
            const t = setTimeout(() => { ctl && ctl.abort(); resolve(false); }, 10000);
            fetch(url, {mode: 'no-cors', cache: 'no-store', signal: ctl ? ctl.signal : undefined})
                .then(() => resolve(true)).catch(() => resolve(false)).finally(() => clearTimeout(t));
            return;
        }

        const audio = new Audio();
        let done = false;
        const finish = ok => {
            if (done) return;
            done = true;
            clearTimeout(timer);
            ['loadedmetadata', 'canplay', 'error'].forEach(n => audio.removeEventListener(n, handlers[n]));
            audio.removeAttribute('src');
            try { audio.load(); } catch (e) { /* nothing to release */ }
            resolve(ok);
        };
        const handlers = {loadedmetadata: () => finish(true), canplay: () => finish(true), error: () => finish(false)};
        const timer = setTimeout(() => finish(false), 12000);
        Object.keys(handlers).forEach(n => audio.addEventListener(n, handlers[n]));
        audio.preload = 'auto';
        audio.muted = true;
        audio.src = url;
        try { audio.load(); } catch (e) { finish(false); }
    });
}

const BROWSER_NOTE = () => __('Your server could not reach this stream, but it plays in the browser, so listeners will hear it. Song info may be missing, because your server fetches it. If it is, ask your host to allow outgoing connections to the stream’s port.', 'radio-player');

function StatusChip({station, state}) {
    if (station.source_type === 'local') {
        return <span className="rp-b-chip is-blue"><Icon name="music" size={12}/>{__('Audio file', 'radio-player')}</span>;
    }
    if (!station.stream) return <span className="rp-b-chip is-amber">{__('No stream yet', 'radio-player')}</span>;
    if (!state) return <span className="rp-b-chip"><Icon name="radio" size={12}/>{__('Live stream', 'radio-player')}</span>;
    if (state.testing) return <span className="rp-b-chip"><span className="rp-b-spinner"/>{__('Checking…', 'radio-player')}</span>;

    const r = state.report;
    if (r && r.reachable && !(r.errors || []).length) {
        return <span className="rp-b-chip is-green"><i className="rp-b-dot"/>{r.bitrate ? sprintf(__('Live · %s kbps', 'radio-player'), r.bitrate) : __('Live', 'radio-player')}</span>;
    }
    return <span className="rp-b-chip is-red"><i className="rp-b-dot"/>{__('Can’t reach stream', 'radio-player')}</span>;
}

const StationCard = SortableElement(({station, idx, count, open, state, options, onToggle, onChange, onTest, onRemove, onDuplicate, onCreateCategory}) => {
    const urlRef = useRef(null);
    const debounce = useRef(null);
    const isLocal = station.source_type === 'local';
    const report = state?.report;
    const ok = report && report.reachable && !(report.errors || []).length;
    const failed = !isLocal && report && !ok && !state?.testing;
    const np = report?.now_playing;

    useEffect(() => () => clearTimeout(debounce.current), []);

    const isHttp = /^http:/i.test(station.stream || '') && location.protocol === 'https:' && !(radioPlayer.can_proxy_player_addon && (radioPlayer.proxy ? radioPlayer.proxy.on : radioPlayer.settings?.httpPlayer));
    const isPlaylist = /\.(pls|m3u|xspf|asx)(\?|$)/i.test(station.stream || '');

    return (
        <div className={`rp-b-station ${open ? 'is-open' : ''} ${failed ? 'is-failed' : ''}`}>
            <div className="rp-b-station__head">
                {count > 1 && <span className="rp-b-drag" title={__('Drag to reorder', 'radio-player')}><Icon name="drag" size={16}/></span>}
                <button type="button" className="rp-b-station__toggle" onClick={onToggle} aria-expanded={open}>
                    <img className="rp-b-station__logo" src={station.thumbnail || placeholderLogo()} alt=""/>
                    <span className="rp-b-station__name">
                        <b>{station.title || __('Untitled station', 'radio-player')}</b>
                        <small>{isLocal ? (station.stream ? fileOf(station.stream) : __('No file chosen', 'radio-player')) : (station.stream ? hostOf(station.stream) : __('Paste a stream URL', 'radio-player'))}</small>
                    </span>
                    <StatusChip station={station} state={state}/>
                    <Icon name="chevron" size={18} className="rp-b-station__chev"/>
                </button>
            </div>

            {failed && !open && (
                <div className="rp-b-station__problem">
                    <Icon name="warn" size={16}/>
                    <span>{(report.errors || [])[0] || __('It may be offline, or it blocks requests from your server.', 'radio-player')}</span>
                    <button type="button" className="rp-b-btn rp-b-btn--line rp-b-btn--xs" onClick={onToggle}><Icon name="edit" size={13}/>{__('Edit URL', 'radio-player')}</button>
                    <button type="button" className="rp-b-btn rp-b-btn--danger rp-b-btn--xs" onClick={() => onTest(station.stream, true)}><Icon name="refresh" size={13}/>{__('Check again', 'radio-player')}</button>
                </div>
            )}

            {open && (
                <div className="rp-b-station__body">
                    <div className="rp-b-field">
                        <span className="rp-b-label">{__('Source', 'radio-player')}</span>
                        <Seg full value={isLocal ? 'local' : 'stream'} label={__('Source', 'radio-player')}
                             options={[
                                 {value: 'stream', icon: 'radio', label: __('Live stream', 'radio-player')},
                                 {value: 'local', icon: 'music', label: __('Audio file', 'radio-player')},
                             ]}
                             onChange={v => onChange({source_type: v})}/>
                        <span className="rp-b-hint">{__('Play a live stream URL, or an MP3 / audio file from your Media Library or a link.', 'radio-player')}</span>
                    </div>

                    {!isLocal ? (
                        <div className="rp-b-field">
                            <label className="rp-b-label" htmlFor={`rp-b-stream-${idx}`}>{__('Stream URL', 'radio-player')}</label>
                            <div className={`rp-b-input ${ok ? 'is-ok' : ''} ${failed ? 'is-error' : ''}`}>
                                <Icon name="link" size={17}/>
                                <input id={`rp-b-stream-${idx}`} ref={urlRef} type="url" value={station.stream || ''} placeholder="https://stream.example.com/live"
                                       onChange={e => {
                                           const value = e.target.value;
                                           onChange({stream: value});
                                           clearTimeout(debounce.current);
                                           if (isUrl(value)) debounce.current = setTimeout(() => onTest(value), 900);
                                       }}
                                       onPaste={e => {
                                           const value = (e.clipboardData || window.clipboardData).getData('text').trim();
                                           if (!isUrl(value)) return;
                                           e.preventDefault();
                                           clearTimeout(debounce.current);
                                           onChange({stream: value});
                                           onTest(value, true);
                                       }}
                                       onBlur={() => isUrl(station.stream) && onTest(station.stream)}/>
                                {state?.testing
                                    ? <span className="rp-b-input__state"><span className="rp-b-spinner"/>{__('Checking…', 'radio-player')}</span>
                                    : ok ? <span className="rp-b-input__state is-ok"><Icon name="check" size={15} strokeWidth={3}/>{__('Checked', 'radio-player')}</span>
                                        : <button type="button" className="rp-b-btn rp-b-btn--line rp-b-btn--xs" disabled={!station.stream} onClick={() => onTest(station.stream, true)}><Icon name="refresh" size={13}/>{__('Check', 'radio-player')}</button>}
                            </div>

                            {ok && (
                                <div className="rp-b-chips">
                                    {report.format && <span className="rp-b-chip">{report.format}</span>}
                                    {report.bitrate && <span className="rp-b-chip">{report.bitrate} kbps</span>}
                                    {report.server_type && report.server_type !== 'unknown' && <span className="rp-b-chip">{report.server_type}</span>}
                                    <span className={`rp-b-chip ${np && np.title ? 'is-green' : ''}`}><Icon name="music" size={12}/>{np && np.title ? __('Song info found', 'radio-player') : __('No song info', 'radio-player')}</span>
                                    {report.cors && <span className="rp-b-chip is-green"><Icon name="check" size={12} strokeWidth={3}/>{__('Visualizer ready', 'radio-player')}</span>}
                                </div>
                            )}

                            {ok && np && np.title && (
                                <div className="rp-b-nowline"><i className="rp-b-dot"/><span>{__('Now playing:', 'radio-player')} <b>{np.artist ? `${np.artist} – ` : ''}{np.title}</b></span></div>
                            )}

                            {failed && (
                                <div className="rp-b-problem">
                                    <Icon name="warn" size={16}/>
                                    <div>{(report.errors || []).map((e, i) => <p key={i}>{e}</p>)}</div>
                                    <button type="button" className="rp-b-btn rp-b-btn--danger rp-b-btn--xs" onClick={() => onTest(station.stream, true)}><Icon name="refresh" size={13}/>{__('Check again', 'radio-player')}</button>
                                </div>
                            )}

                            {ok && (report.warnings || []).map((w, i) => <div key={i} className="rp-b-note is-amber"><Icon name="info" size={15}/>{w}</div>)}
                            {isHttp && (
                                <div className="rp-b-httpwarn">
                                    <span className="rp-b-httpwarn__ico"><Icon name="http" size={18}/></span>
                                    <div className="rp-b-httpwarn__text">
                                        <b>{ok ? __('The stream works, but browsers will block it on your site', 'radio-player') : __('Browsers will block this stream on your site', 'radio-player')}</b>
                                        <small>{__('Your site is https:// and this link is http://.', 'radio-player')}</small>
                                    </div>
                                    <div className="rp-b-httpwarn__actions">
                                        <button type="button" className="rp-b-btn rp-b-btn--line rp-b-btn--xs" onClick={() => {
                                            const secure = station.stream.replace(/^http:/i, 'https:');
                                            onChange({stream: secure});
                                            onTest(secure, true);
                                        }}>{__('Try https://', 'radio-player')}</button>
                                        {radioPlayer.can_proxy_player_addon
                                            ? <a className="rp-b-btn rp-b-btn--primary rp-b-btn--xs" href={`${radioPlayer.admin_url}admin.php?page=radio-player-settings&tab=proxy`}>{__('Turn the relay on', 'radio-player')}</a>
                                            : <a className="rp-b-btn rp-b-btn--primary rp-b-btn--xs" href="https://softlabbd.com/radio-player-proxy/" target="_blank" rel="noopener noreferrer">{__('Get the Proxy add-on', 'radio-player')}</a>}
                                    </div>
                                </div>
                            )}
                            {isPlaylist && !ok && <div className="rp-b-note"><Icon name="info" size={15}/>{__('This is a playlist file. Radio Player uses the stream inside it automatically when you check or save.', 'radio-player')}</div>}
                        </div>
                    ) : (
                        <div className="rp-b-field">
                            <span className="rp-b-label">{__('Audio file', 'radio-player')}</span>
                            <div className="rp-b-file">
                                <span className="rp-b-ico is-blue"><Icon name="music" size={18}/></span>
                                <span className="rp-b-file__name">{station.stream ? fileOf(station.stream) : __('No file chosen yet', 'radio-player')}</span>
                                <button type="button" className="rp-b-btn rp-b-btn--line rp-b-btn--sm" onClick={() => pickMedia('audio', url => onChange({stream: url}))}>
                                    <Icon name="upload" size={15}/>{station.stream ? __('Change', 'radio-player') : __('Choose from Media Library', 'radio-player')}
                                </button>
                            </div>
                            <div className="rp-b-input is-sm">
                                <Icon name="link" size={15}/>
                                <input type="url" value={station.stream || ''} placeholder={__('…or paste a link to an MP3 file', 'radio-player')} onChange={e => onChange({stream: e.target.value})}/>
                            </div>
                        </div>
                    )}

                    <div className="rp-b-grid-name">
                        <div className="rp-b-field">
                            <label className="rp-b-label" htmlFor={`rp-b-title-${idx}`}>{__('Station name', 'radio-player')}</label>
                            <div className="rp-b-input"><input id={`rp-b-title-${idx}`} type="text" value={station.title || ''} placeholder={__('My Radio', 'radio-player')} onChange={e => onChange({title: e.target.value})}/></div>
                        </div>
                        <div className="rp-b-field">
                            <span className="rp-b-label">{__('Logo', 'radio-player')}</span>
                            <div className="rp-b-logo">
                                <button type="button" className="rp-b-logo__img" onClick={() => pickMedia('image', url => onChange({thumbnail: url}))} aria-label={__('Change logo', 'radio-player')}>
                                    <img src={station.thumbnail || placeholderLogo()} alt=""/>
                                    <span><Icon name="upload" size={14}/>{__('Change', 'radio-player')}</span>
                                </button>
                            </div>
                        </div>
                    </div>

                    {count > 1 && (
                        <div className="rp-b-field">
                            <span className="rp-b-label">{__('Categories', 'radio-player')} <em>{__('(optional)', 'radio-player')}</em></span>
                            <CreatableSelect
                                isMulti
                                options={options}
                                className="radio-player-select rp-b-select"
                                classNamePrefix="radio-player-select"
                                onChange={selected => onChange({playlist: selected})}
                                onCreateOption={onCreateCategory}
                                value={station.playlist || []}
                                placeholder={__('Add a category…', 'radio-player')}
                            />
                            <span className="rp-b-hint">{__('Listeners can filter the station list by category.', 'radio-player')}</span>
                        </div>
                    )}

                    <span className="rp-b-sublabel rp-b-optional">{__('Optional, add any time', 'radio-player')}</span>
                    <div className="rp-b-legacy">
                        <StationExtras station={station} onChange={onChange}/>
                    </div>

                    <div className="rp-b-station__actions">
                        <button type="button" className="rp-b-link" onClick={onDuplicate}><Icon name="dup" size={15}/>{__('Duplicate station', 'radio-player')}</button>
                        {count > 1 && <button type="button" className="rp-b-link is-danger" onClick={onRemove}><Icon name="trash" size={15}/>{__('Remove', 'radio-player')}</button>}
                    </div>
                </div>
            )}
        </div>
    );
});

/* First station of a new player: one focused card instead of an empty list. */
function StartCard({onStream, onFile, players, onCopy}) {
    const [source, setSource] = useState('stream');
    const [url, setUrl] = useState('');
    const inputRef = useRef(null);
    const isStream = source === 'stream';

    useEffect(() => { if (inputRef.current) inputRef.current.focus(); }, [source]);

    const submit = value => {
        const v = (value ?? url).trim();
        if (!isUrl(v)) return;
        if (isStream) onStream(v); else onFile(v);
    };

    return (
        <div className="rp-b-start">
            <Seg full value={source} label={__('Source', 'radio-player')} onChange={v => { setSource(v); setUrl(''); }}
                 options={[
                     {value: 'stream', icon: 'radio', label: __('Live stream', 'radio-player')},
                     {value: 'local', icon: 'music', label: __('Audio file', 'radio-player')},
                 ]}/>

            <div className="rp-b-field">
                <label className="rp-b-label" htmlFor="rp-b-start-url">{isStream ? __('Stream URL', 'radio-player') : __('Audio file link', 'radio-player')}</label>
                <div className="rp-b-start__field">
                    <Icon name="link" size={18}/>
                    <input id="rp-b-start-url" ref={inputRef} type="url" value={url}
                           placeholder={isStream ? 'https://stream.example.com/live' : 'https://example.com/show.mp3'}
                           onChange={e => setUrl(e.target.value)}
                           onKeyDown={e => e.key === 'Enter' && submit()}
                           onPaste={e => {
                               const value = (e.clipboardData || window.clipboardData).getData('text').trim();
                               if (!isUrl(value) || !isStream) return;
                               e.preventDefault();
                               setUrl(value);
                               submit(value);
                           }}/>
                    <button type="button" className="rp-b-btn rp-b-btn--primary" disabled={!isUrl(url)} onClick={() => submit()}>
                        <Icon name={isStream ? 'pulse' : 'plus'} size={15} strokeWidth={2.2}/>{isStream ? __('Check stream', 'radio-player') : __('Add file', 'radio-player')}
                    </button>
                </div>
                <span className="rp-b-hint">{isStream
                    ? __('Pasting a link checks it straight away. Works with Shoutcast, Icecast, AzuraCast, Radio.co, HLS (.m3u8) and playlist files (.pls, .m3u).', 'radio-player')
                    : __('An MP3 or other audio file. Listeners get play, pause and seek controls for it.', 'radio-player')}</span>
            </div>

            {(!isStream || players.length > 0) && <div className="rp-b-start__or">{__('or', 'radio-player')}</div>}

            <div className="rp-b-start__alts">
                {!isStream && (
                    <button type="button" className="rp-b-start__alt" onClick={() => pickMedia('audio', (fileUrl, file) => onFile(fileUrl, file))}>
                        <span className="rp-b-ico is-muted"><Icon name="upload" size={16}/></span>
                        <span><b>{__('Choose from Media Library', 'radio-player')}</b><small>{__('Upload or pick an audio file', 'radio-player')}</small></span>
                    </button>
                )}
                {players.length > 0 && (
                    <label className="rp-b-start__alt">
                        <span className="rp-b-ico is-muted"><Icon name="dup" size={16}/></span>
                        <span><b>{__('Copy an existing player', 'radio-player')}</b><small>{__('Start from one you already made', 'radio-player')}</small></span>
                        <select value="" onChange={e => e.target.value && onCopy(e.target.value)} aria-label={__('Copy an existing player', 'radio-player')}>
                            <option value="">{__('Choose…', 'radio-player')}</option>
                            {players.map(p => <option key={p.id} value={p.id}>{p.title || p.config?.title || `#${p.id}`}</option>)}
                        </select>
                    </label>
                )}
            </div>
        </div>
    );
}

const StationList = SortableContainer(({children}) => <div className="rp-b-stations">{children}</div>);

export default function StationsPanel({step, total, onNext, isNew = false, canCreate = false, onCreate}) {
    const {editData, setEditData, players = []} = useContext(AppContext);
    const stations = editData.stations || [];
    const isPro = !!radioPlayer.isPro;

    const [open, setOpen] = useState(stations.length === 1 ? 0 : null);
    const [states, setStates] = useState({}); // per station index: {testing, report}
    const reqs = useRef({});

    const [options, setOptions] = useState([]);
    useEffect(() => {
        setOptions(stations.flatMap(s => s?.playlist || []).filter((item, i, all) => i === all.findIndex(t => t.value === item.value)));
    }, [stations]);

    const update = (index, patch) => setEditData(data => ({
        ...data,
        stations: (data.stations || []).map((s, i) => (i === index ? {...s, ...patch} : s)),
    }));

    const test = (index, value, force = false, fresh = null) => {
        const station = fresh || stations[index];
        const url = (value || '').trim();
        if (!url || !station) return;

        const prev = reqs.current[index];
        if (!force && prev && prev.url === url) return;

        const id = (prev?.id || 0) + 1;
        reqs.current[index] = {id, url};
        const current = () => reqs.current[index]?.id === id;

        setStates(s => ({...s, [index]: {testing: true, report: null}}));

        // The server could not confirm the stream: see whether it plays in this browser before calling it offline.
        const settle = (report) => {
            if (!report || !report.unreached) return setStates(s => ({...s, [index]: {testing: false, report}}));

            browserCheck(url).then(plays => {
                if (!current() && reqs.current[index]?.url) return;
                setStates(s => ({...s, [index]: {testing: false, report: plays
                    ? {...(report || {}), reachable: true, browserOnly: true, errors: [], warnings: [BROWSER_NOTE(), ...((report && report.warnings) || [])]}
                    : report}}));
            });
        };

        // A busy server can keep the check waiting. After a few seconds, see whether the stream
        // plays in this browser and show it as live meanwhile; the server's answer replaces this.
        const early = setTimeout(() => {
            if (!current()) return;
            browserCheck(url).then(plays => {
                if (!plays || !current()) return;
                setStates(s => (s[index] && s[index].testing ? {...s, [index]: {testing: false, report: {reachable: true, browserOnly: true, errors: [], warnings: []}}} : s));
            });
        }, 6000);

        const timer = setTimeout(() => {
            if (!current()) return;
            reqs.current[index] = {id: id + 1, url: ''};
            settle({reachable: false, unreached: true, errors: [__('The check took too long. The stream may be slow or offline.', 'radio-player')]});
        }, 45000);

        wp.apiFetch({path: '/radio-player/v1/stream-test', method: 'POST', data: {station: {...station, stream: url}}})
            .then(r => {
                if (!current()) return;
                settle(r);
                const patch = {cors: !!r.cors};
                if (r.resolved) Object.assign(patch, {stream: r.resolved, playlist_url: url});
                const untitled = !station.title || station.title === __('Station Title', 'radio-player');
                if (untitled && r.name) patch.title = r.name;
                update(index, patch);
                // A new player takes its name from its first station until you name it.
                if (index === 0 && r.name) setEditData(data => (data.title ? data : {...data, title: r.name}));
            })
            .catch(e => {
                if (!current()) return;
                reqs.current[index] = {id, url: ''};
                settle({reachable: false, unreached: true, errors: [e?.message || __('The check could not run.', 'radio-player')]});
            })
            .finally(() => { clearTimeout(timer); clearTimeout(early); });
    };

    const add = (source_type) => {
        if (!isPro && stations.length >= 1) {
            showProModal(__('Upgrade to PRO to add multiple stations in the same player.', 'radio-player'));
            return;
        }
        const station = {
            title: source_type === 'local' ? __('Audio file', 'radio-player') : __('Station Title', 'radio-player'),
            stream: '',
            source_type,
            thumbnail: placeholderLogo(),
            playlist: [],
        };
        setEditData(data => ({...data, stations: [...(data.stations || []), station]}));
        setOpen(stations.length);
        if (source_type === 'local') setTimeout(() => pickMedia('audio', url => update(stations.length, {stream: url})), 50);
    };

    /* First station of a new player (from the start card). */
    const startStream = url => {
        const station = {title: '', stream: url, source_type: 'stream', thumbnail: placeholderLogo(), playlist: []};
        setEditData(data => ({...data, stations: [station]}));
        setOpen(0);
        test(0, url, true, station);
    };

    const startFile = (url, file) => {
        const title = (file && file.title) || decodeURIComponent(fileOf(url)).replace(/\.[a-z0-9]+$/i, '') || __('Audio file', 'radio-player');
        setEditData(data => ({
            ...data,
            title: data.title || title,
            stations: [{title, stream: url, source_type: 'local', thumbnail: placeholderLogo(), playlist: []}],
        }));
        setOpen(0);
    };

    const copyPlayer = id => {
        const source = players.find(p => p.id == id);
        if (!source || !source.config) return;
        const {id: _id, ...config} = source.config;
        const list = (config.stations || []).map(({uid, ...s}) => s);
        setEditData(data => ({
            ...data,
            ...config,
            id: '',
            title: sprintf(__('%s (copy)', 'radio-player'), config.title || source.title || ''),
            stations: isPro ? list : list.slice(0, 1),
        }));
        setStates({});
        reqs.current = {};
        setOpen(null);
    };

    const duplicate = (index) => {
        if (!isPro) {
            showProModal(__('Upgrade to PRO to add multiple stations in the same player.', 'radio-player'));
            return;
        }
        const {uid, ...copy} = stations[index];
        setEditData(data => {
            const list = [...data.stations];
            list.splice(index + 1, 0, {...copy, title: sprintf(__('%s (copy)', 'radio-player'), copy.title || '')});
            return {...data, stations: list};
        });
        setStates({});
        setOpen(index + 1);
    };

    const remove = (index) => {
        Swal.fire({
            title: __('Remove this station?', 'radio-player'),
            text: sprintf(__('“%s” will be removed from this player.', 'radio-player'), stations[index]?.title || ''),
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: __('Remove', 'radio-player'),
            cancelButtonText: __('Cancel', 'radio-player'),
            reverseButtons: true,
            customClass: {container: 'radio-player-swal'},
        }).then(res => {
            if (!res.value) return;
            setEditData(data => ({...data, stations: data.stations.filter((_, i) => i !== index)}));
            setStates({});
            reqs.current = {};
            setOpen(null);
        });
    };

    const createCategory = (index, label) => {
        if (!isPro) {
            showProModal();
            return;
        }
        const opt = {label, value: label};
        setOptions(o => [...o, opt]);
        update(index, {playlist: [...(stations[index].playlist || []), opt]});
    };

    const failedCount = Object.values(states).filter(s => s && !s.testing && s.report && !(s.report.reachable && !(s.report.errors || []).length)).length;
    const localCount = stations.filter(s => s.source_type === 'local').length;

    return (
        <>
            <PanelHead icon="radio" tone="green" step={step} total={total}
                       title={stations.length ? __('Stations', 'radio-player') : __('Add your first station', 'radio-player')}
                       desc={stations.length
                           ? __('Add live streams or audio files this player can play. Drag to change the order; the first one plays first.', 'radio-player')
                           : __('Paste a stream link. Radio Player checks it and fills in the station name, format and song info for you.', 'radio-player')}/>

            {!stations.length && <StartCard onStream={startStream} onFile={startFile} players={isNew ? players : []} onCopy={copyPlayer}/>}

            {!!stations.length && <>

            <StationList
                lockAxis="y"
                lockToContainerEdges
                helperClass="rp-b-station--dragging"
                shouldCancelStart={e => !e.target.closest('.rp-b-drag')}
                updateBeforeSortStart={() => setOpen(null)}
                onSortEnd={({oldIndex, newIndex}) => {
                    if (oldIndex === newIndex) return;
                    setEditData(data => ({...data, stations: arrayMoveImmutable(data.stations, oldIndex, newIndex)}));
                    setStates({});
                    reqs.current = {};
                }}
            >
                {stations.map((station, index) => (
                    <StationCard
                        key={station.uid || `s${index}`}
                        index={index}
                        idx={index}
                        station={station}
                        count={stations.length}
                        open={open === index}
                        state={states[index]}
                        options={options}
                        onToggle={() => setOpen(open === index ? null : index)}
                        onChange={patch => update(index, patch)}
                        onTest={(value, force) => test(index, value, force)}
                        onRemove={() => remove(index)}
                        onDuplicate={() => duplicate(index)}
                        onCreateCategory={label => createCategory(index, label)}
                    />
                ))}
            </StationList>

            <div className="rp-b-addgroup">
                <span className="rp-b-sublabel rp-b-addtitle">{stations.length ? __('Add another station', 'radio-player') : __('Add your first station', 'radio-player')}</span>
                <div className="rp-b-addrow">
                    <button type="button" className="rp-b-addcard is-green" onClick={() => add('stream')}>
                        <span className="rp-b-ico is-green"><Icon name="radio" size={18}/></span>
                        <span><b>{__('Add a live stream', 'radio-player')}</b><small>{__('Paste a stream URL', 'radio-player')}</small></span>
                        {!isPro && stations.length >= 1 && <span className="rp-b-pro">PRO</span>}
                    </button>
                    <button type="button" className="rp-b-addcard is-blue" onClick={() => add('local')}>
                        <span className="rp-b-ico is-blue"><Icon name="music" size={18}/></span>
                        <span><b>{__('Add an audio file', 'radio-player')}</b><small>{__('From Media Library or a link', 'radio-player')}</small></span>
                        {!isPro && stations.length >= 1 && <span className="rp-b-pro">PRO</span>}
                    </button>
                </div>
            </div>

            </>}

            <PanelFoot
                nextDisabled={!stations.length}
                extra={isNew && !!stations.length && (
                    <button type="button" className="rp-b-btn rp-b-btn--line" disabled={!canCreate} onClick={onCreate}>
                        <Icon name="check" size={16} strokeWidth={2.6}/>{__('Create and place it', 'radio-player')}
                    </button>
                )}
                note={!stations.length ? __('Add a station to continue', 'radio-player') : <>
                    <b>{sprintf(_n('%d station', '%d stations', stations.length, 'radio-player'), stations.length)}</b>
                    {isNew && canCreate && !failedCount && <> · {__('ready to create', 'radio-player')}</>}
                    {localCount > 0 && <> · {sprintf(_n('%d audio file', '%d audio files', localCount, 'radio-player'), localCount)}</>}
                    {failedCount > 0 && <span className="is-red"> · <i className="rp-b-dot"/>{sprintf(_n('%d needs attention', '%d need attention', failedCount, 'radio-player'), failedCount)}</span>}
                </>}
                next={__('Look', 'radio-player')}
                onNext={onNext}
            />
        </>
    );
}

