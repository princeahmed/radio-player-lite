import Icon from "./Icon";
import {data} from "./helpers";

const {useState, useEffect, useRef, useMemo} = React;
const {__} = wp.i18n;

function searchIndex() {
    const d = data();
    const u = d.urls || {};
    const s = u.settings || '';

    const pages = [
        {label: __('Dashboard', 'radio-player'), group: __('Pages', 'radio-player'), url: window.location.href.split('#')[0], icon: 'bolt'},
        {label: __('Players', 'radio-player'), group: __('Pages', 'radio-player'), url: u.players, icon: 'radio'},
        {label: __('Create a player', 'radio-player'), group: __('Pages', 'radio-player'), url: u.addPlayer, icon: 'plus'},
        {label: __('Setup wizard', 'radio-player'), group: __('Pages', 'radio-player'), url: u.setup, icon: 'wand'},
        {label: __('Statistics', 'radio-player'), group: __('Pages', 'radio-player'), url: u.statistics, icon: 'chart', pro: true},
        {label: __('Song history', 'radio-player'), group: __('Pages', 'radio-player'), url: u.history, icon: 'history', pro: true},
        {label: __('Settings', 'radio-player'), group: __('Pages', 'radio-player'), url: s, icon: 'gear'},
    ];

    const tabs = [
        ['general', __('Playback settings', 'radio-player')],
        ['metadata', __('Song info settings', 'radio-player')],
        ['history', __('Song history settings', 'radio-player')],
        ['sticky', __('Sticky player settings', 'radio-player')],
        ['popup', __('Popup player settings', 'radio-player')],
        ['playlist', __('Station list settings', 'radio-player')],
        ['statistics', __('Statistics settings', 'radio-player')],
        ['css', __('Custom CSS', 'radio-player')],
        ['tools', __('Import / Export', 'radio-player')],
        ['diagnostics', __('Diagnostics', 'radio-player')],
    ].map(([tab, label]) => ({label, group: __('Settings', 'radio-player'), url: `${s}&tab=${tab}`, icon: 'sliders'}));

    const players = (d.players || []).map(p => ({
        label: p.title, group: __('Players', 'radio-player'), url: `${u.players}&id=${p.id}`, icon: 'radio',
    }));

    const stations = (d.stations || []).map(st => ({
        label: st.title, group: __('Stations', 'radio-player'), url: `${u.players}&id=${st.player}`, icon: 'broadcast',
    }));

    return [...pages, ...players, ...stations, ...tabs].filter(i => i.label && i.url && (!i.pro || d.isPro));
}

function Search() {
    const [query, setQuery] = useState('');
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);
    const inputRef = useRef(null);
    const wrapRef = useRef(null);
    const index = useMemo(searchIndex, []);

    const results = useMemo(() => {
        const q = query.trim().toLowerCase();
        const list = q ? index.filter(i => i.label.toLowerCase().includes(q)) : index.slice(0, 6);
        return list.slice(0, 8);
    }, [query, index]);

    useEffect(() => {
        const onKey = (e) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                // Use our search instead of the WordPress command palette on this page.
                e.preventDefault();
                e.stopImmediatePropagation();
                inputRef.current?.focus();
                setOpen(true);
            }
        };
        const onClick = (e) => {
            if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
        };
        window.addEventListener('keydown', onKey, true);
        document.addEventListener('mousedown', onClick);
        return () => {
            window.removeEventListener('keydown', onKey, true);
            document.removeEventListener('mousedown', onClick);
        };
    }, []);

    useEffect(() => setActive(0), [query]);

    const onKeyDown = (e) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActive(a => Math.min(a + 1, results.length - 1));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive(a => Math.max(a - 1, 0));
        } else if (e.key === 'Enter' && results[active]) {
            window.location.href = results[active].url;
        } else if (e.key === 'Escape') {
            setOpen(false);
            inputRef.current?.blur();
        }
    };

    const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

    return (
        <div className="rp-dash-search" ref={wrapRef}>
            <Icon name="search" size={18}/>
            <input
                ref={inputRef}
                type="search"
                value={query}
                placeholder={__('Search players, stations, settings', 'radio-player')}
                aria-label={__('Search players, stations and settings', 'radio-player')}
                role="combobox"
                aria-expanded={open}
                aria-controls="rp-dash-search-results"
                onFocus={() => setOpen(true)}
                onChange={e => {
                    setQuery(e.target.value);
                    setOpen(true);
                }}
                onKeyDown={onKeyDown}
            />
            <kbd>{isMac ? '⌘K' : 'Ctrl K'}</kbd>

            {open && (
                <ul className="rp-dash-search__results" id="rp-dash-search-results" role="listbox">
                    {results.length ? results.map((item, i) => (
                        <li key={item.group + item.label + i} role="option" aria-selected={i === active}>
                            <a href={item.url} className={i === active ? 'is-active' : ''} onMouseEnter={() => setActive(i)}>
                                <Icon name={item.icon}/>
                                <span className="rp-dash-search__label">{item.label}</span>
                            </a>
                        </li>
                    )) : (
                        <li className="rp-dash-search__empty">{__('No matches. Try a player, station or setting name.', 'radio-player')}</li>
                    )}
                </ul>
            )}
        </div>
    );
}

export default function TopBar() {
    const d = data();

    return (
        <header className="rp-dash-topbar">
            <div className="rp-dash-brand">
                <img src={`${radioPlayer.plugin_url}/assets/images/radio-player-logo.png`} width="40" height="40" alt=""/>
                <div>
                    <div className="rp-dash-brand__line">
                        <span className="rp-dash-brand__name">{__('Radio Player', 'radio-player')}</span>
                        <span className={`rp-dash-brand__badge ${d.isPro ? 'is-pro' : ''}`}>
                            {d.isPro ? 'PRO' : __('Free', 'radio-player')}<i aria-hidden="true">·</i>{d.version}
                        </span>
                    </div>
                    <div className="rp-dash-brand__tagline">{__('Live radio streaming for WordPress', 'radio-player')}</div>
                </div>
            </div>

            <div className="rp-dash-topbar__spacer"/>

            <Search/>
            <a className="rp-dash-btn rp-dash-btn--line rp-dash-topbar__docs" href={d.urls?.docs} target="_blank" rel="noreferrer">
                <Icon name="bookOpen"/>{__('Documentation', 'radio-player')}
            </a>

            {!d.isPro && (
                <a className="rp-dash-btn rp-dash-btn--pro" href={d.urls?.upgrade}>
                    <Icon name="star"/>{__('Upgrade', 'radio-player')}
                </a>
            )}
        </header>
    );
}
