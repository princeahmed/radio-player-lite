import Icon from "./Icon";
import {api, change, data, gradient, hours, post, timeAgo} from "./helpers";
import {openChangelog} from "./Changelog";

const {useState, useEffect, useRef} = React;
const {__, _n, sprintf} = wp.i18n;

function SectionTitle({id, icon, tone, desc, children}) {
    return (
        <div className="rp-dash-shead">
            <span className={`rp-dash-hico is-${tone}`} aria-hidden="true"><Icon name={icon} size={20}/></span>
            <div className="rp-dash-shead__text">
                <h2 id={id} className="rp-dash-h2">{children}</h2>
                {!!desc && <p className="rp-dash-shead__desc">{desc}</p>}
            </div>
        </div>
    );
}

function ProTag() {
    return <span className="rp-dash-protag">PRO</span>;
}

function Locked({title, text, children}) {
    const u = data().urls;
    return (
        <div className="rp-dash-locked">
            <div className="rp-dash-locked__preview" aria-hidden="true">{children}</div>
            <div className="rp-dash-locked__card">
                <span className="rp-dash-locked__ico"><Icon name="star" size={20}/></span>
                <b>{title}</b>
                <small>{text}</small>
                <a className="rp-dash-btn rp-dash-btn--pro rp-dash-btn--sm" href={u.upgrade}><Icon name="star"/>{__('Upgrade to PRO', 'radio-player')}</a>
            </div>
        </div>
    );
}

/* ---------------------------------------------------------------- Upgrade (free only) */

export function ProUpsell() {
    const d = data();
    if (d.isPro) return null;

    const features = [
        [__('Song history & top tracks', 'radio-player'), __('Every song, searchable, with CSV export', 'radio-player')],
        [__('Statistics', 'radio-player'), __('Plays, listeners and listening time', 'radio-player')],
        [__('Sticky player', 'radio-player'), __('A player bar that follows visitors', 'radio-player')],
        [__('Keep playing across pages', 'radio-player'), __('No interruptions while browsing', 'radio-player')],
        [__('Email reports', 'radio-player'), __('Weekly listening summary in your inbox', 'radio-player')],
        [__('Priority support', 'radio-player'), __('Help from our team, fast', 'radio-player')],
    ];

    return (
        <section className="rp-dash-pro" aria-labelledby="rp-dash-pro">
            <div className="rp-dash-pro__text">
                <span className="rp-dash-pro__pill"><Icon name="star"/>{__('Radio Player PRO', 'radio-player')}</span>
                <h2 id="rp-dash-pro">{__('Get more from every listener', 'radio-player')}</h2>
                <p>{__('See who’s listening, keep a full song history and give visitors a player that never stops.', 'radio-player')}</p>
                <div className="rp-dash-row">
                    <a className="rp-dash-btn rp-dash-btn--pro" href={d.urls.upgrade}><Icon name="star" size={18}/>{__('Upgrade to PRO', 'radio-player')}</a>
                    <a className="rp-dash-btn rp-dash-btn--glass" href={d.urls.pricing} target="_blank" rel="noreferrer"><Icon name="list" size={18}/>{__('Compare plans', 'radio-player')}</a>
                </div>
                <small>{__('7-day money-back guarantee', 'radio-player')}</small>
            </div>
            <ul className="rp-dash-pro__list">
                {features.map(([t, x]) => (
                    <li key={t}>
                        <span><Icon name="check" size={15} strokeWidth={3}/></span>
                        <div><b>{t}</b><small>{x}</small></div>
                    </li>
                ))}
            </ul>
        </section>
    );
}

/* ---------------------------------------------------------------- Quick actions */

export function QuickActions() {
    const d = data();
    const u = d.urls;
    const n = d.playersCount;

    const cards = [
        {
            icon: 'radio', tone: 'green', title: __('Players', 'radio-player'),
            text: n ? sprintf(__('Create a new player or edit the %d you have.', 'radio-player'), n) : __('Create your first player in about two minutes.', 'radio-player'),
            url: n ? u.players : u.addPlayer, btnIcon: 'playCircle', btn: n ? __('Open players', 'radio-player') : __('Create a player', 'radio-player'),
        },
        {
            icon: 'history', tone: 'amber', title: __('Song history', 'radio-player'),
            text: __('Find any song your stations played.', 'radio-player'),
            url: d.isPro ? u.history : u.upgrade, btnIcon: 'history', btn: __('View history', 'radio-player'), pro: !d.isPro,
        },
        {
            icon: 'sticky', tone: 'pink', title: __('Sticky player', 'radio-player'),
            text: __('Keep a player bar on every page.', 'radio-player'),
            url: d.isPro ? u.stickySettings : u.upgrade, btnIcon: 'sliders', btn: __('Set up', 'radio-player'), pro: !d.isPro,
        },
        {
            icon: 'code', tone: 'indigo', title: __('Embed anywhere', 'radio-player'),
            text: __('Copy code to use your player on other sites.', 'radio-player'),
            url: u.players, btnIcon: 'copy', btn: __('Get code', 'radio-player'),
        },
    ];

    return (
        <section className="rp-dash-card rp-dash-pad rp-dash-section rp-dash-panel" aria-labelledby="rp-dash-qa">
            <SectionTitle id="rp-dash-qa" icon="bolt" tone="green" desc={__('Shortcuts to the things you do most.', 'radio-player')}>{__('What would you like to do?', 'radio-player')}</SectionTitle>
            <div className="rp-dash-tiles">
                {cards.map(card => (
                    <div className="rp-dash-tile" key={card.title}>
                        <div className="rp-dash-tile__head">
                            <span className={`rp-dash-ico is-${card.tone}`}><Icon name={card.icon} size={19}/></span>
                            <b>{card.title}{card.pro && <ProTag/>}</b>
                        </div>
                        <small>{card.text}</small>
                        <a className="rp-dash-btn rp-dash-btn--line rp-dash-btn--sm" href={card.url}>
                            <Icon name={card.btnIcon}/>{card.btn}
                        </a>
                    </div>
                ))}
            </div>
        </section>
    );
}

/* ---------------------------------------------------------------- This week */

function Delta({value}) {
    if (value === undefined) return null;
    if (value === null) return <span className="rp-dash-chip is-new">{__('New', 'radio-player')}</span>;
    const up = value >= 0;
    return <span className={`rp-dash-chip ${up ? 'is-up' : 'is-down'}`}>{up ? '+' : '−'}{Math.abs(value)}%</span>;
}

export function ThisWeek({statsOn}) {
    const d = data();
    const s = d.stats;

    const head = (
        <div className="rp-dash-section__head">
            <SectionTitle id="rp-dash-week" icon="chart" tone="indigo" desc={__('Plays, listening time and listeners over the last 7 days.', 'radio-player')}>{__('This week', 'radio-player')}</SectionTitle>
            {d.isPro && statsOn && (
                <a className="rp-dash-btn rp-dash-btn--line rp-dash-btn--sm" href={d.urls.statistics}><Icon name="chart"/>{__('View statistics', 'radio-player')}</a>
            )}
        </div>
    );

    if (!d.isPro) {
        const sample = [
            {icon: 'playCircle', tone: 'green', label: __('Plays', 'radio-player'), value: '1,284', delta: 12},
            {icon: 'headphones', tone: 'indigo', label: __('Listening time', 'radio-player'), value: '312 h', delta: 8},
            {icon: 'users', tone: 'amber', label: __('Listeners', 'radio-player'), value: '486', delta: -3},
        ];
        return (
            <section className="rp-dash-card rp-dash-pad rp-dash-section rp-dash-panel" aria-labelledby="rp-dash-week">
                {head}
                <Locked title={__('See how your radio is doing', 'radio-player')}
                        text={__('Plays, listening time and listeners for every station.', 'radio-player')}>
                    <div className="rp-dash-kpis">
                        {sample.map(k => (
                            <div className="rp-dash-card rp-dash-kpi" key={k.label}>
                                <div className="rp-dash-kpi__top"><span className="rp-dash-kpi__label">{k.label}</span><Delta value={k.delta}/></div>
                                <div className="rp-dash-kpi__value">{k.value}</div>
                            </div>
                        ))}
                    </div>
                </Locked>
            </section>
        );
    }

    if (!s) {
        let text, action;
        if (!d.isPro) {
            text = __('See plays, listening time and listeners for every station with Radio Player PRO.', 'radio-player');
            action = <a className="rp-dash-btn rp-dash-btn--primary rp-dash-btn--sm" href={d.urls.upgrade}><Icon name="star"/>{__('Upgrade to PRO', 'radio-player')}</a>;
        } else if (statsOn) {
            text = __('Statistics are on. Numbers will show here as people listen.', 'radio-player');
        } else {
            text = __('Turn on statistics to see plays, listening time and listeners here.', 'radio-player');
            action = <a className="rp-dash-btn rp-dash-btn--primary rp-dash-btn--sm" href={d.urls.statsSettings}><Icon name="chart"/>{__('Statistics settings', 'radio-player')}</a>;
        }

        return (
            <section className="rp-dash-card rp-dash-pad rp-dash-section rp-dash-panel" aria-labelledby="rp-dash-week">
                {head}
                <div className="rp-dash-card rp-dash-empty">
                    <span className="rp-dash-ico is-indigo"><Icon name="chart" size={22}/></span>
                    <p>{text}</p>
                    {action}
                </div>
            </section>
        );
    }

    const {current: c, previous: p} = s;
    const kpis = [
        {icon: 'playCircle', tone: 'green', label: __('Plays', 'radio-player'), value: c.plays.toLocaleString(), delta: change(c.plays, p.plays)},
        {icon: 'headphones', tone: 'indigo', label: __('Listening time', 'radio-player'), value: hours(c.duration), delta: change(c.duration, p.duration)},
        {icon: 'users', tone: 'amber', label: __('Listeners', 'radio-player'), value: c.listeners.toLocaleString(), delta: change(c.listeners, p.listeners)},
    ];

    return (
        <section className="rp-dash-card rp-dash-pad rp-dash-section rp-dash-panel" aria-labelledby="rp-dash-week">
            {head}
            <div className="rp-dash-kpis">
                {kpis.map(k => (
                    <div className="rp-dash-card rp-dash-kpi" key={k.label}>
                        <div className="rp-dash-kpi__top">
                            <span className="rp-dash-kpi__label">{k.label}</span>
                            <Delta value={k.delta}/>
                        </div>
                        <div className="rp-dash-kpi__value">{k.value}</div>
                    </div>
                ))}
            </div>
        </section>
    );
}

/* ---------------------------------------------------------------- On air */

function Artwork({src, seed, size = 56}) {
    return src
        ? <img className="rp-dash-art" src={src} width={size} height={size} alt="" loading="lazy"/>
        : <span className="rp-dash-art" style={{width: size, height: size, background: gradient(seed)}}/>;
}

export function OnAir() {
    const d = data();
    const stations = (d.stations || []).slice(0, 6);
    const [tracks, setTracks] = useState({});
    const [playing, setPlaying] = useState(null);
    const audioRef = useRef(null);

    useEffect(() => {
        if (!stations.length) return;

        // A song lookup can keep the server busy for a long time when a station answers slowly, so the
        // dashboard never asks for more than one at a time: show what the server already knows at once,
        // then refresh the stations one after another, wait, and repeat. Nothing runs while the tab is hidden.
        const EVERY = 30000;
        const uids = stations.map(st => st.uid);
        let stopped = false, running = false, timer = null, controller = null, lastDone = 0;

        const merge = (res) => {
            if (!stopped && res && typeof res === 'object') setTracks(t => ({...t, ...res}));
        };

        const request = (query) => {
            controller = window.AbortController ? new AbortController() : null;
            return api(`now-playing?${query}`, controller ? {signal: controller.signal} : {});
        };

        const schedule = (delay = EVERY) => {
            clearTimeout(timer);
            if (!stopped && !document.hidden) timer = setTimeout(refresh, delay);
        };

        const refresh = () => {
            if (running || stopped || document.hidden) return;
            running = true;

            uids.reduce((chain, uid) => chain.then(() => {
                if (stopped || document.hidden) return null;
                return request(`stations=${uid}`).then(merge).catch(() => null);
            }), Promise.resolve()).then(() => {
                running = false;
                lastDone = Date.now();
                schedule();
            });
        };

        const onVisibility = () => {
            if (document.hidden) {
                clearTimeout(timer);
            } else if (!running) {
                schedule(Math.max(0, EVERY - (Date.now() - lastDone)));
            }
        };

        const stop = () => {
            stopped = true;
            clearTimeout(timer);
            if (controller) controller.abort();
        };

        request(`stations=${uids.join(',')}&cached=1`).then(merge).catch(() => null).then(refresh);

        document.addEventListener('visibilitychange', onVisibility);
        window.addEventListener('pagehide', stop);

        return () => {
            stop();
            document.removeEventListener('visibilitychange', onVisibility);
            window.removeEventListener('pagehide', stop);
        };
    }, []);

    useEffect(() => () => audioRef.current && audioRef.current.pause(), []);

    const toggle = (st) => {
        if (!audioRef.current) audioRef.current = new Audio();
        const audio = audioRef.current;

        if (playing === st.uid) {
            audio.pause();
            setPlaying(null);
            return;
        }

        audio.src = st.stream;
        audio.play().then(() => setPlaying(st.uid)).catch(() => {
            setPlaying(null);
            Swal.fire({
                toast: true, position: 'top-end', timer: 3500, showConfirmButton: false, icon: 'error',
                title: __('This stream can’t be played here.', 'radio-player'),
                customClass: {container: 'radio-player-swal radio-player-swal-toast'},
            });
        });
    };

    return (
        <section className="rp-dash-card rp-dash-pad" aria-labelledby="rp-dash-air">
            <div className="rp-dash-section__head">
                <SectionTitle id="rp-dash-air" icon="broadcast" tone="red" desc={__('What your stations are playing right now.', 'radio-player')}>{__('On air now', 'radio-player')}</SectionTitle>
                {stations.length > 0 && (
                    <a className="rp-dash-btn rp-dash-btn--line rp-dash-btn--sm" href={d.urls.players}><Icon name="list"/>{__('All players', 'radio-player')}</a>
                )}
            </div>

            {!stations.length ? (
                <div className="rp-dash-empty is-flat">
                    <span className="rp-dash-ico is-red"><Icon name="broadcast" size={22}/></span>
                    <p>{__('No stations yet. Create a player and your stations will show here with the song playing right now.', 'radio-player')}</p>
                    <a className="rp-dash-btn rp-dash-btn--primary rp-dash-btn--sm" href={d.urls.addPlayer}><Icon name="plus"/>{__('Create a player', 'radio-player')}</a>
                </div>
            ) : (
                <ul className="rp-dash-air">
                    {stations.map(st => {
                        const t = tracks[st.uid] || {};
                        const isPlaying = playing === st.uid;
                        return (
                            <li key={st.uid} className={isPlaying ? 'is-playing' : ''}>
                                <Artwork src={t.art || st.thumbnail} seed={st.uid} size={48}/>
                                <div className="rp-dash-air__info">
                                    <div className="rp-dash-air__title">{t.title || (tracks[st.uid] ? __('Live stream', 'radio-player') : '…')}</div>
                                    <div className="rp-dash-air__artist">{t.artist || (tracks[st.uid] && !t.title ? __('No song info', 'radio-player') : '')}</div>
                                </div>
                                <span className="rp-dash-air__station" title={st.title}>
                                    <i aria-hidden="true"/><span>{st.title}</span>
                                    <span className="screen-reader-text">{__('Live', 'radio-player')}</span>
                                </span>
                                <span className="rp-dash-air__listeners">
                                    {Number.isInteger(t.listeners) && t.listeners > 0 && (
                                        <span title={sprintf(__('%d listening', 'radio-player'), t.listeners)}>
                                            <Icon name="headphones" size={15}/>{t.listeners.toLocaleString()}
                                            <span className="screen-reader-text">{__('listening', 'radio-player')}</span>
                                        </span>
                                    )}
                                </span>
                                <button type="button" className="rp-dash-listen" onClick={() => toggle(st)}
                                        aria-label={sprintf(isPlaying ? __('Stop %s', 'radio-player') : __('Listen to %s', 'radio-player'), st.title)}>
                                    <Icon name={isPlaying ? 'pause' : 'play'}/>
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}

/* ---------------------------------------------------------------- Just played */

export function JustPlayed() {
    const d = data();
    const titles = Object.fromEntries((d.stations || []).map(s => [s.uid, s.title]));
    const [items, setItems] = useState(null);

    useEffect(() => {
        if (!d.history.available || !d.history.enabled) return;
        api('history?limit=5').then(res => setItems(res?.items || [])).catch(() => setItems([]));
    }, []);

    if (!d.history.available) {
        const sample = [['Midnight City', 'M83', '2 min ago'], ['Blinding Lights', 'The Weeknd', '6 min ago'], ['Dreams', 'Fleetwood Mac', '9 min ago']];
        return (
            <section className="rp-dash-card rp-dash-pad" aria-labelledby="rp-dash-recent">
                <div className="rp-dash-section__head">
                    <SectionTitle id="rp-dash-recent" icon="music" tone="amber" desc={__('The latest songs recorded from your stations.', 'radio-player')}>{__('Just played', 'radio-player')}</SectionTitle>
                </div>
                <Locked title={__('Keep a full song history', 'radio-player')}
                        text={__('Every song your stations play, searchable, with top tracks.', 'radio-player')}>
                    <div className="rp-dash-jp">
                        {sample.map(([t, a, w]) => (
                            <div className="rp-dash-jp__row" key={t}>
                                <span><Artwork seed={t + a} size={40}/></span>
                                <span className="rp-dash-jp__song"><b>{t}</b><small>{a}</small></span>
                                <span className="rp-dash-jp__muted">{(d.stations[0] || {}).title || __('Station', 'radio-player')}</span>
                                <span className="rp-dash-jp__muted">{w}</span>
                            </div>
                        ))}
                    </div>
                </Locked>
            </section>
        );
    }

    let empty = null;
    if (!d.history.available) {
        empty = {
            text: __('Keep a searchable list of every song your stations play with Radio Player PRO.', 'radio-player'),
            btn: <a className="rp-dash-btn rp-dash-btn--primary rp-dash-btn--sm" href={d.urls.upgrade}><Icon name="star"/>{__('Upgrade to PRO', 'radio-player')}</a>,
        };
    } else if (!d.history.enabled) {
        empty = {
            text: __('Turn on “Song history” in a player to start recording what your stations play.', 'radio-player'),
            btn: <a className="rp-dash-btn rp-dash-btn--line rp-dash-btn--sm" href={d.urls.players}><Icon name="radio"/>{__('Open players', 'radio-player')}</a>,
        };
    } else if (items && !items.length) {
        empty = {text: __('No songs recorded yet. They’ll appear here as your stations play.', 'radio-player')};
    }

    return (
        <section className="rp-dash-card rp-dash-pad" aria-labelledby="rp-dash-recent">
            <div className="rp-dash-section__head">
                <SectionTitle id="rp-dash-recent" icon="music" tone="amber" desc={__('The latest songs recorded from your stations.', 'radio-player')}>{__('Just played', 'radio-player')}</SectionTitle>
                {d.history.available && d.history.enabled && (
                    <a className="rp-dash-btn rp-dash-btn--line rp-dash-btn--sm" href={d.urls.history}><Icon name="history"/>{__('Song history', 'radio-player')}</a>
                )}
            </div>

            {empty ? (
                <div className="rp-dash-empty is-flat">
                    <span className="rp-dash-ico is-amber"><Icon name="music" size={22}/></span>
                    <p>{empty.text}</p>
                    {empty.btn}
                </div>
            ) : (
                <div className="rp-dash-jp" role="table" aria-label={__('Recently played songs', 'radio-player')}>
                    <div className="rp-dash-jp__row is-head" role="row">
                        <span role="columnheader"/>
                        <span role="columnheader">{__('Song', 'radio-player')}</span>
                        <span role="columnheader">{__('Station', 'radio-player')}</span>
                        <span role="columnheader">{__('Played', 'radio-player')}</span>
                    </div>
                    {(items || Array.from({length: 4}, (_, i) => ({id: 'sk' + i, skeleton: true}))).map(item => (
                        <div className="rp-dash-jp__row" role="row" key={item.id}>
                            {item.skeleton ? <><span className="rp-dash-skel is-art"/><span className="rp-dash-skel"/><span className="rp-dash-skel"/><span className="rp-dash-skel"/></> : <>
                                <span role="cell"><Artwork src={item.art} seed={item.title + item.artist} size={40}/></span>
                                <span role="cell" className="rp-dash-jp__song"><b>{item.title}</b><small>{item.artist}</small></span>
                                <span role="cell" className="rp-dash-jp__muted">{titles[item.station] || '—'}</span>
                                <span role="cell" className="rp-dash-jp__muted">{timeAgo(item.played_at)}</span>
                            </>}
                        </div>
                    ))}
                </div>
            )}
        </section>
    );
}

/* ---------------------------------------------------------------- Finish setup */

export function Setup({onEnable}) {
    const d = data();
    const [steps, setSteps] = useState(d.setup.steps);
    const [hidden, setHidden] = useState(d.setup.hidden);
    const [busy, setBusy] = useState('');

    const done = steps.filter(s => s.done).length;
    const total = steps.length;

    // Finished or hidden: keep a compact card so the setup wizard is always one click away.
    if (hidden || done === total) {
        const complete = done === total;

        return (
            <section className="rp-dash-card rp-dash-pad rp-dash-setup is-compact" aria-labelledby="rp-dash-setup">
                <div className="rp-dash-setup__head">
                    <span className={`rp-dash-setup__badge ${complete ? 'is-done' : ''}`} aria-hidden="true">
                        <Icon name={complete ? 'check' : 'wand'} size={18} strokeWidth={complete ? 2.6 : 2}/>
                    </span>
                    <div>
                        <h2 id="rp-dash-setup" className="rp-dash-h2">{complete ? __('You’re all set', 'radio-player') : __('Setup', 'radio-player')}</h2>
                        <div className="rp-dash-muted">
                            {complete ? sprintf(__('All %d setup steps are done.', 'radio-player'), total)
                                : sprintf(_n('%d step left', '%d steps left', total - done, 'radio-player'), total - done)}
                        </div>
                    </div>
                    {!complete && (
                        <button type="button" className="rp-dash-btn rp-dash-btn--line rp-dash-btn--sm" onClick={() => {
                            setHidden(false);
                            post('rp_dashboard_hide_setup', {hide: 0});
                        }}>{__('Show steps', 'radio-player')}</button>
                    )}
                </div>
                <a className="rp-dash-btn rp-dash-btn--line rp-dash-btn--sm rp-dash-btn--block" href={d.urls.setup}><Icon name="wand"/>{__('Run the setup wizard', 'radio-player')}</a>
            </section>
        );
    }

    const meta = {
        player: {label: __('Create a player', 'radio-player'), hint: __('Paste a stream URL and pick a look', 'radio-player'), icon: 'plus', btn: __('Create a player', 'radio-player'), url: d.urls.addPlayer},
        page: {label: __('Add it to a page', 'radio-player'), hint: __('Use the shortcode, block or Elementor widget', 'radio-player'), icon: 'page', btn: __('Add to a page', 'radio-player'), url: d.urls.players},
        sticky: {label: __('Show it on every page', 'radio-player'), hint: __('A sticky player bar that follows visitors', 'radio-player'), icon: 'sticky', btn: __('Set up sticky player', 'radio-player'), url: d.urls.stickySettings},
        statistics: {label: __('Turn on statistics', 'radio-player'), hint: __('See plays, listeners and listening time', 'radio-player'), icon: 'chart', btn: __('Turn on statistics', 'radio-player'), feature: 'statistics'},
    };

    const next = steps.find(s => !s.done);

    const enable = (step) => {
        setBusy(step.key);

        post('rp_dashboard_enable', {feature: meta[step.key].feature})
            .then(() => {
                setSteps(list => list.map(s => s.key === step.key ? {...s, done: true} : s));
                onEnable && onEnable(step.key);
            })
            .catch(err => Swal.fire({icon: 'error', title: typeof err === 'string' ? err : __('Something went wrong.', 'radio-player')}))
            .finally(() => setBusy(''));
    };

    const hide = () => {
        setHidden(true);
        post('rp_dashboard_hide_setup', {hide: 1});
    };

    const circumference = 2 * Math.PI * 23;

    return (
        <section className="rp-dash-card rp-dash-pad rp-dash-setup" aria-labelledby="rp-dash-setup">
            <div className="rp-dash-setup__head">
                <svg width="56" height="56" viewBox="0 0 56 56" role="img" aria-label={sprintf(__('%1$d of %2$d steps done', 'radio-player'), done, total)}>
                    <circle cx="28" cy="28" r="23" fill="none" stroke="#e2e8f0" strokeWidth="6"/>
                    <circle cx="28" cy="28" r="23" fill="none" stroke="#22c55e" strokeWidth="6" strokeLinecap="round"
                            strokeDasharray={`${circumference * done / total} ${circumference}`} transform="rotate(-90 28 28)"/>
                    <text x="28" y="33" textAnchor="middle" fontSize="14" fontWeight="800" fill="#0f172a">{done}/{total}</text>
                </svg>
                <div>
                    <h2 id="rp-dash-setup" className="rp-dash-h2">{__('Finish setup', 'radio-player')}</h2>
                    <div className="rp-dash-muted">{sprintf(_n('%d step left', '%d steps left', total - done, 'radio-player'), total - done)}</div>
                </div>
                <button type="button" className="rp-dash-iconbtn is-sm" onClick={hide} aria-label={__('Hide setup steps', 'radio-player')}>
                    <Icon name="close"/>
                </button>
            </div>

            <ol className="rp-dash-steps">
                {steps.map((step, i) => {
                    const m = meta[step.key];
                    const isNext = next && next.key === step.key;
                    return (
                        <li key={step.key} className={`${step.done ? 'is-done' : ''} ${isNext ? 'is-next' : ''}`}>
                            <div className="rp-dash-steps__row">
                                <span className="rp-dash-steps__num">{step.done ? <Icon name="check" strokeWidth={3}/> : i + 1}</span>
                                <span className="rp-dash-steps__text">
                                    <b>{m.label}</b>
                                    {!step.done && <small>{m.hint}</small>}
                                </span>
                            </div>
                            {isNext && (m.feature ? (
                                <button type="button" className="rp-dash-btn rp-dash-btn--primary rp-dash-btn--sm rp-dash-btn--block" disabled={busy === step.key} onClick={() => enable(step)}>
                                    <Icon name={m.icon}/>{busy === step.key ? __('Turning on…', 'radio-player') : m.btn}
                                </button>
                            ) : (
                                <a className="rp-dash-btn rp-dash-btn--primary rp-dash-btn--sm rp-dash-btn--block" href={m.url}><Icon name={m.icon}/>{m.btn}</a>
                            ))}
                        </li>
                    );
                })}
            </ol>

            <a className="rp-dash-link is-center" href={d.urls.setup}><Icon name="wand"/>{__('Run the setup wizard', 'radio-player')}<Icon name="chevron" size={14}/></a>
        </section>
    );
}

/* ---------------------------------------------------------------- What's new */

export function WhatsNew() {
    const d = data();
    const items = [
        ['new', __('Five player layouts: Bar, Card, Hero, Button and Grid', 'radio-player')],
        ['new', __('Song history and top tracks', 'radio-player')],
        ['new', __('Playback continues across pages', 'radio-player')],
        ['improved', __('Faster song info and artwork', 'radio-player')],
    ];

    const groups = [
        ['new', __('NEW', 'radio-player'), 'sparkle'],
        ['improved', __('IMPROVED', 'radio-player'), 'trendUp'],
    ].map(([type, label, icon]) => [type, label, items.filter(i => i[0] === type), icon]).filter(g => g[2].length);

    return (
        <section className="rp-dash-card rp-dash-pad rp-dash-side" aria-labelledby="rp-dash-new">
            <SectionTitle id="rp-dash-new" icon="gift" tone="purple" desc={__('Latest release', 'radio-player')}>{sprintf(__('What’s new in %s', 'radio-player'), d.version)}</SectionTitle>
            <div className="rp-dash-log">
                {groups.map(([type, label, list, icon]) => (
                    <div className="rp-dash-log__group" key={type}>
                        <span className={`rp-dash-tag rp-dash-tag--ico is-${type}`}><Icon name={icon} size={12}/>{label}</span>
                        <ul>
                            {list.map(([, text]) => <li key={text} className={`is-${type}`}><i aria-hidden="true"/><span>{text}</span></li>)}
                        </ul>
                    </div>
                ))}
            </div>
            <button type="button" className="rp-dash-btn rp-dash-btn--line rp-dash-btn--sm rp-dash-log__more" onClick={openChangelog}>
                <Icon name="doc"/>{__('Full changelog', 'radio-player')}
            </button>
        </section>
    );
}

/* ---------------------------------------------------------------- Help */

export function Help() {
    const u = data().urls;

    return (
        <section className="rp-dash-card rp-dash-pad rp-dash-side" aria-labelledby="rp-dash-help">
            <SectionTitle id="rp-dash-help" icon="headphones" tone="blue" desc={__('Guides, videos or our team.', 'radio-player')}>{__('Need a hand?', 'radio-player')}</SectionTitle>
            <div className="rp-dash-help">
                {[
                    ['bookOpen', __('Documentation', 'radio-player'), __('Step-by-step guides for every feature', 'radio-player'), u.docs],
                    ['video', __('Video tutorials', 'radio-player'), __('Watch how to set things up', 'radio-player'), u.videos],
                    ['support', __('Contact support', 'radio-player'), __('Ask our team anything', 'radio-player'), u.support],
                ].map(([icon, title, desc, href]) => (
                    <a key={icon} className="rp-dash-help__item" href={href} target="_blank" rel="noreferrer">
                        <span className="rp-dash-help__ico"><Icon name={icon} size={18}/></span>
                        <span className="rp-dash-help__text"><b>{title}</b><small>{desc}</small></span>
                        <Icon name="external" size={14}/>
                    </a>
                ))}
            </div>
        </section>
    );
}

/* ---------------------------------------------------------------- Add-ons */

export function Addons() {
    const d = data();
    const addons = d.addons || [];

    if (!addons.length) return null;

    const short = {
        ads: __('Play audio and banner ads in your players.', 'radio-player'),
        proxy: __('Play HTTP streams on HTTPS sites and fix missing song info.', 'radio-player'),
    };

    const rows = addons.map(a => {
        if (a.status === 'active') {
            return {...a, href: a.manage || a.docs, external: !a.manage, state: a.version ? sprintf(__('Active · v%s', 'radio-player'), a.version) : __('Active', 'radio-player')};
        }
        if (a.status === 'installed') {
            return {...a, href: a.activate || a.docs, external: !a.activate, state: __('Installed, not active', 'radio-player'), action: __('Activate', 'radio-player')};
        }
        return {...a, href: a.buy, external: true, state: __('Not installed', 'radio-player'), action: __('Get add-on', 'radio-player')};
    });

    return (
        <section className="rp-dash-card rp-dash-pad rp-dash-side" aria-labelledby="rp-dash-addons">
            <SectionTitle id="rp-dash-addons" icon="grid" tone="purple" desc={__('Extend Radio Player with extra features.', 'radio-player')}>{__('Add-ons', 'radio-player')}</SectionTitle>
            <div className="rp-dash-addons">
                {rows.map(a => (
                    <a className={`rp-dash-addon is-${a.status}`} key={a.key} href={a.href} {...(a.external ? {target: '_blank', rel: 'noreferrer'} : {})}>
                        <span className="rp-dash-addon__ico" aria-hidden="true">
                            <Icon name={a.key === 'ads' ? 'megaphoneAd' : a.key === 'proxy' ? 'http' : 'addon'} size={a.key === 'proxy' ? 24 : 22}/>
                            {a.key === 'ads' && <b>AD</b>}
                        </span>
                        <span className="rp-dash-addon__body">
                            <b>{a.title}</b>
                            <small><i/>{a.state}</small>
                        </span>
                        {a.action ? <span className="rp-dash-addon__action">{a.action}</span> : <Icon name="chevron" size={16}/>}
                        <span className="rp-dash-addon__desc">{short[a.key] || a.description}</span>
                    </a>
                ))}
            </div>
            <a className="rp-dash-link rp-dash-addons__all" href={d.urls.addons} target="_blank" rel="noreferrer">{__('All add-ons', 'radio-player')}<Icon name="chevron" size={14}/></a>
        </section>
    );
}
