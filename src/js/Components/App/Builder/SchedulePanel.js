/**
 * Builder › Schedule: when the player shows, and the programs on each station (PRO).
 *
 * Saved on the player config:
 *   displaySchedule  'always' | 'onair' | 'custom'   (2.x values daily/weekly/monthly still work on the server)
 *   offAirMode       'card' | 'hide' | 'play'
 *   customDays       [1..7] (Monday = 1), customHours [{start, end}]
 *   stations[i].programs  [{id, title, host, image, desc, color, days, start, end}]
 */
import AppContext from "../../../contexts/AppContext";
import {showProModal} from "../../../includes/functions";
import Icon from "../../Dashboard/Icon";
import {PanelHead, PanelFoot, Seg, ProBadge} from "./ui";
import {programState, programsOn, playerVisibility, toMin, zonedNow, DAY_SHORT, DAY_NAMES, whenLabel, durationLabel, tzName} from "../../../player/core/schedule";

const {useContext, useState, useEffect, useRef} = React;
const {__, _n, sprintf} = wp.i18n;

const COLORS = ['#8b5cf6', '#f59e0b', '#0ea5e9', '#22c55e', '#ec4899', '#64748b'];
const uid = () => 'pr_' + Math.random().toString(36).slice(2, 9);
const tz = () => radioPlayer.timezone || '';

/** Show the station's day label, e.g. "Mon – Fri", "Every day", "Mon, Wed". */
function daysLabel(days = []) {
    const d = [...days].map(Number).sort();
    if (d.length === 7) return __('Every day', 'radio-player');
    if (d.join() === '1,2,3,4,5') return `${DAY_SHORT()[0]} – ${DAY_SHORT()[4]}`;
    if (d.join() === '6,7') return __('Weekends', 'radio-player');
    return d.map(x => DAY_SHORT()[x - 1]).join(', ');
}

function DayPicker({value = [], onChange, size = 'md'}) {
    return (
        <div className={`rp-b-days is-${size}`} role="group" aria-label={__('Days', 'radio-player')}>
            {DAY_SHORT().map((d, i) => {
                const on = value.map(Number).includes(i + 1);
                return (
                    <button key={d} type="button" aria-pressed={on} className={on ? 'is-on' : ''} title={DAY_NAMES()[i]}
                            onClick={() => onChange(on ? value.filter(x => Number(x) !== i + 1) : [...value, i + 1].sort())}>{d.slice(0, size === 'sm' ? 1 : 3)}</button>
                );
            })}
        </div>
    );
}

/* ---------------- Program editor (side panel) ---------------- */

function ProgramEditor({program, programs, onSave, onDelete, onClose}) {
    const [p, setP] = useState(() => ({color: COLORS[0], days: [1, 2, 3, 4, 5], start: '09:00', end: '10:00', ...program}));
    const ref = useRef(null);
    const set = patch => setP(v => ({...v, ...patch}));

    useEffect(() => {
        const prev = document.activeElement;
        ref.current?.querySelector('input')?.focus();
        const onKey = e => e.key === 'Escape' && onClose();
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('keydown', onKey);
            prev && prev.focus && prev.focus();
        };
    }, []);

    // Clashes with other programs on the same days.
    const clashes = [];
    (p.days || []).forEach(d => {
        const s = toMin(p.start);
        let e = toMin(p.end);
        if (e <= s) e += 1440;
        programsOn(programs.filter(x => x.id !== p.id), d).forEach(o => {
            const os = toMin(o.start);
            let oe = toMin(o.end);
            if (oe <= os) oe += 1440;
            if (s < oe && os < e && !clashes.find(c => c.id === o.id)) clashes.push({...o, day: d});
        });
    });

    const pick = () => {
        const frame = wp.media({title: __('Program image', 'radio-player'), library: {type: 'image'}, button: {text: __('Select', 'radio-player')}, multiple: false});
        frame.on('select', () => {
            const f = frame.state().get('selection').first().toJSON();
            set({image: f.sizes?.medium?.url || f.url});
        });
        frame.open();
    };

    const valid = (p.title || '').trim() && (p.days || []).length && p.start && p.end && p.start !== p.end;
    const hours = (() => {
        let m = toMin(p.end) - toMin(p.start);
        if (m <= 0) m += 1440;
        return durationLabel(m);
    })();

    return (
        <div className="rp-b-modal is-drawer" role="presentation" onMouseDown={e => e.target === e.currentTarget && onClose()}>
            <div className="rp-b-drawer" role="dialog" aria-modal="true" aria-labelledby="rp-b-prog-title" ref={ref}>
                <header className="rp-b-drawer__head">
                    <span className="rp-b-ico is-muted"><Icon name="mic" size={18}/></span>
                    <div><h2 id="rp-b-prog-title">{program.id ? __('Edit program', 'radio-player') : __('Add a program', 'radio-player')}</h2><small>{program.stationTitle}</small></div>
                    <button type="button" className="rp-b-iconbtn" onClick={onClose} aria-label={__('Close', 'radio-player')}><Icon name="close" size={16}/></button>
                </header>

                <div className="rp-b-drawer__body">
                    <div className="rp-b-prog-top">
                        <button type="button" className="rp-b-prog-img" onClick={pick} aria-label={__('Choose an image', 'radio-player')} data-tip={__('Choose an image', 'radio-player')}>
                            {p.image ? <img src={p.image} alt=""/> : <Icon name="image" size={22}/>}
                            <span><Icon name="upload" size={12}/></span>
                        </button>
                        <div className="rp-b-prog-names">
                            <div className="rp-b-field">
                                <label className="rp-b-label" htmlFor="rp-prog-title">{__('Program name', 'radio-player')}</label>
                                <div className="rp-b-input"><input id="rp-prog-title" type="text" value={p.title || ''} placeholder={__('e.g. Morning Show', 'radio-player')} onChange={e => set({title: e.target.value})}/></div>
                            </div>
                            <div className="rp-b-field">
                                <label className="rp-b-label" htmlFor="rp-prog-host">{__('Host or subtitle', 'radio-player')} <em>{__('optional', 'radio-player')}</em></label>
                                <div className="rp-b-input"><input id="rp-prog-host" type="text" value={p.host || ''} placeholder={__('e.g. with DJ Sam', 'radio-player')} onChange={e => set({host: e.target.value})}/></div>
                            </div>
                        </div>
                    </div>

                    <div className="rp-b-field">
                        <span className="rp-b-label">{__('Days', 'radio-player')}</span>
                        <DayPicker value={p.days || []} onChange={days => set({days})}/>
                    </div>

                    <div className="rp-b-grid-2">
                        <div className="rp-b-field">
                            <label className="rp-b-label" htmlFor="rp-prog-start">{__('Starts', 'radio-player')}</label>
                            <div className="rp-b-input"><Icon name="clock" size={15}/><input id="rp-prog-start" type="time" value={p.start} onChange={e => set({start: e.target.value})}/></div>
                        </div>
                        <div className="rp-b-field">
                            <label className="rp-b-label" htmlFor="rp-prog-end">{__('Ends', 'radio-player')}</label>
                            <div className="rp-b-input"><Icon name="clock" size={15}/><input id="rp-prog-end" type="time" value={p.end} onChange={e => set({end: e.target.value})}/></div>
                        </div>
                    </div>

                    {clashes.length ? (
                        <div className="rp-b-note is-warn"><Icon name="alert" size={15}/>
                            <span><b>{__('Overlaps another program', 'radio-player')}</b> {clashes.map(c => `${c.title} (${DAY_SHORT()[c.day - 1]} ${c.start}–${c.end})`).join(', ')}</span>
                        </div>
                    ) : (p.days || []).length > 0 && (
                        <div className="rp-b-note is-ok"><Icon name="check" size={15} strokeWidth={2.6}/>
                            <span>{sprintf(__('%1$s, %2$s. No clashes.', 'radio-player'), hours, daysLabel(p.days))}{toMin(p.end) <= toMin(p.start) ? ' ' + __('Runs past midnight.', 'radio-player') : ''}</span>
                        </div>
                    )}

                    <div className="rp-b-field">
                        <label className="rp-b-label" htmlFor="rp-prog-desc">{__('Description', 'radio-player')} <em>{__('optional', 'radio-player')}</em></label>
                        <div className="rp-b-input is-area"><textarea id="rp-prog-desc" rows={3} value={p.desc || ''} onChange={e => set({desc: e.target.value})}/></div>
                    </div>

                    <div className="rp-b-field">
                        <span className="rp-b-label">{__('Colour', 'radio-player')}</span>
                        <div className="rp-b-swatches" role="radiogroup" aria-label={__('Colour', 'radio-player')}>
                            {COLORS.map(c => <button key={c} type="button" role="radio" aria-checked={p.color === c} className={p.color === c ? 'is-on' : ''} style={{'--sw': c}} onClick={() => set({color: c})} aria-label={c}/>)}
                        </div>
                    </div>
                </div>

                <footer className="rp-b-drawer__foot">
                    {program.id && <button type="button" className="rp-b-link is-danger" onClick={() => onDelete(p)}><Icon name="trash" size={15}/>{__('Delete', 'radio-player')}</button>}
                    <span className="rp-b-grow"/>
                    <button type="button" className="rp-b-btn rp-b-btn--line" onClick={onClose}>{__('Cancel', 'radio-player')}</button>
                    <button type="button" className="rp-b-btn rp-b-btn--primary" disabled={!valid} onClick={() => onSave({...p, id: p.id || uid(), title: p.title.trim()})}>
                        <Icon name="check" size={15} strokeWidth={2.6}/>{__('Save program', 'radio-player')}
                    </button>
                </footer>
            </div>
        </div>
    );
}

/* ---------------- Panel ---------------- */

export function scheduleSummary(d) {
    const count = (d.stations || []).reduce((n, s) => n + ((s.programs || []).length), 0);
    const mode = {onair: __('While on air', 'radio-player'), custom: __('Custom hours', 'radio-player')}[d.displaySchedule] || __('Always shown', 'radio-player');
    return [mode, count ? sprintf(_n('%d program', '%d programs', count, 'radio-player'), count) : __('no programs', 'radio-player')].join(' · ');
}

export default function SchedulePanel({step, total, onBack, onNext}) {
    const isPro = !!radioPlayer.isPro;
    const {editData, setEditData} = useContext(AppContext);
    const set = patch => setEditData(data => ({...data, ...patch}));
    const stations = editData.stations || [];

    const [si, setSi] = useState(() => Math.max(0, stations.findIndex(s => (s.programs || []).length)));
    const station = stations[si] || {};
    const programs = station.programs || [];
    const today = zonedNow(tz()).day;
    const [day, setDay] = useState(today);
    const [editing, setEditing] = useState(null);

    const legacy = ['daily', 'weekly', 'monthly'].includes(editData.displaySchedule);
    const mode = legacy ? 'custom' : (editData.displaySchedule || 'always');
    const offAirMode = editData.offAirMode || 'card';
    const customDays = editData.customDays || [1, 2, 3, 4, 5, 6, 7];
    const customHours = editData.customHours || [{start: '09:00', end: '17:00'}];

    const setPrograms = list => setEditData(data => ({
        ...data,
        stations: (data.stations || []).map((s, i) => (i === si ? {...s, programs: list} : s)),
    }));

    const guard = fn => (...args) => {
        if (!isPro) return showProModal(__('Upgrade to PRO to add program schedules.', 'radio-player'));
        fn(...args);
    };

    const setMode = guard(v => set({displaySchedule: v, ...(v === 'custom' && !editData.customHours ? {customHours, customDays} : {})}));

    // Status line: what visitors see right now.
    const vis = playerVisibility({...editData, displaySchedule: mode, tz: tz()});
    const live = programState(programs, tz());
    let status;
    if (mode === 'always') status = live.current ? sprintf(__('Always shown · %1$s is on air until %2$s', 'radio-player'), live.current.title, live.current.end) : __('Always shown, whatever the time.', 'radio-player');
    else if (mode === 'onair' && !stations.some(s => (s.programs || []).length)) status = __('Add a program below. Until then the player is always shown.', 'radio-player');
    else if (vis.visible) status = live.current ? sprintf(__('Shown now · %1$s until %2$s', 'radio-player'), live.current.title, live.current.end) : __('Shown now', 'radio-player');
    else status = sprintf(__('Not shown right now · %s', 'radio-player'), {card: __('visitors see the off-air card', 'radio-player'), hide: __('the player is hidden', 'radio-player'), play: __('the player shows “Off air”', 'radio-player')}[offAirMode]);

    const list = programsOn(programs, day);
    const counts = DAY_SHORT().map((_, i) => programsOn(programs, i + 1).length);

    const copyTo = (target) => {
        if (!target) return;
        const days = {weekdays: [1, 2, 3, 4, 5], weekend: [6, 7], all: [1, 2, 3, 4, 5, 6, 7]}[target] || [parseInt(target, 10)];
        setPrograms(programs.map(p => (programsOn([p], day).length ? {...p, days: [...new Set([...(p.days || []).map(Number), ...days])].sort()} : p)));
    };

    const save = p => {
        setPrograms(programs.some(x => x.id === p.id) ? programs.map(x => (x.id === p.id ? p : x)) : [...programs, p]);
        setEditing(null);
        if (!programsOn([p], day).length && p.days?.length) setDay(p.days[0]);
    };

    const remove = p => {
        Swal.fire({
            title: sprintf(__('Delete “%s”?', 'radio-player'), p.title),
            text: __('It will be removed from every day it runs.', 'radio-player'),
            showCancelButton: true, confirmButtonText: __('Delete', 'radio-player'), reverseButtons: true,
            customClass: {container: 'radio-player-swal no-icon'},
        }).then(r => {
            if (!r.value) return;
            setPrograms(programs.filter(x => x.id !== p.id));
            setEditing(null);
        });
    };

    const removeFromDay = p => {
        const days = (p.days || []).map(Number).filter(d => d !== day);
        setPrograms(days.length ? programs.map(x => (x.id === p.id ? {...x, days} : x)) : programs.filter(x => x.id !== p.id));
    };

    return (
        <>
            <PanelHead icon="clock" step={step} total={total} title={__('Schedule', 'radio-player')}
                       desc={__('Your programs, and when the player appears on your site.', 'radio-player')}/>

            {/* When the player shows */}
            <div className="rp-b-showcard">
                <div className="rp-b-showcard__row">
                    <span className="rp-b-showcard__text">
                        <b>{__('Show the player', 'radio-player')}{!isPro && <ProBadge/>}</b>
                        <small>{{always: __('All the time', 'radio-player'), onair: __('Only while a program is on air', 'radio-player'), custom: __('Only during the hours below', 'radio-player')}[mode]}</small>
                    </span>
                    <Seg value={mode} label={__('Show the player', 'radio-player')} onChange={v => (v === 'always' ? set({displaySchedule: 'always'}) : setMode(v))} options={[
                        {value: 'always', icon: 'globe', label: __('Always', 'radio-player')},
                        {value: 'onair', icon: 'mic', label: __('On air', 'radio-player')},
                        {value: 'custom', icon: 'clock', label: __('Custom hours', 'radio-player')},
                    ]}/>
                </div>

                {mode === 'custom' && (
                    <div className="rp-b-showcard__row is-stack">
                        {legacy && <div className="rp-b-note"><Icon name="info" size={15}/><span>{__('This player uses the schedule from version 2. Changing the hours here replaces it.', 'radio-player')}</span></div>}
                        <DayPicker value={customDays} size="sm" onChange={v => set({displaySchedule: 'custom', customDays: v})}/>
                        <div className="rp-b-hours">
                            {customHours.map((h, i) => (
                                <span key={i} className="rp-b-hours__slot">
                                    <input type="time" value={h.start} aria-label={__('From', 'radio-player')} onChange={e => set({displaySchedule: 'custom', customHours: customHours.map((x, j) => (j === i ? {...x, start: e.target.value} : x))})}/>
                                    <span>–</span>
                                    <input type="time" value={h.end} aria-label={__('To', 'radio-player')} onChange={e => set({displaySchedule: 'custom', customHours: customHours.map((x, j) => (j === i ? {...x, end: e.target.value} : x))})}/>
                                    {customHours.length > 1 && <button type="button" aria-label={__('Remove these hours', 'radio-player')} onClick={() => set({customHours: customHours.filter((_, j) => j !== i)})}><Icon name="close" size={12}/></button>}
                                </span>
                            ))}
                            <button type="button" className="rp-b-link" onClick={() => set({displaySchedule: 'custom', customHours: [...customHours, {start: '18:00', end: '22:00'}]})}><Icon name="plus" size={13}/>{__('Add', 'radio-player')}</button>
                        </div>
                    </div>
                )}

                {mode !== 'always' && (
                    <div className="rp-b-showcard__row">
                        <span className="rp-b-showcard__text">
                            <b>{mode === 'custom' ? __('Outside these hours', 'radio-player') : __('When nothing is on air', 'radio-player')}</b>
                            <small>{{card: __('Next program and a countdown', 'radio-player'), hide: __('The player disappears from the page', 'radio-player'), play: __('Marked “Off air”, the stream still plays', 'radio-player')}[offAirMode]}</small>
                        </span>
                        <label className="rp-b-nsel">
                            <Icon name={{card: 'moon', hide: 'eye', play: 'radio'}[offAirMode]} size={15}/>
                            <select value={offAirMode} onChange={e => set({offAirMode: e.target.value})} aria-label={__('When nothing is on air', 'radio-player')}>
                                <option value="card">{__('Show off-air card', 'radio-player')}</option>
                                <option value="hide">{__('Hide the player', 'radio-player')}</option>
                                <option value="play">{__('Keep the player', 'radio-player')}</option>
                            </select>
                        </label>
                    </div>
                )}
            </div>

            <div className={`rp-b-note ${vis.visible ? 'is-ok' : ''}`}>
                <Icon name={vis.visible ? 'check' : 'moon'} size={15} strokeWidth={vis.visible ? 2.6 : 2}/><span>{status}</span>
            </div>

            {/* Programs */}
            <div className="rp-b-progs__head">
                <b>{__('Programs', 'radio-player')}</b>
                <span className="rp-b-progs__tz"><Icon name="globe" size={14}/>{sprintf(__('Times in %s (site time zone)', 'radio-player'), tzName(tz()))}</span>
            </div>

            {stations.length > 1 && (
                <div className="rp-b-stpick" role="tablist" aria-label={__('Station', 'radio-player')}>
                    {stations.map((s, i) => {
                        const n = (s.programs || []).length;
                        return (
                            <button key={s.uid || i} type="button" role="tab" aria-selected={si === i} className={si === i ? 'is-on' : ''} onClick={() => setSi(i)}>
                                {s.thumbnail ? <img src={s.thumbnail} alt=""/> : <span className="rp-b-stpick__ph"><Icon name="radio" size={14}/></span>}
                                <span><b>{s.title || sprintf(__('Station %d', 'radio-player'), i + 1)}</b><small>{n ? sprintf(_n('%d program', '%d programs', n, 'radio-player'), n) : __('No schedule · 24/7', 'radio-player')}</small></span>
                            </button>
                        );
                    })}
                </div>
            )}

            <div className="rp-b-daytabs" role="tablist" aria-label={__('Day', 'radio-player')}>
                {DAY_SHORT().map((d, i) => (
                    <button key={d} type="button" role="tab" aria-selected={day === i + 1} className={`${day === i + 1 ? 'is-on' : ''} ${today === i + 1 ? 'is-today' : ''}`} onClick={() => setDay(i + 1)}>
                        <b>{d}</b><small>{counts[i] ? sprintf(_n('%d show', '%d shows', counts[i], 'radio-player'), counts[i]) : '—'}</small>
                    </button>
                ))}
            </div>

            <div className="rp-b-progs">
                {!list.length && (
                    <div className="rp-b-empty">
                        <Icon name="mic" size={22}/>
                        <p>{programs.length ? sprintf(__('Nothing on %s yet.', 'radio-player'), DAY_NAMES()[day - 1]) : sprintf(__('No programs on %s yet. Add your first show.', 'radio-player'), station.title || __('this station', 'radio-player'))}</p>
                    </div>
                )}
                {list.map(p => {
                    const isLive = day === today && live.current === p;
                    return (
                        <div key={p.id} className={`rp-b-prog ${isLive ? 'is-live' : ''}`}>
                            <span className="rp-b-prog__bar" style={{background: p.color || COLORS[0]}}/>
                            <button type="button" className="rp-b-prog__main" onClick={() => setEditing({...p, stationTitle: station.title})} aria-label={sprintf(__('Edit %s', 'radio-player'), p.title)}>
                                <span className="rp-b-prog__time"><b>{p.start}</b><small>{sprintf(__('to %s', 'radio-player'), p.end)}{toMin(p.end) <= toMin(p.start) ? ' +1' : ''}</small></span>
                                {p.image ? <img src={p.image} alt="" className="rp-b-prog__img"/> : <span className="rp-b-prog__img is-empty"><Icon name="mic" size={16}/></span>}
                                <span className="rp-b-prog__name"><b>{p.title}{isLive && <span className="rp-b-onair"><i/>{__('On air', 'radio-player')}</span>}</b><small>{p.host}</small></span>
                                <span className="rp-b-prog__days">{daysLabel(p.days)}</span>
                            </button>
                            <button type="button" className="rp-b-iconbtn" onClick={() => removeFromDay(p)} aria-label={sprintf(__('Remove %1$s from %2$s', 'radio-player'), p.title, DAY_NAMES()[day - 1])} data-tip={sprintf(__('Remove from %s', 'radio-player'), DAY_NAMES()[day - 1])}><Icon name="close" size={15}/></button>
                        </div>
                    );
                })}
            </div>

            <div className="rp-b-progs__tools">
                <button type="button" className="rp-b-btn rp-b-btn--primary rp-b-btn--sm" onClick={guard(() => setEditing({days: [day], stationTitle: station.title}))}><Icon name="plus" size={15}/>{__('Add program', 'radio-player')}</button>
                {list.length > 0 && (
                    <label className="rp-b-nsel is-sm">
                        <Icon name="copy" size={14}/>
                        <select value="" onChange={e => copyTo(e.target.value)} aria-label={sprintf(__('Copy %s to', 'radio-player'), DAY_NAMES()[day - 1])}>
                            <option value="">{sprintf(__('Copy %s to…', 'radio-player'), DAY_NAMES()[day - 1])}</option>
                            <option value="weekdays">{__('All weekdays', 'radio-player')}</option>
                            <option value="weekend">{__('The weekend', 'radio-player')}</option>
                            <option value="all">{__('Every day', 'radio-player')}</option>
                            {DAY_NAMES().map((d, i) => i + 1 !== day && <option key={d} value={i + 1}>{d}</option>)}
                        </select>
                    </label>
                )}
            </div>

            <PanelFoot back={__('Behavior', 'radio-player')} onBack={onBack} next={__('Place on site', 'radio-player')} onNext={onNext}/>

            {editing && <ProgramEditor program={editing} programs={programs} onSave={save} onDelete={remove} onClose={() => setEditing(null)}/>}
        </>
    );
}
