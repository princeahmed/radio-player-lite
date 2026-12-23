/**
 * Statistics 3.0: one header (range, compare, export), a left sidebar with the five reports and the shared player/station filters.
 */
import {DateRange} from "react-date-range";
import "react-date-range/dist/styles.css";
import "react-date-range/dist/theme/default.css";

import Icon from "./Dashboard/Icon";
import Overview from "./Statistics/v3/Overview";
import Audience from "./Statistics/v3/Audience";
import Stations, {StationDrawer} from "./Statistics/v3/Stations";
import Songs from "./Statistics/v3/Songs";
import Activity from "./Statistics/v3/Activity";
import {ProBanner, ProModal, TurnOn} from "./Statistics/v3/Gate";
import {sampleReport} from "./Statistics/v3/sample";
import {ADMIN, Combo, Note, statsPlayers, stationByKey} from "./Statistics/v3/ui";
import {exportStatistics} from "../includes/functions";

const {useState, useEffect, useRef, useCallback} = React;
const {__, sprintf, _n} = wp.i18n;

const TABS = () => [
    {key: 'overview', icon: 'chart', label: __('Overview', 'radio-player'), tip: __('Plays and listening at a glance', 'radio-player')},
    {key: 'audience', icon: 'users', label: __('Audience', 'radio-player'), tip: __('Countries, devices and the pages people listen on', 'radio-player')},
    {key: 'stations', icon: 'radio', label: __('Stations', 'radio-player'), tip: __('Plays, listening time and trend for each station', 'radio-player')},
    {key: 'songs', icon: 'music', label: __('Songs', 'radio-player'), tip: __('Most played songs and artists, and the full song log', 'radio-player')},
    {key: 'activity', icon: 'list', label: __('Activity', 'radio-player'), tip: __('Every play, stop and stream error', 'radio-player')},
];

const PRESETS = () => [
    {key: '1', days: 1, label: __('Today', 'radio-player')},
    {key: '7', days: 7, label: __('7 days', 'radio-player')},
    {key: '30', days: 30, label: __('30 days', 'radio-player')},
    {key: '90', days: 90, label: __('90 days', 'radio-player')},
    {key: '365', days: 365, label: __('12 months', 'radio-player')},
];

const LEGACY = {tracks: 'songs', history: 'songs'};

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const toDate = (s) => {
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d);
};

function presetRange(days) {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - (days - 1));
    return {start: ymd(start), end: ymd(end)};
}

const store = {
    get(k, d) {
        try {
            const v = localStorage.getItem(k);
            return v === null ? d : JSON.parse(v);
        } catch (e) {
            return d;
        }
    },
    set(k, v) {
        try {
            localStorage.setItem(k, JSON.stringify(v));
        } catch (e) {
        }
    },
};

function RangePicker({preset, range, onPreset, onCustom}) {
    const [open, setOpen] = useState(false);
    const [sel, setSel] = useState({startDate: toDate(range.start), endDate: toDate(range.end), key: 'selection'});
    const ref = useRef(null);

    useEffect(() => {
        if (!open) return;
        setSel({startDate: toDate(range.start), endDate: toDate(range.end), key: 'selection'});
        const onDoc = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
        const onKey = (e) => e.key === 'Escape' && setOpen(false);
        document.addEventListener('mousedown', onDoc);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onDoc);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    const fmt = (s) => toDate(s).toLocaleDateString(undefined, {month: 'short', day: 'numeric', ...(toDate(s).getFullYear() !== new Date().getFullYear() ? {year: 'numeric'} : {})});

    const current = PRESETS().find(p => p.key === preset);
    const dates = range.start === range.end ? fmt(range.start) : `${fmt(range.start)} – ${fmt(range.end)}`;

    return (
        <div className="rp-st-range" ref={ref}>
            <button type="button" className={`rp-st-range__btn ${open ? 'is-open' : ''}`} onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="dialog">
                <Icon name="calendar" size={15}/>
                <b>{current ? (current.days === 1 ? current.label : sprintf(__('Last %s', 'radio-player'), current.label.toLowerCase())) : __('Custom', 'radio-player')}</b>
                <span>{dates}</span>
                <Icon name="down" size={14}/>
            </button>
            {open && (
                <div className="rp-st-range__pop" role="dialog" aria-label={__('Date range', 'radio-player')}>
                    <div className="rp-st-range__presets" role="radiogroup" aria-label={__('Quick ranges', 'radio-player')}>
                        {PRESETS().map(p => (
                            <button key={p.key} type="button" role="radio" aria-checked={preset === p.key} className={preset === p.key ? 'is-on' : ''} onClick={() => {
                                onPreset(p.key);
                                setOpen(false);
                            }}>{p.days === 1 ? p.label : sprintf(__('Last %s', 'radio-player'), p.label.toLowerCase())}{preset === p.key && <Icon name="check" size={14} strokeWidth={2.4}/>}</button>
                        ))}
                        <span className={`rp-st-range__custom ${preset === 'custom' ? 'is-on' : ''}`}>{__('Custom range', 'radio-player')}{preset === 'custom' && <Icon name="check" size={14} strokeWidth={2.4}/>}</span>
                    </div>
                    <div className="rp-st-range__cal">
                        <DateRange ranges={[sel]} onChange={r => setSel(r.selection)} maxDate={new Date()} months={2} direction="horizontal" rangeColors={['#15803d']} moveRangeOnFirstSelection={false} showDateDisplay={false}/>
                        <div className="rp-st-range__foot">
                            <span>{`${fmt(ymd(sel.startDate))} – ${fmt(ymd(sel.endDate))}`}</span>
                            <span className="rp-st-grow"/>
                            <button type="button" className="rp-b-btn rp-b-btn--ghost rp-st-btn" onClick={() => setOpen(false)}>{__('Cancel', 'radio-player')}</button>
                            <button type="button" className="rp-b-btn rp-b-btn--primary rp-st-btn" onClick={() => {
                                onCustom({start: ymd(sel.startDate), end: ymd(sel.endDate)});
                                setOpen(false);
                            }}>{__('Apply', 'radio-player')}</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default function Statistics() {
    const isPro = !!radioPlayer.isPro;
    const [enabled, setEnabled] = useState(!!radioPlayer.settings.enableStats);

    const params = new URLSearchParams(window.location.search);
    const initialTab = LEGACY[params.get('tab')] || params.get('tab');
    const [tab, setTab] = useState(TABS().some(t => t.key === initialTab) ? initialTab : 'overview');
    const [songsView, setSongsView] = useState(params.get('tab') === 'history' ? 'log' : 'tracks');

    const saved = store.get('rp_stats_range', {preset: '30'});
    const [preset, setPreset] = useState(saved.preset || '30');
    const [range, setRange] = useState(saved.preset === 'custom' && saved.start ? {start: saved.start, end: saved.end} : presetRange(Number(saved.preset) || 30));
    const [compare, setCompare] = useState(store.get('rp_stats_compare', true));
    const [filters, setFilters] = useState({player: '', station: ''});

    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [station, setStation] = useState(null);
    const [proOpen, setProOpen] = useState(!isPro && tab !== 'songs');

    const live = isPro && enabled;
    const shown = live ? data : sampleReport(range.start, range.end);

    const goTo = (key) => {
        setTab(key);
        const url = new URL(window.location.href);
        url.searchParams.set('tab', key);
        window.history.replaceState({}, '', url);
    };

    const load = useCallback((quiet = false) => {
        if (!live) return;
        quiet || setLoading(true);
        setError('');
        wp.ajax.post('rp_stats_report', {start_date: range.start, end_date: range.end, player: filters.player, station: filters.station, nonce: radioPlayer.nonce})
            .done(setData)
            .fail(e => quiet || setError(typeof e === 'string' ? e : __('Could not load statistics. Please try again.', 'radio-player')))
            .always(() => setLoading(false));
    }, [live, range.start, range.end, filters.player, filters.station]);

    useEffect(() => load(), [load]);

    // Keep "Right now" fresh while the range includes today.
    useEffect(() => {
        if (!live || tab !== 'overview' || range.end !== ymd(new Date())) return;
        const t = setInterval(() => document.visibilityState === 'visible' && load(true), 60000);
        return () => clearInterval(t);
    }, [live, tab, range.end, load]);

    const choosePreset = (key) => {
        setPreset(key);
        setRange(presetRange(Number(key)));
        store.set('rp_stats_range', {preset: key});
    };
    const chooseCustom = (r) => {
        setPreset('custom');
        setRange(r);
        store.set('rp_stats_range', {preset: 'custom', ...r});
    };
    const toggleCompare = () => {
        setCompare(!compare);
        store.set('rp_stats_compare', !compare);
    };

    const players = statsPlayers();
    const stationOptions = players.filter(p => !filters.player || String(p.id) === filters.player)
        .flatMap(p => p.stations.map((s, i) => ({value: `${p.id}:${i}`, label: s.title, image: s.thumbnail, sub: players.length > 1 ? sprintf(__('Player: %s', 'radio-player'), p.title) : ''})));
    const stationUid = stationByKey(filters.station)?.uid || '';

    const current = TABS().find(t => t.key === tab) || TABS()[0];
    const gated = tab !== 'songs' && (!isPro || !enabled);
    const needsData = tab !== 'songs' && tab !== 'activity';

    const openHistory = (s) => {
        setStation(null);
        setFilters({player: s.player_id || '', station: s.key});
        setSongsView('log');
        goTo('songs');
    };

    return (
        <div className="rp-st">
            <header className="rp-st-top">
                <div className="rp-st-top__row">
                    <span className="rp-b-ico is-muted rp-page-ico" aria-hidden="true"><Icon name="chart" size={20}/></span>
                    <div className="rp-st-top__titles">
                        <h1>{__('Statistics', 'radio-player')}</h1>
                        <p>{__('How many people listen, when, and to what.', 'radio-player')}</p>
                    </div>
                    <span className="rp-st-grow"/>
                    <RangePicker preset={preset} range={range} onPreset={choosePreset} onCustom={chooseCustom}/>
                    <label className="rp-st-switch">
                        <input type="checkbox" checked={compare} onChange={toggleCompare}/>
                        <span aria-hidden="true"/>
                        {__('Compare', 'radio-player')}
                    </label>
                    <span className="rp-st-top__sep" aria-hidden="true"/>
                    <button type="button" className="rp-b-btn rp-b-btn--line rp-st-btn" onClick={() => live ? exportStatistics(range.start, range.end, 'all') : setProOpen(!isPro)} disabled={isPro && !enabled}>
                        <Icon name="download" size={14}/>{__('Export', 'radio-player')}
                    </button>
                </div>
            </header>

            <div className="rp-st-body">
                <nav className="rp-st-nav" aria-label={__('Reports', 'radio-player')}>
                    <div className="rp-st-nav__group">
                        <span className="rp-st-nav__label"><Icon name="grid" size={13}/><span>{__('Reports', 'radio-player')}</span></span>
                        {TABS().map(t => (
                            <button key={t.key} type="button" className={`rp-st-nav__item ${tab === t.key ? 'is-on' : ''}`} aria-current={tab === t.key ? 'page' : undefined} onClick={() => goTo(t.key)}>
                                <span className={`rp-set-ico ${tab === t.key ? 'is-green' : 'is-muted'}`}><Icon name={t.icon} size={15}/></span>
                                {t.label}
                            </button>
                        ))}
                    </div>
                    {players.length > 0 && (
                        <div className="rp-st-nav__group is-filters">
                            <span className="rp-st-nav__label"><Icon name="filter" size={13}/><span>{__('Filter', 'radio-player')}</span></span>
                            {players.length > 1 && (
                                <Combo label={__('Player', 'radio-player')} icon="player" value={filters.player} onChange={v => setFilters({player: v, station: ''})}
                                       options={players.map(p => ({value: String(p.id), label: p.title, sub: sprintf(_n('%d station', '%d stations', p.stations.length, 'radio-player'), p.stations.length)}))}
                                       allLabel={__('All players', 'radio-player')} allHint={__('No player filter', 'radio-player')} searchLabel={__('Search players…', 'radio-player')}
                                       countLabel={(n, total) => sprintf(_n('%1$d of %2$d player', '%1$d of %2$d players', total, 'radio-player'), n, total)}/>
                            )}
                            <Combo label={__('Station', 'radio-player')} icon="radio" value={filters.station} onChange={v => setFilters({...filters, station: v})}
                                   options={stationOptions}
                                   allLabel={__('All stations', 'radio-player')} allHint={__('No station filter', 'radio-player')} searchLabel={__('Search stations…', 'radio-player')}
                                   countLabel={(n, total) => sprintf(_n('%1$d of %2$d station', '%1$d of %2$d stations', total, 'radio-player'), n, total)}/>
                            {(filters.player || filters.station) && <button type="button" className="rp-st-link rp-st-nav__clear" onClick={() => setFilters({player: '', station: ''})}>{__('Clear filters', 'radio-player')}</button>}
                        </div>
                    )}
                    <span className="rp-st-grow"/>
                    <a className="rp-st-nav__settings" href={ADMIN('admin.php?page=radio-player-settings&tab=stats')}><Icon name="gear" size={16}/>{__('Settings', 'radio-player')}</a>
                </nav>

            <main className={`rp-st-main ${loading ? 'is-loading' : ''}`}>
                <header className="rp-st-head">
                    <span className="rp-st-head__ico" aria-hidden="true"><Icon name={current.icon} size={18}/></span>
                    <div className="rp-st-head__text">
                        <h2>{current.label}</h2>
                        <p>{current.tip}</p>
                    </div>
                </header>
                {!isPro && tab !== 'songs' && !proOpen && <ProBanner onOpen={() => setProOpen(true)}/>}
                {error && <Note icon="alert" tone="error">{error} <button type="button" className="rp-st-link" onClick={() => load()}>{__('Retry', 'radio-player')}</button></Note>}

                {tab === 'songs' ? (
                    <Songs range={range} stationUid={stationUid} view={songsView} setView={setSongsView}/>
                ) : (
                    <div className={`rp-st-view ${gated && (isPro || proOpen) ? 'is-gated' : ''}`} aria-hidden={gated && (isPro || proOpen) ? true : undefined}>
                        {gated && <span className="rp-st-sample">{__('Sample data', 'radio-player')}</span>}
                        {needsData && !shown ? (
                            <div className="rp-st-loading is-page"><span className="spinner is-active"/></div>
                        ) : (
                            <>
                                {tab === 'overview' && <Overview data={shown} compare={compare} goTo={goTo} openStation={r => live ? setStation(r.data) : setProOpen(!isPro)}/>}
                                {tab === 'audience' && <Audience data={shown} compare={compare}/>}
                                {tab === 'stations' && <Stations data={shown} compare={compare} openStation={s => live ? setStation(s) : setProOpen(!isPro)}/>}
                                {tab === 'activity' && <Activity range={range} filters={filters} sample={!live}/>}
                            </>
                        )}
                    </div>
                )}

                {isPro && !enabled && tab !== 'songs' && <TurnOn onEnabled={() => setEnabled(true)}/>}
            </main>
            </div>

            {station && live && <StationDrawer station={station} data={shown} compare={compare} onClose={() => setStation(null)} onHistory={openHistory}/>}
            {proOpen && !isPro && <ProModal onClose={() => setProOpen(false)}/>}
        </div>
    );
}
