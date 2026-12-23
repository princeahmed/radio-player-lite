/**
 * Players list (3.0): header, filter tabs, list/grid of players, bulk actions.
 */
import AppContext from "../../contexts/AppContext";
import {copyShortcode, setIdParam, showProModal} from "../../includes/functions";
import {normalizeConfig} from "../../player/core/config";
import Icon from "../Dashboard/Icon";
import {Switch} from "./Builder/ui";
import {LayoutThumb} from "./Form/Design";
import {POPULAR_LAYOUTS} from "../../includes/styles";

const {useContext, useState, useEffect, useRef, useMemo} = React;
const {__, _n, sprintf} = wp.i18n;

const LAYOUTS = () => ({
    bar: __('Bar', 'radio-player'),
    card: __('Card', 'radio-player'),
    hero: __('Hero', 'radio-player'),
    button: __('Listen button', 'radio-player'),
    grid: __('Station grid', 'radio-player'),
    ...Object.fromEntries(POPULAR_LAYOUTS().map(l => [l.id, l.title])),
});

const store = {
    get: (k, d) => {
        try {
            return localStorage.getItem(k) || d;
        } catch (e) {
            return d;
        }
    },
    set: (k, v) => {
        try {
            localStorage.setItem(k, v);
        } catch (e) {
        }
    },
};

const toDate = (s) => {
    if (!s || /^0000/.test(s)) return null;
    const d = new Date(String(s).replace(' ', 'T'));
    return isNaN(d) ? null : d;
};

const ago = (d) => {
    if (!d) return '—';
    const diff = (Date.now() - d.getTime()) / 1000;
    if (diff < 60) return __('Just now', 'radio-player');
    if (diff < 3600) return sprintf(_n('%d minute ago', '%d minutes ago', Math.floor(diff / 60), 'radio-player'), Math.floor(diff / 60));
    if (diff < 86400) return sprintf(_n('%d hour ago', '%d hours ago', Math.floor(diff / 3600), 'radio-player'), Math.floor(diff / 3600));
    if (diff < 172800) return __('Yesterday', 'radio-player');
    return d.toLocaleDateString(undefined, {month: 'short', day: 'numeric', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric'});
};

function Avatars({stations}) {
    const list = (stations || []).slice(0, 3);
    return (
        <span className="rp-pl-avatars">
            {list.map((s, i) => <img key={i} src={s.thumbnail || `${radioPlayer.plugin_url}/assets/images/placeholder.png`} alt=""/>)}
        </span>
    );
}

function Menu({player, onClose, actions}) {
    const ref = useRef(null);

    useEffect(() => {
        const away = e => ref.current && !ref.current.contains(e.target) && onClose();
        const esc = e => e.key === 'Escape' && onClose();
        setTimeout(() => document.addEventListener('mousedown', away));
        document.addEventListener('keydown', esc);
        return () => {
            document.removeEventListener('mousedown', away);
            document.removeEventListener('keydown', esc);
        };
    }, []);

    const isPro = !!radioPlayer.isPro;
    const item = (icon, label, fn, extra = null, danger = false) => (
        <button type="button" role="menuitem" className={`rp-pl-menu__item ${danger ? 'is-danger' : ''}`} onClick={() => {
            onClose();
            fn();
        }}><Icon name={icon} size={16}/>{label}{extra}</button>
    );

    return (
        <div className="rp-pl-menu" role="menu" ref={ref}>
            {item('edit', __('Edit player', 'radio-player'), actions.edit)}
            {item('eye', __('Preview on site', 'radio-player'), actions.preview)}
            {item('send', __('Place on site…', 'radio-player'), actions.place)}
            {item('dup', __('Duplicate', 'radio-player'), actions.duplicate, !isPro && <span className="rp-b-pro">PRO</span>)}
            {item('code', __('Embed code', 'radio-player'), actions.embed, !isPro && <span className="rp-b-pro">PRO</span>)}
            <span className="rp-pl-menu__sep"/>
            {item('trash', __('Delete', 'radio-player'), actions.remove, null, true)}
        </div>
    );
}

const SORTS = () => [
    {value: 'edited', icon: 'history', label: __('Last edited', 'radio-player')},
    {value: 'created', icon: 'calendar', label: __('Newest first', 'radio-player')},
    {value: 'name', icon: 'sortAZ', label: __('Name (A–Z)', 'radio-player')},
];

function SortMenu({value, onChange}) {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);
    const options = SORTS();
    const current = options.find(o => o.value === value) || options[0];

    useEffect(() => {
        if (!open) return;
        const away = e => ref.current && !ref.current.contains(e.target) && setOpen(false);
        const esc = e => e.key === 'Escape' && setOpen(false);
        document.addEventListener('mousedown', away);
        document.addEventListener('keydown', esc);
        return () => {
            document.removeEventListener('mousedown', away);
            document.removeEventListener('keydown', esc);
        };
    }, [open]);

    return (
        <div className="rp-pl-sortmenu" ref={ref}>
            <button type="button" className={`rp-b-btn rp-b-btn--line rp-b-btn--sm ${open ? 'is-open' : ''}`} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)}>
                <Icon name={current.icon} size={15}/>{current.label}<Icon name="chevron" size={14} className="rp-pl-sortmenu__chev"/>
            </button>
            {open && (
                <div className="rp-pl-sortmenu__list" role="listbox" aria-label={__('Sort by', 'radio-player')}>
                    <span className="rp-pl-sortmenu__label">{__('Sort by', 'radio-player')}</span>
                    {options.map(o => (
                        <button key={o.value} type="button" role="option" aria-selected={o.value === value} className={o.value === value ? 'is-on' : ''} onClick={() => {
                            onChange(o.value);
                            setOpen(false);
                        }}>
                            <Icon name={o.icon} size={16}/><span>{o.label}</span>{o.value === value && <Icon name="check" size={15} strokeWidth={2.6}/>}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

export default function PlayersList() {
    const isPro = !!radioPlayer.isPro;
    const {players, setEdit, updatePlayer, deletePlayer, setPendingPlace} = useContext(AppContext);

    const [filter, setFilter] = useState('all');
    const [query, setQuery] = useState('');
    const [sort, setSort] = useState(store.get('rp_players_sort', 'edited'));
    const [view, setView] = useState(store.get('rp_players_view', 'list'));
    const [perPage, setPerPage] = useState(parseInt(store.get('rp_players_per_page', '20'), 10) || 20);
    const [page, setPage] = useState(1);
    const [selected, setSelected] = useState([]);
    const [menu, setMenu] = useState(null);

    useEffect(() => store.set('rp_players_sort', sort), [sort]);
    useEffect(() => store.set('rp_players_view', view), [view]);
    useEffect(() => store.set('rp_players_per_page', String(perPage)), [perPage]);
    useEffect(() => setPage(1), [filter, query, sort, perPage]);

    const stickyId = String(radioPlayer.settings?.stickyPlayer || '');

    // http:// streams on an https:// site play only through the Proxy add-on's relay.
    const httpBlocked = window.location.protocol === 'https:' && !(radioPlayer.can_proxy_player_addon && (radioPlayer.proxy ? radioPlayer.proxy.on : radioPlayer.settings?.httpPlayer));

    const rows = useMemo(() => (players || []).map(p => {
        const config = p.config || {};
        const c = normalizeConfig(config);
        const sticky = stickyId && stickyId === String(p.id);
        const locations = p.locations || [];
        return {
            ...p,
            layout: c.layout,
            stations: config.stations || [],
            sticky,
            placed: locations.length > 0 || sticky,
            blocked: httpBlocked && (config.stations || []).some(st => st && st.source_type !== 'local' && /^http:/i.test(st.stream || '')),
            on: p.status !== false && !!p.status,
            edited: toDate(p.updated_at) || toDate(p.created_at),
            created: toDate(p.created_at),
        };
    }), [players, stickyId]);

    const counts = {
        all: rows.length,
        placed: rows.filter(r => r.placed).length,
        unplaced: rows.filter(r => !r.placed).length,
        sticky: rows.filter(r => r.sticky).length,
        off: rows.filter(r => !r.on).length,
    };

    const q = query.trim().toLowerCase();
    const filtered = rows
        .filter(r => filter === 'all' || (filter === 'placed' && r.placed) || (filter === 'unplaced' && !r.placed) || (filter === 'sticky' && r.sticky) || (filter === 'off' && !r.on))
        .filter(r => !q || (r.title || '').toLowerCase().includes(q) || r.stations.some(s => (s.title || '').toLowerCase().includes(q)) || String(r.id) === q)
        .sort((a, b) => {
            if (sort === 'name') return (a.title || '').localeCompare(b.title || '');
            if (sort === 'created') return (b.created || 0) - (a.created || 0) || b.id - a.id;
            return (b.edited || 0) - (a.edited || 0) || b.id - a.id;
        });

    const pages = Math.max(1, Math.ceil(filtered.length / perPage));
    const visible = filtered.slice((page - 1) * perPage, page * perPage);

    /* ---- actions ---- */

    const edit = id => {
        setIdParam(id);
        setEdit(id);
    };

    const place = id => {
        setPendingPlace && setPendingPlace(true);
        edit(id);
    };

    const preview = id => window.open(`${radioPlayer.site_url}?radio_player=${id}&preview=1`);

    const duplicate = ids => {
        if (!isPro) {
            showProModal(__('Upgrade to PRO to duplicate players.', 'radio-player'));
            return;
        }
        ids.forEach(id => {
            const p = players.find(x => x.id === id);
            if (p) updatePlayer({...p.config, id: '', title: sprintf(__('Copy of %s', 'radio-player'), p.title)});
        });
    };

    const setStatus = (ids, on) => ids.forEach(id => {
        const p = players.find(x => x.id === id);
        if (p) updatePlayer({...p.config, title: p.title, id, status: on});
    });

    const remove = ids => {
        const one = ids.length === 1 ? players.find(x => x.id === ids[0]) : null;
        Swal.fire({
            title: one ? sprintf(__('Delete “%s”?', 'radio-player'), one.title) : sprintf(_n('Delete %d player?', 'Delete %d players?', ids.length, 'radio-player'), ids.length),
            text: __('Pages that use it will no longer show a player. This can’t be undone.', 'radio-player'),
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: __('Delete', 'radio-player'),
            cancelButtonText: __('Cancel', 'radio-player'),
            reverseButtons: true,
            customClass: {container: 'radio-player-swal'},
        }).then(r => {
            if (!r.value) return;
            ids.forEach(id => deletePlayer(id));
            setSelected(s => s.filter(id => !ids.includes(id)));
        });
    };

    const embed = id => {
        if (!isPro) {
            showProModal(__('Upgrade to PRO to embed the player on any website or page.', 'radio-player'));
            return;
        }
        const code = `<iframe src="${radioPlayer.site_url}/?radio_player=${id}&embed" width="100%" height="350" frameborder="0"></iframe>`;
        Swal.fire({
            title: __('Embed code', 'radio-player'),
            html: `<p class="embed-code-title">${__('Paste this code into any web page to show the player.', 'radio-player')}</p><textarea class="embed-code" rows="4" readonly>${code}</textarea>`,
            showCloseButton: true,
            confirmButtonText: __('Copy', 'radio-player'),
            customClass: {container: 'radio-player-swal embed-code-swal no-icon'},
            didOpen: () => document.querySelector('.embed-code').select(),
        }).then(r => r.value && navigator.clipboard?.writeText(code));
    };

    const create = (blank = false) => {
        if (!isPro && players.length >= 10) {
            showProModal(__('You can’t add more than 10 players in the free version.', 'radio-player'));
            return;
        }
        setEdit(-1);
    };

    const actionsFor = r => ({
        edit: () => edit(r.id),
        preview: () => preview(r.id),
        place: () => place(r.id),
        duplicate: () => duplicate([r.id]),
        embed: () => embed(r.id),
        remove: () => remove([r.id]),
    });

    /* ---- pieces ---- */

    const placement = r => r.placed ? (
        <span className="rp-pl-place">
            <span className={r.sticky && !(r.locations || []).length ? 'is-violet' : 'is-green'}><Icon name={r.sticky && !(r.locations || []).length ? 'sticky' : 'pin'} size={15}/></span>
            <span className="rp-pl-trunc" title={(r.locations || []).map(l => l.title).join(', ')}>
                {[...(r.locations || []).map(l => l.title), r.sticky ? __('Every page (sticky)', 'radio-player') : ''].filter(Boolean).join(', ')}
            </span>
        </span>
    ) : (
        <span className="rp-pl-place is-amber">
            <Icon name="warn" size={15}/>{__('Not placed', 'radio-player')}
            <button type="button" className="rp-b-link" onClick={() => place(r.id)}>{__('Place it', 'radio-player')}<Icon name="chevron" size={13}/></button>
        </span>
    );

    const shortcode = r => (
        <button type="button" className="rp-pl-code" onClick={() => copyShortcode(r.id)} title={__('Copy shortcode', 'radio-player')}>
            <code>{`[radio_player id="${r.id}"]`}</code><Icon name="copy" size={14}/>
        </button>
    );

    const status = r => (
        <span className={`rp-pl-status ${r.on ? 'is-on' : ''}`}>
            <Switch checked={r.on} label={sprintf(__('%s on', 'radio-player'), r.title)} onChange={() => setStatus([r.id], !r.on)}/>
            {r.on ? __('On', 'radio-player') : __('Off', 'radio-player')}
        </span>
    );

    const more = r => (
        <span className="rp-pl-more">
            <button type="button" className={`rp-b-iconbtn ${menu === r.id ? 'is-active' : ''}`} aria-label={sprintf(__('More actions for %s', 'radio-player'), r.title)} aria-haspopup="menu" aria-expanded={menu === r.id} onClick={() => setMenu(menu === r.id ? null : r.id)}>
                <Icon name="more" size={16}/>
            </button>
            {menu === r.id && <Menu player={r} onClose={() => setMenu(null)} actions={actionsFor(r)}/>}
        </span>
    );

    const check = (on, fn, label) => (
        <button type="button" role="checkbox" aria-checked={on} aria-label={label} className={`rp-pl-check ${on ? 'is-on' : ''}`} onClick={fn}>
            {on && <Icon name="check" size={12} strokeWidth={3.4}/>}
        </button>
    );

    const allOnPage = visible.length > 0 && visible.every(r => selected.includes(r.id));
    const tabs = [
        ['all', 'player', __('All', 'radio-player'), __('All players', 'radio-player')],
        ['placed', 'pin', __('Placed', 'radio-player'), __('Players on a page or on every page', 'radio-player')],
        ['unplaced', 'warn', __('Not placed', 'radio-player'), __('Players not on your site yet', 'radio-player')],
        ['sticky', 'sticky', __('Every page', 'radio-player'), __('The sticky player shown on every page', 'radio-player')],
        ['off', 'power', __('Off', 'radio-player'), __('Players turned off', 'radio-player')],
    ];

    const toolbar = (
        <div className="rp-pl-toolbar">
                            <div className="rp-pl-tabs" role="tablist">
                                {tabs.map(([key, icon, label, tip]) => (
                                    <button key={key} type="button" role="tab" title={tip} aria-selected={filter === key} className={`is-${key} ${filter === key ? 'is-on' : ''}`} onClick={() => setFilter(key)}>
                                        <i><Icon name={icon} size={15}/></i>{label}<span>{counts[key]}</span>
                                    </button>
                                ))}
                            </div>
                            <div className="rp-b-grow"/>
                            <label className="rp-b-search rp-pl-search">
                                <Icon name="search" size={16}/>
                                <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder={__('Search players', 'radio-player')} aria-label={__('Search players or stations', 'radio-player')}/>
                            </label>
                            <SortMenu value={sort} onChange={setSort}/>
                            <div className="rp-b-seg" role="radiogroup" aria-label={__('View', 'radio-player')}>
                                <button type="button" role="radio" aria-checked={view === 'list'} className={view === 'list' ? 'is-on' : ''} onClick={() => setView('list')} title={__('List view', 'radio-player')} aria-label={__('List view', 'radio-player')}><Icon name="list" size={15}/></button>
                                <button type="button" role="radio" aria-checked={view === 'grid'} className={view === 'grid' ? 'is-on' : ''} onClick={() => setView('grid')} title={__('Grid view', 'radio-player')} aria-label={__('Grid view', 'radio-player')}><Icon name="grid" size={15}/></button>
                            </div>
                        </div>
    );

    return (
        <div className="rp-pl">
            <header className="rp-pl-top">
                <span className="rp-b-ico is-green is-lg"><Icon name="player" size={24}/></span>
                <div className="rp-b-grow">
                    <h1>{__('Players', 'radio-player')}</h1>
                    <p>{__('Each player is a set of stations with its own look. Put it on a page, or on every page.', 'radio-player')}</p>
                </div>
                <button type="button" className="rp-b-btn rp-b-btn--primary" onClick={() => create(false)}><Icon name="plus" size={17} strokeWidth={2.4}/>{__('New player', 'radio-player')}</button>
            </header>

            <main className="rp-pl-main">
                {!rows.length ? (
                    <div className="rp-pl-empty">
                        <span className="rp-b-ico is-green is-lg"><Icon name="radio" size={24}/></span>
                        <h2>{__('No players yet', 'radio-player')}</h2>
                        <p>{__('Create your first player: paste a stream URL, pick a look and put it on your site.', 'radio-player')}</p>
                        <div className="rp-pl-empty__actions">
                            <button type="button" className="rp-b-btn rp-b-btn--primary" onClick={() => create(false)}><Icon name="plus" size={17} strokeWidth={2.4}/>{__('New player', 'radio-player')}</button>
                        </div>
                    </div>
                ) : (
                    <>
                        {view === 'list' ? (
                            <div className="rp-pl-card">
                                {toolbar}
                                {selected.length > 0 && (
                                    <div className="rp-pl-bulk">
                                        <b>{sprintf(_n('%d selected', '%d selected', selected.length, 'radio-player'), selected.length)}</b>
                                        <div className="rp-b-grow"/>
                                        <button type="button" className="rp-b-btn rp-b-btn--line rp-b-btn--xs" onClick={() => duplicate(selected)}><Icon name="dup" size={13}/>{__('Duplicate', 'radio-player')}</button>
                                        <button type="button" className="rp-b-btn rp-b-btn--line rp-b-btn--xs" onClick={() => setStatus(selected, true)}><Icon name="power" size={13}/>{__('Turn on', 'radio-player')}</button>
                                        <button type="button" className="rp-b-btn rp-b-btn--line rp-b-btn--xs" onClick={() => setStatus(selected, false)}><Icon name="toggle" size={13}/>{__('Turn off', 'radio-player')}</button>
                                        <button type="button" className="rp-b-btn rp-b-btn--line rp-b-btn--xs is-danger" onClick={() => remove(selected)}><Icon name="trash" size={13}/>{__('Delete', 'radio-player')}</button>
                                        <button type="button" className="rp-b-btn rp-b-btn--xs rp-pl-clear" onClick={() => setSelected([])}><Icon name="close" size={13}/>{__('Clear', 'radio-player')}</button>
                                    </div>
                                )}
                                <div className="rp-pl-row is-head" role="row">
                                    {check(allOnPage, () => setSelected(allOnPage ? selected.filter(id => !visible.some(r => r.id === id)) : [...new Set([...selected, ...visible.map(r => r.id)])]), __('Select all', 'radio-player'))}
                                    <span className="c-player">{__('Player', 'radio-player')}</span>
                                    <span className="c-place">{__('On your site', 'radio-player')}</span>
                                    <span className="c-code">{__('Shortcode', 'radio-player')}</span>
                                    <span className="c-status">{__('Status', 'radio-player')}</span>
                                    <span className="c-edited">{__('Edited', 'radio-player')}</span>
                                    <span className="c-actions"/>
                                </div>

                                {visible.map(r => (
                                    <div key={r.id} className={`rp-pl-row ${selected.includes(r.id) ? 'is-selected' : ''} ${r.on ? '' : 'is-off'}`} role="row">
                                        {check(selected.includes(r.id), () => setSelected(s => s.includes(r.id) ? s.filter(x => x !== r.id) : [...s, r.id]), sprintf(__('Select %s', 'radio-player'), r.title))}
                                        <span className="rp-pl-player">
                                            <button type="button" className={`rp-pl-thumb is-${r.layout}`} onClick={() => edit(r.id)} aria-label={sprintf(__('Edit %s', 'radio-player'), r.title)}><LayoutThumb id={r.layout}/></button>
                                            <span className="rp-pl-player__text">
                                                <button type="button" className="rp-pl-name" onClick={() => edit(r.id)}>{r.title || __('(no name)', 'radio-player')}</button>
                                                <span className="rp-pl-meta">
                                                    <span className="rp-b-chip is-sm">{LAYOUTS()[r.layout] || r.layout}</span>
                                                    <Avatars stations={r.stations}/>
                                                    <span className="rp-pl-nowrap">{sprintf(_n('%d station', '%d stations', r.stations.length, 'radio-player'), r.stations.length)}</span>
                                                    {r.blocked && <button type="button" className="rp-pl-blocked" onClick={() => edit(r.id)} title={__('Browsers block http:// streams on https:// sites. Open the player to fix it.', 'radio-player')}><Icon name="warn" size={13}/>{__('http:// stream blocked · Fix', 'radio-player')}</button>}
                                                </span>
                                            </span>
                                        </span>
                                        {placement(r)}
                                        {shortcode(r)}
                                        {status(r)}
                                        <span className="rp-pl-edited" title={r.edited ? r.edited.toLocaleString() : ''}>{ago(r.edited)}</span>
                                        <span className="rp-pl-actions">
                                            <button type="button" className="rp-b-btn rp-b-btn--line rp-b-btn--sm" onClick={() => edit(r.id)}><Icon name="edit" size={14}/>{__('Edit', 'radio-player')}</button>
                                            {more(r)}
                                        </span>
                                    </div>
                                ))}

                                {!visible.length && <div className="rp-pl-none">{__('No players match.', 'radio-player')}</div>}

                                <div className="rp-pl-foot">
                                    <span>{filtered.length ? sprintf(__('Showing %1$d–%2$d of %3$d players', 'radio-player'), (page - 1) * perPage + 1, Math.min(page * perPage, filtered.length), filtered.length) : ''}</span>
                                    <div className="rp-b-grow"/>
                                    {pages > 1 && (
                                        <span className="rp-pl-pager">
                                            <button type="button" className="rp-b-iconbtn" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label={__('Previous page', 'radio-player')}><Icon name="back" size={15}/></button>
                                            <span>{sprintf(__('%1$d / %2$d', 'radio-player'), page, pages)}</span>
                                            <button type="button" className="rp-b-iconbtn" disabled={page >= pages} onClick={() => setPage(page + 1)} aria-label={__('Next page', 'radio-player')}><Icon name="arrow" size={15}/></button>
                                        </span>
                                    )}
                                    <label className="rp-pl-sort">
                                        {__('Rows per page', 'radio-player')}
                                        <select value={perPage} onChange={e => setPerPage(parseInt(e.target.value, 10))}>
                                            {[10, 20, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}
                                        </select>
                                    </label>
                                </div>
                            </div>
                        ) : (
                            <>
                            <div className="rp-pl-card is-bar">{toolbar}</div>
                            <div className="rp-pl-grid">
                                {visible.map(r => (
                                    <article key={r.id} className={`rp-pl-tile ${r.on ? '' : 'is-off'}`}>
                                        <button type="button" className={`rp-pl-tile__art is-${r.layout}`} onClick={() => edit(r.id)} aria-label={sprintf(__('Edit %s', 'radio-player'), r.title)}>
                                            <LayoutThumb id={r.layout}/>
                                            <span className="rp-b-chip">{LAYOUTS()[r.layout] || r.layout}</span>
                                            {r.sticky && <span className="rp-b-chip is-violet"><Icon name="sticky" size={12}/>{__('Every page', 'radio-player')}</span>}
                                        </button>
                                        <div className="rp-pl-tile__body">
                                            <div className="rp-pl-tile__head">
                                                <span className="rp-b-grow">
                                                    <button type="button" className="rp-pl-name" onClick={() => edit(r.id)}>{r.title || __('(no name)', 'radio-player')}</button>
                                                    <span className="rp-pl-meta"><Avatars stations={r.stations}/>{sprintf(_n('%d station', '%d stations', r.stations.length, 'radio-player'), r.stations.length)} · {ago(r.edited)}</span>
                                                </span>
                                                {more(r)}
                                            </div>
                                            <div className="rp-pl-tile__place">{placement(r)}</div>
                                            <div className="rp-pl-tile__row">{shortcode(r)}<button type="button" className="rp-b-btn rp-b-btn--line rp-b-btn--sm" onClick={() => edit(r.id)}><Icon name="edit" size={14}/>{__('Edit', 'radio-player')}</button></div>
                                            <div className="rp-pl-tile__foot">{status(r)}<button type="button" className="rp-b-link is-muted" onClick={() => preview(r.id)}><Icon name="eye" size={14}/>{__('Preview', 'radio-player')}</button></div>
                                        </div>
                                    </article>
                                ))}
                                <button type="button" className="rp-pl-tile rp-pl-tile--new" onClick={() => create(false)}>
                                    <span className="rp-b-ico is-green is-lg"><Icon name="plus" size={22} strokeWidth={2.4}/></span>
                                    <b>{__('New player', 'radio-player')}</b>
                                    <small>{__('Add a station, pick a look and place it', 'radio-player')}</small>
                                </button>
                            </div>
                            </>
                        )}
                    </>
                )}
            </main>
        </div>
    );
}
