/**
 * Settings > Integrations: every way to show the Radio Player components,
 * with "Add to a page" for each builder.
 */
import Icon from "../../Dashboard/Icon";
import {Button, proGuard} from "./ui";

const {__, sprintf} = wp.i18n;
const {useEffect, useRef, useState} = React;

const GUIDE = 'https://softlabbd.com/docs/how-to-display-radio-player/';
const DEV_GUIDE = 'https://softlabbd.com/docs/radio-player-for-developers-rest-api-and-javascript-api/';

const COMPONENTS = () => [
    {key: 'player', icon: 'play', title: __('Radio Player', 'radio-player'), desc: __('The full player, with its stations, look and features.', 'radio-player'), settings: __('Player', 'radio-player'), options: __('No options', 'radio-player')},
    {key: 'now_playing', icon: 'music', title: __('Now Playing', 'radio-player'), desc: __('The song that is playing, as a card or one line.', 'radio-player'), settings: __('Player · Station · Style', 'radio-player'), options: __('Options: station · layout: card, inline', 'radio-player')},
    {key: 'history', icon: 'history', pro: true, title: __('Song History', 'radio-player'), desc: __('Recently played songs, with search and a date filter.', 'radio-player'), settings: __('Player · Station · Songs to show · Style · Search', 'radio-player'), options: __('Options: station · limit: 3 to 100 · layout: list, grid, compact · search: 1', 'radio-player')},
    {key: 'schedule', icon: 'calendar', pro: true, title: __('Program Schedule', 'radio-player'), desc: __('Your shows by day, as a week view or a list.', 'radio-player'), settings: __('Player · Station · View · Title', 'radio-player'), options: __('Options: station · view: week, list · title', 'radio-player')},
];

/* How each option names things, and where its components are found. */
const META = () => ({
    shortcode: {steps: [[__('Pick a player', 'radio-player'), __('Choose the player below. The shortcodes update to match.', 'radio-player')], [__('Copy a shortcode', 'radio-player'), __('Click Copy next to the component you want.', 'radio-player')], [__('Paste it into your page', 'radio-player'), __('In the block editor, use a Shortcode block. Then update the page.', 'radio-player')]], icon: 'code', kind: __('Shortcode', 'radio-player'), intro: __('Paste a shortcode into any page, post or text area.', 'radio-player'), find: __('Pick a player, copy a shortcode and paste it where the component should appear.', 'radio-player')},
    block: {steps: [[__('Edit a page', 'radio-player'), __('Open the page or post in the block editor.', 'radio-player')], [__('Add a block', 'radio-player'), __('Click the + button where the player should go.', 'radio-player')], [__('Search for Radio Player', 'radio-player'), __('Pick Radio Player, Now Playing, Song History or Program Schedule.', 'radio-player')], [__('Choose the player', 'radio-player'), __('Select your player in the block settings, then update the page.', 'radio-player')]], picker: __('Add block', 'radio-player'), icon: 'grid', kind: __('Block', 'radio-player'), intro: __('Four Radio Player blocks for the WordPress editor.', 'radio-player'), find: __('Click + to add a block, then search for Radio Player.', 'radio-player')},
    elementor: {steps: [[__('Open the page in Elementor', 'radio-player'), __('Edit a page and choose Edit with Elementor.', 'radio-player')], [__('Search the widget panel', 'radio-player'), __('Type Radio Player in the search box.', 'radio-player')], [__('Drag a widget onto the page', 'radio-player'), __('Drop it where the player should go.', 'radio-player')], [__('Choose the player', 'radio-player'), __('Select your player in the widget settings, then update.', 'radio-player')]], picker: __('Widgets', 'radio-player'), mark: 'E', color: '#92003b', kind: __('Widget', 'radio-player'), intro: __('Four Radio Player widgets for Elementor.', 'radio-player'), find: __('Search the widget panel for Radio Player and drag a widget onto the page.', 'radio-player')},
    divi: {steps: [[__('Open the page in Divi', 'radio-player'), __('Edit a page and choose Edit With Divi.', 'radio-player')], [__('Add a module', 'radio-player'), __('Click the + button where the player should go.', 'radio-player')], [__('Search for Radio Player', 'radio-player'), __('Pick Radio Player, Now Playing, Song History or Program Schedule.', 'radio-player')], [__('Choose the player', 'radio-player'), __('Select your player in the module settings, then save.', 'radio-player')]], picker: __('Insert module', 'radio-player'), mark: 'D', color: '#7c3aed', kind: __('Module', 'radio-player'), intro: __('Four Radio Player modules for Divi.', 'radio-player'), find: __('Click + to add a module, then search for Radio Player.', 'radio-player')},
    beaver: {steps: [[__('Open the page in Beaver Builder', 'radio-player'), __('Edit a page and launch Beaver Builder.', 'radio-player')], [__('Open the Modules tab', 'radio-player'), __('Click + and look in the Radio Player group.', 'radio-player')], [__('Drag a module onto the page', 'radio-player'), __('Drop it where the player should go.', 'radio-player')], [__('Choose the player', 'radio-player'), __('Select your player in the module settings, then save.', 'radio-player')]], picker: __('Modules', 'radio-player'), mark: 'BB', color: '#2563eb', kind: __('Module', 'radio-player'), intro: __('Four Radio Player modules for Beaver Builder.', 'radio-player'), find: __('Open the Modules tab and look in the Radio Player group.', 'radio-player')},
    wpbakery: {steps: [[__('Edit the page with WPBakery', 'radio-player'), __('Open the page and switch to the WPBakery editor.', 'radio-player')], [__('Add an element', 'radio-player'), __('Click + and open the Radio Player category.', 'radio-player')], [__('Pick a component', 'radio-player'), __('Radio Player, Now Playing, Song History or Program Schedule.', 'radio-player')], [__('Choose the player', 'radio-player'), __('Select your player in the element settings, then save.', 'radio-player')]], picker: __('Add element', 'radio-player'), mark: 'W', color: '#0473aa', kind: __('Element', 'radio-player'), intro: __('Four Radio Player elements for WPBakery.', 'radio-player'), find: __('Add an element and open the Radio Player category.', 'radio-player')},
    bricks: {steps: [[__('Edit the page with Bricks', 'radio-player'), __('Open the page and choose Edit with Bricks.', 'radio-player')], [__('Add an element', 'radio-player'), __('Click + and open the Radio Player category.', 'radio-player')], [__('Pick a component', 'radio-player'), __('Radio Player, Now Playing, Song History or Program Schedule.', 'radio-player')], [__('Choose the player', 'radio-player'), __('Select your player in the element settings, then save.', 'radio-player')]], picker: __('Add element', 'radio-player'), mark: 'Br', color: '#c2410c', kind: __('Element', 'radio-player'), intro: __('Four Radio Player elements for Bricks.', 'radio-player'), find: __('Add an element from the Radio Player category.', 'radio-player')},
    widgets: {steps: [[__('Open the widgets screen', 'radio-player'), __('Go to Appearance > Widgets.', 'radio-player')], [__('Add a widget', 'radio-player'), __('Pick a widget area and search for Radio Player.', 'radio-player')], [__('Choose the player', 'radio-player'), __('Select your player in the widget settings, then save.', 'radio-player')]], picker: __('Add widget', 'radio-player'), icon: 'layers', kind: __('Widget', 'radio-player'), intro: __('Four classic widgets, for widget areas and SiteOrigin Page Builder.', 'radio-player'), find: __('Go to Appearance > Widgets and add a Radio Player widget to a widget area.', 'radio-player')},
});

const STATUS = () => ({
    always: [__('Works everywhere', 'radio-player'), true],
    active: [__('Active on this site', 'radio-player'), true],
    inactive: [__('Not active', 'radio-player'), false],
    missing: [__('Not installed', 'radio-player'), false],
});

const shortcodeFor = (key, player) => {
    const id = player || 1;
    if (key === 'now_playing') return `[radio_player_now_playing player="${id}" layout="card"]`;
    if (key === 'history') return `[radio_player_history player="${id}" limit="10" layout="list"]`;
    if (key === 'schedule') return `[radio_player_schedule player="${id}" view="week"]`;
    return `[radio_player id="${id}"]`;
};

// The name each builder lists the component under.
const ELEMENTOR_NAMES = {now_playing: 'Radio Now Playing', history: 'Radio Track History'};
const moduleName = (c, builder) => {
    if (c.key === 'player' || builder === 'beaver') return c.title;
    if (builder === 'elementor' && ELEMENTOR_NAMES[c.key]) return ELEMENTOR_NAMES[c.key];
    return `Radio Player: ${c.title}`;
};

function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    return Promise.resolve();
}

function Mark({meta, size = 34}) {
    if (meta.mark) return <span className="rp-int-mark" aria-hidden="true" style={{width: size, height: size, background: meta.color, fontSize: size > 40 ? 17 : 13}}>{meta.mark}</span>;
    return <span className="rp-int-mark is-icon" aria-hidden="true" style={{width: size, height: size}}><Icon name={meta.icon} size={size > 40 ? 20 : 16}/></span>;
}

const RouteIcon = () => (
    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.5 19H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h6.5"/>
    </svg>
);

/* A small drawing of where the components are found. */
function Shot({builder, meta, components, player}) {
    if (!meta.picker) {
        return (
            <div className="rp-int-shot is-light" role="img" aria-label={__('A page editor with a Radio Player shortcode pasted into it', 'radio-player')}>
                <div className="rp-int-shot__bar"><i/><i/><i/><span>{__('Edit page', 'radio-player')}</span></div>
                <div className="rp-int-shot__body">
                    <b>{__('Listen live', 'radio-player')}</b>
                    <u style={{width: '88%'}}/><u style={{width: '64%'}}/>
                    <div className="rp-int-shot__code"><small><Icon name="code" size={12}/>{__('Shortcode', 'radio-player')}</small><code>{shortcodeFor('player', player)}</code></div>
                    <u style={{width: '72%'}}/>
                </div>
            </div>
        );
    }

    const accent = meta.color || '#3858e9';

    return (
        <div className="rp-int-shot" role="img" aria-label={sprintf(__('%s with Radio Player typed in the search box and the four components listed', 'radio-player'), builder.name)}>
            <div className="rp-int-shot__bar"><i/><i/><i/><span>{builder.name}</span></div>
            <div className="rp-int-shot__body">
                <u style={{width: '46%'}}/>
                <div className="rp-int-shot__picker">
                    <b>{meta.picker}</b>
                    <div className="rp-int-shot__search" style={{borderColor: accent}}><Icon name="search" size={13}/>Radio Player</div>
                    <div className="rp-int-shot__tiles">
                        {components.map(c => <span key={c.key}><em style={{color: accent}}><Icon name={c.icon} size={17}/></em>{c.title}</span>)}
                    </div>
                </div>
            </div>
        </div>
    );
}

function CopyButton({text, label}) {
    const [done, setDone] = useState(false);
    return (
        <Button icon={done ? 'check' : 'copy'} onClick={() => copyText(text).then(() => {
            setDone(true);
            setTimeout(() => setDone(false), 1600);
        })}>{done ? __('Copied', 'radio-player') : (label || __('Copy', 'radio-player'))}</Button>
    );
}

/* Searchable player picker. */
function PlayerPick({players, value, onChange, id}) {
    const [open, setOpen] = useState(false);
    const [q, setQ] = useState('');
    const ref = useRef(null);
    const current = players.find(p => p.id === value);
    const list = players.filter(p => !q.trim() || p.title.toLowerCase().includes(q.trim().toLowerCase()));

    useEffect(() => {
        if (!open) return;
        const away = e => ref.current && !ref.current.contains(e.target) && setOpen(false);
        document.addEventListener('mousedown', away);
        return () => document.removeEventListener('mousedown', away);
    }, [open]);

    const close = () => {
        setOpen(false);
        setQ('');
    };

    return (
        <span className={`rp-int-player ${open ? 'is-open' : ''}`} ref={ref} onKeyDown={e => e.key === 'Escape' && open && (e.stopPropagation(), close())}>
            <button type="button" id={id} className="rp-int-player__btn" aria-haspopup="listbox" aria-expanded={open} aria-label={sprintf(__('Player: %s', 'radio-player'), current ? current.title : __('none', 'radio-player'))} disabled={!players.length} onClick={() => setOpen(!open)}>
                <span className="rp-int-player__ico"><Icon name="player" size={15}/></span>
                <span className="rp-int-player__name">{current ? current.title : __('No players yet', 'radio-player')}</span>
                <Icon name="down" size={15}/>
            </button>
            {open && (
                <div className="rp-int-player__pop">
                    <label className="rp-int-search">
                        <Icon name="search" size={15}/>
                        <input type="search" autoFocus value={q} placeholder={__('Search players', 'radio-player')} aria-label={__('Search players', 'radio-player')} onChange={e => setQ(e.target.value)}
                               onKeyDown={e => e.key === 'Enter' && list.length && (onChange(list[0].id), close())}/>
                    </label>
                    <div role="listbox" aria-label={__('Players', 'radio-player')} className="rp-int-player__list">
                        {list.map(p => (
                            <button type="button" role="option" aria-selected={p.id === value} key={p.id} className={`rp-int-player__opt ${p.id === value ? 'is-on' : ''}`} onClick={() => {
                                onChange(p.id);
                                close();
                            }}>
                                <span className="rp-int-player__ico"><Icon name="player" size={14}/></span>
                                <span className="rp-int-player__name">{p.title}</span>
                                {p.id === value && <Icon name="check" size={15}/>}
                            </button>
                        ))}
                        {!list.length && <p className="rp-int-pages__empty">{__('No player matches that search.', 'radio-player')}</p>}
                    </div>
                </div>
            )}
        </span>
    );
}

/* Add a component to a new or an existing page. */
function PlaceModal({builder, meta, component, players, player, onClose}) {
    const [pid, setPid] = useState(player);
    const [mode, setMode] = useState('new');
    const [title, setTitle] = useState(component.title);
    const [q, setQ] = useState('');
    const [pages, setPages] = useState(null);
    const [page, setPage] = useState(0);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [done, setDone] = useState(null);

    useEffect(() => {
        const onKey = e => e.key === 'Escape' && onClose();
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, []);

    useEffect(() => {
        if (mode !== 'existing') return;
        let off = false;
        const t = setTimeout(() => {
            wp.apiFetch({path: `/wp/v2/pages?per_page=8&orderby=modified&status=publish,draft,private&_fields=id,title,status&search=${encodeURIComponent(q)}`})
                .then(list => !off && setPages(list))
                .catch(() => !off && setPages([]));
        }, q ? 250 : 0);
        return () => {
            off = true;
            clearTimeout(t);
        };
    }, [mode, q]);

    const native = !['shortcode', 'widgets'].includes(builder.key);
    const openLabel = native ? sprintf(__('Open in %s', 'radio-player'), builder.name) : __('Open the page', 'radio-player');
    const ready = pid && (mode === 'new' ? title.trim() : page);

    const submit = () => {
        setBusy(true);
        setError('');
        wp.apiFetch({path: '/radio-player/v1/integrations/place', method: 'POST', data: {builder: builder.key, component: component.key, player: pid, mode, title, page}})
            .then(setDone)
            .catch(e => setError(e.message || __('Something went wrong.', 'radio-player')))
            .finally(() => setBusy(false));
    };

    return (
        <div className="rp-int-overlay" onMouseDown={e => e.target === e.currentTarget && onClose()}>
            <div className="rp-int-modal" role="dialog" aria-modal="true" aria-label={sprintf(__('Add %s to a page', 'radio-player'), component.title)}>
                <header className="rp-int-modal__head">
                    <span className="rp-int-ico"><Icon name={component.icon} size={18}/></span>
                    <div>
                        <h2>{sprintf(__('Add %s to a page', 'radio-player'), component.title)}</h2>
                        <p>{sprintf(__('With %s', 'radio-player'), builder.name)}</p>
                    </div>
                    <button type="button" className="rp-set-iconbtn" aria-label={__('Close', 'radio-player')} onClick={onClose}><Icon name="close" size={16}/></button>
                </header>

                {done ? (
                    <div className="rp-int-modal__body">
                        <div className="rp-int-done">
                            <span className="rp-int-done__ico"><Icon name="check" size={22}/></span>
                            <h3>{mode === 'new' ? sprintf(__('Draft page “%s” created', 'radio-player'), done.title) : sprintf(__('Added to “%s”', 'radio-player'), done.title)}</h3>
                            <p>{done.native
                                ? sprintf(__('%s is at the top of the page. Open the page to move or style it.', 'radio-player'), component.title)
                                : sprintf(__('%1$s was added as a shortcode. %2$s turns it into a text module when you open the page.', 'radio-player'), component.title, builder.name)}</p>
                        </div>
                    </div>
                ) : (
                    <div className="rp-int-modal__body">
                        <div className="rp-int-field">
                            <label htmlFor="rp-int-player">{__('Player', 'radio-player')}</label>
                            <PlayerPick id="rp-int-player" players={players} value={pid} onChange={setPid}/>
                        </div>

                        <div className="rp-int-field">
                            <span className="rp-int-label">{__('Where should it go?', 'radio-player')}</span>
                            <div className="rp-int-choices" role="radiogroup">
                                {[['new', 'page', __('New page', 'radio-player'), __('Create a draft page', 'radio-player')], ['existing', 'doc', __('Existing page', 'radio-player'), __('Add it to a page you pick', 'radio-player')]].map(([k, icon, t, d]) => (
                                    <button key={k} type="button" role="radio" aria-checked={mode === k} className={`rp-int-choice ${mode === k ? 'is-on' : ''}`} onClick={() => setMode(k)}>
                                        <span className="rp-int-ico"><Icon name={icon} size={17}/></span>
                                        <span className="rp-int-choice__text"><b>{t}</b><small>{d}</small></span>
                                        <span className="rp-int-radio"/>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {mode === 'new' ? (
                            <div className="rp-int-field">
                                <label htmlFor="rp-int-title">{__('Page title', 'radio-player')}</label>
                                <input id="rp-int-title" type="text" className="rp-int-input" value={title} onChange={e => setTitle(e.target.value)}/>
                                <small>{__('The page is saved as a draft, so you can check it before visitors see it.', 'radio-player')}</small>
                            </div>
                        ) : (
                            <div className="rp-int-field">
                                <span className="rp-int-label">{__('Choose a page', 'radio-player')}</span>
                                <div className="rp-int-pages">
                                    <label className="rp-int-search">
                                        <Icon name="search" size={15}/>
                                        <input type="text" value={q} placeholder={__('Search your pages…', 'radio-player')} aria-label={__('Search your pages', 'radio-player')} onChange={e => setQ(e.target.value)}/>
                                    </label>
                                    {pages === null && <p className="rp-int-pages__empty">{__('Loading…', 'radio-player')}</p>}
                                    {pages && !pages.length && <p className="rp-int-pages__empty">{__('No pages found.', 'radio-player')}</p>}
                                    {(pages || []).map(p => (
                                        <button key={p.id} type="button" role="radio" aria-checked={page === p.id} className={`rp-int-page ${page === p.id ? 'is-on' : ''}`} onClick={() => setPage(p.id)}>
                                            <span className="rp-int-radio"/>
                                            <span className="rp-int-page__title" dangerouslySetInnerHTML={{__html: p.title?.rendered || __('(no title)', 'radio-player')}}/>
                                            <small>{p.status === 'publish' ? __('Published', 'radio-player') : p.status === 'draft' ? __('Draft', 'radio-player') : p.status}</small>
                                        </button>
                                    ))}
                                </div>
                                <small>{__('The component is added to the top of the page. You can move it afterwards.', 'radio-player')}</small>
                            </div>
                        )}

                        {error && <p className="rp-int-error" role="alert">{error}</p>}
                    </div>
                )}

                <footer className="rp-int-modal__foot">
                    {done ? (
                        <>
                            <Button icon="check" onClick={onClose}>{__('Done', 'radio-player')}</Button>
                            <a className="rp-b-btn rp-b-btn--sm rp-b-btn--primary" href={done.edit_url} target="_blank" rel="noreferrer"><Icon name="external" size={14}/>{openLabel}</a>
                        </>
                    ) : (
                        <>
                            <Button icon="close" onClick={onClose}>{__('Cancel', 'radio-player')}</Button>
                            <Button icon="plus" tone="primary" busy={busy} disabled={!ready} onClick={submit}>{mode === 'new' ? __('Create page', 'radio-player') : __('Add to page', 'radio-player')}</Button>
                        </>
                    )}
                </footer>
            </div>
        </div>
    );
}

export default function Integrations({goTo}) {
    const [info, setInfo] = useState(null);
    const [tab, setTab] = useState('shortcode');
    const [player, setPlayer] = useState(0);
    const [placing, setPlacing] = useState(null);

    useEffect(() => {
        wp.apiFetch({path: '/radio-player/v1/integrations'}).then(d => {
            setInfo(d);
            if (d.players?.length) setPlayer(d.players[0].id);
        }).catch(() => setInfo({builders: [], players: []}));
    }, []);

    const metas = META();
    const statuses = STATUS();
    const components = COMPONENTS();
    const builders = info?.builders || [];
    const players = info?.players || [];
    const builder = builders.find(b => b.key === tab) || builders[0];

    if (!info) return <p className="rp-set-empty">{__('Loading…', 'radio-player')}</p>;
    if (!builder) return <p className="rp-set-empty">{__('Could not load the integrations.', 'radio-player')}</p>;

    const meta = metas[builder.key];
    const [statusLabel, usable] = statuses[builder.status] || statuses.missing;
    const isShortcode = builder.key === 'shortcode';

    const add = (c) => {
        if (c.pro && !proGuard(sprintf(__('%s is part of Radio Player PRO.', 'radio-player'), c.title))) return;
        setPlacing(c);
    };

    return (
        <>
            <div className="rp-int">
                <nav className="rp-int-nav" aria-label={__('Ways to show Radio Player', 'radio-player')}>
                    <span className="rp-int-nav__label"><span><Icon name="layers" size={15}/></span><span className="rp-int-nav__text"><b>{__('Display methods', 'radio-player')}</b></span></span>
                    {builders.map(b => {
                        const [label, on] = statuses[b.status] || statuses.missing;
                        return (
                            <button key={b.key} type="button" className={`rp-int-nav__item ${b.key === builder.key ? 'is-on' : ''}`} aria-current={b.key === builder.key ? 'true' : undefined} onClick={() => setTab(b.key)}>
                                <Mark meta={metas[b.key]}/>
                                <span><b>{b.name}</b><small><i className={on ? 'is-on' : ''}/>{label}</small></span>
                            </button>
                        );
                    })}
                </nav>

                <section className="rp-int-panel">
                    <header className="rp-int-head">
                        <Mark meta={meta} size={46}/>
                        <div className="rp-int-head__text">
                            <h2>{builder.name}<span className={`rp-int-chip ${usable ? 'is-on' : ''}`}>{usable && <Icon name="check" size={12}/>}{statusLabel}</span></h2>
                            <p>{meta.intro}</p>
                        </div>
                        <a className="rp-b-btn rp-b-btn--sm rp-b-btn--line" href={GUIDE} target="_blank" rel="noreferrer"><Icon name="book" size={14}/>{__('Read the guide', 'radio-player')}</a>
                    </header>

                    {!usable && (
                        <div className="rp-int-note is-warn">
                            <Icon name="warn" size={16}/>
                            <span>{sprintf(__('%s is not active on this site. Activate it to use these components. Until then, the shortcodes work everywhere.', 'radio-player'), builder.name)}</span>
                        </div>
                    )}

                    <div className="rp-int-block">
                        <h3 className="rp-int-title"><span><RouteIcon/></span>{__('How to add it', 'radio-player')}</h3>
                        <div className="rp-int-how">
                            <Shot builder={builder} meta={meta} components={components} player={player}/>
                            <ol className="rp-int-steps">
                                {meta.steps.map(([t, d], i) => <li key={i}><i>{i + 1}</i><span><b>{t}</b>{d}</span></li>)}
                            </ol>
                        </div>
                    </div>

                    <div className="rp-int-block">
                        <div className="rp-int-block__head">
                            <h3 className="rp-int-title"><span><Icon name={isShortcode ? 'code' : 'grid'} size={15}/></span>{isShortcode ? __('Shortcodes', 'radio-player') : sprintf(__('%ss', 'radio-player'), meta.kind)}</h3>
                            {isShortcode && <PlayerPick players={players} value={player} onChange={setPlayer}/>}
                        </div>
                        {components.map(c => (
                            <div key={c.key} className="rp-int-row">
                                <span className="rp-int-ico"><Icon name={c.icon} size={17}/></span>
                                <div className="rp-int-row__main">
                                    <b>{c.title}{c.pro && !radioPlayer.isPro && <span className="rp-b-pro">PRO</span>}</b>
                                    <small>{c.desc}</small>
                                    {isShortcode
                                        ? <><span className="rp-int-code"><code>{shortcodeFor(c.key, player)}</code><CopyButton text={shortcodeFor(c.key, player)}/></span><small>{c.options}</small></>
                                        : <small className="rp-int-row__meta">{sprintf(__('%1$s: %2$s · Settings: %3$s', 'radio-player'), meta.kind, moduleName(c, tab), c.settings.replace(/ · /g, ', '))}</small>}
                                </div>
                                <div className="rp-int-row__actions">
                                    <Button icon="plus" tone="line" disabled={!usable || !players.length} onClick={() => add(c)}>{__('Add to a page', 'radio-player')}</Button>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>
            </div>

            <section className="rp-set-card rp-int-extras">
                <header className="rp-set-card__head"><span className="rp-set-ico is-muted"><Icon name="star" size={15}/></span><h2>{__('Extras', 'radio-player')}</h2></header>
                <div className="rp-int-extras__grid">
                    <div className="rp-int-extra">
                        <span className="rp-int-ico is-muted"><Icon name="sticky" size={17}/></span>
                        <div><b>{__('Every page', 'radio-player')}{!radioPlayer.isPro && <span className="rp-b-pro">PRO</span>}</b><small>{__('A sticky player that keeps playing while visitors browse.', 'radio-player')}</small></div>
                        <Button icon="sliders" onClick={() => goTo && goTo('sticky')}>{__('Open settings', 'radio-player')}</Button>
                    </div>
                    <div className="rp-int-extra">
                        <span className="rp-int-ico is-muted"><Icon name="globe" size={17}/></span>
                        <div><b>{__('Another website', 'radio-player')}{!radioPlayer.isPro && <span className="rp-b-pro">PRO</span>}</b><small>{__('Get an embed code from a player’s Place on site.', 'radio-player')}</small></div>
                        <a className="rp-b-btn rp-b-btn--sm rp-b-btn--line" href={`${radioPlayer.admin_url}admin.php?page=radio-player`}><Icon name="code" size={14}/>{__('Open players', 'radio-player')}</a>
                    </div>
                    <div className="rp-int-extra">
                        <span className="rp-int-ico is-muted"><Icon name="page" size={17}/></span>
                        <div><b>{__('Theme files', 'radio-player')}</b><small>{__('Print a player in a PHP template.', 'radio-player')}</small></div>
                        <CopyButton label={__('Copy PHP code', 'radio-player')} text={`<?php echo do_shortcode( '${shortcodeFor('player', player)}' ); ?>`}/>
                    </div>
                    <div className="rp-int-extra">
                        <span className="rp-int-ico is-muted"><Icon name="code" size={17}/></span>
                        <div><b>{__('REST API and JavaScript API', 'radio-player')}</b><small>{__('Read song data or control the player from your own code.', 'radio-player')}</small></div>
                        <a className="rp-b-btn rp-b-btn--sm rp-b-btn--line" href={DEV_GUIDE} target="_blank" rel="noreferrer"><Icon name="book" size={14}/>{__('Read the guide', 'radio-player')}</a>
                    </div>
                </div>
            </section>

            {placing && <PlaceModal builder={builder} meta={meta} component={placing} players={players} player={player} onClose={() => setPlacing(null)}/>}
        </>
    );
}
