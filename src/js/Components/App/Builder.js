/**
 * Player builder (3.0): top bar, step list, settings panel and live preview.
 */
import AppContext from "../../contexts/AppContext";
import Player from "../../player/Player";
import {base64Encode, removeIdParam, showProModal} from "../../includes/functions";
import Icon from "../Dashboard/Icon";
import {SECTIONS, Seg, Switch} from "./Builder/ui";
import StationsPanel from "./Builder/StationsPanel";
import DesignPanel from "./Builder/DesignPanel";
import FeaturesPanel from "./Builder/FeaturesPanel";
import BehaviorPanel, {autoplayStatus} from "./Builder/BehaviorPanel";
import SchedulePanel, {scheduleSummary} from "./Builder/SchedulePanel";
import PlaceDialog from "./Builder/PlaceDialog";
import {GROUPS} from "./Form/Features";
import {ALL_LAYOUTS, SKIN_LAYOUT} from "./Form/Design";

const {useContext, useState, useEffect, useRef} = React;
const {__, _n, sprintf} = wp.i18n;

import {getStyle} from "../../includes/styles";

const DOCS = 'https://softlabbd.com/docs-category/radio-player/';

function summaries(d) {
    const isPro = !!radioPlayer.isPro;
    const stations = d.stations || [];
    const local = stations.filter(s => s.source_type === 'local').length;
    const layout = (ALL_LAYOUTS().find(l => l.id === (d.layout || SKIN_LAYOUT[d.skin] || 'bar')) || {}).title;
    const items = GROUPS().flatMap(g => g.items);
    const on = items.filter(item => (d[item.key] === undefined ? !!item.def && (!item.pro || isPro) : !!d[item.key])).length;

    return {
        stations: !stations.length ? __('Add your first station', 'radio-player') : [sprintf(_n('%d station', '%d stations', stations.length, 'radio-player'), stations.length), local ? sprintf(_n('%d audio file', '%d audio files', local, 'radio-player'), local) : ''].filter(Boolean).join(' · '),
        schedule: scheduleSummary(d),
        design: [layout, getStyle(d.style).title, d.accent_adaptive ? __('Artwork accent', 'radio-player') : ''].filter(Boolean).join(' · '),
        features: sprintf(__('%1$d of %2$d turned on', 'radio-player'), on, items.length),
        behavior: [autoplayStatus(d).on ? __('Autoplays', 'radio-player') : __('No autoplay', 'radio-player'), d.fallback_title ? __('fallback set', 'radio-player') : ''].filter(Boolean).join(' · '),
    };
}

export default function Builder() {
    const {edit, editData, setEditData, updatePlayer, updating, isDirty, setEdit, players, resetChanges, refreshPlayers, pendingPlace, setPendingPlace} = useContext(AppContext);

    const sections = SECTIONS();
    const [tab, setTab] = useState('stations');
    const [visited, setVisited] = useState(['stations']);
    const [device, setDevice] = useState(editData.width_device || 'desktop');
    const [previewTheme, setPreviewTheme] = useState(null);
    const [placing, setPlacing] = useState(false);
    const [showPreview, setShowPreview] = useState(() => {
        try { return localStorage.getItem('radio_player_builder_preview') !== 'off'; } catch (e) { return true; }
    });

    const togglePreview = () => setShowPreview(on => {
        try { localStorage.setItem('radio_player_builder_preview', on ? 'off' : 'on'); } catch (e) {}
        return !on;
    });
    const panelRef = useRef(null);
    const fitRef = useRef(null);
    const titleRef = useRef(null);

    const saved = editData.id > 0;
    const record = (players || []).find(p => p.id == editData.id) || {};
    const isSticky = saved && String(radioPlayer.settings?.stickyPlayer || '') === String(editData.id);
    const placed = (record.locations || []).length > 0 || isSticky;
    const info = summaries(editData);

    // New player: nothing is saved until "Create player".
    const isNew = !saved;
    const hasStation = (editData.stations || []).some(s => s && s.stream);

    useEffect(() => setDevice(editData.width_device || 'desktop'), [editData.width_device]);

    // Shrink the preview player to fit the frame when the layout is wider than the preview column.
    useEffect(() => {
        const box = fitRef.current;
        if (!box || typeof ResizeObserver === 'undefined') return;

        let frame = 0;
        const fit = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
                const inner = box.firstElementChild;
                if (!inner) return;
                inner.style.zoom = 1;
                const player = inner.firstElementChild;
                const need = Math.max(inner.scrollWidth, player ? player.offsetWidth : 0);
                const have = box.clientWidth;
                inner.style.zoom = need > have + 1 ? Math.max(0.35, have / need) : 1;
            });
        };

        const ro = new ResizeObserver(fit);
        ro.observe(box);
        const mo = new MutationObserver(fit);
        mo.observe(box, {childList: true, subtree: true});
        fit();

        return () => {
            ro.disconnect();
            mo.disconnect();
            cancelAnimationFrame(frame);
        };
    }, [device, hasStation]);

    // Opened from the list's "Place it" / "Place on site…".
    useEffect(() => {
        if (pendingPlace && saved && editData.id == edit) {
            setPlacing(true);
            setPendingPlace(false);
        }
    }, [pendingPlace, saved, editData.id]);

    // Warn before leaving with unsaved changes.
    useEffect(() => {
        const handler = e => {
            if (!isDirty) return;
            e.preventDefault();
            e.returnValue = '';
        };
        window.addEventListener('beforeunload', handler);
        return () => window.removeEventListener('beforeunload', handler);
    }, [isDirty]);

    const go = key => {
        setTab(key);
        setVisited(v => (v.includes(key) ? v : [...v, key]));
        if (panelRef.current) panelRef.current.scrollTop = 0;
        window.scrollTo({top: 0, behavior: 'smooth'});
    };

    const idx = sections.findIndex(s => s.key === tab);
    const next = () => (idx < sections.length - 1 ? go(sections[idx + 1].key) : openPlace());
    const back = () => idx > 0 && go(sections[idx - 1].key);

    // Saving a new player creates it, then opens "Place on site".
    const save = () => {
        const first = (editData.stations || [])[0] || {};
        const title = (editData.title || '').trim() || first.title || __('Untitled player', 'radio-player');
        const data = {...editData, title};
        const creating = !saved;

        if (title !== editData.title) setEditData(d => ({...d, title}));

        return updatePlayer(data).done(() => creating && setPlacing(true));
    };

    const openPlace = () => {
        if (isNew && !hasStation) {
            go('stations');
            return;
        }
        if (!saved || isDirty) {
            Swal.fire({
                title: saved ? __('Save your changes first?', 'radio-player') : __('Save the player first', 'radio-player'),
                text: __('The player needs to be saved before you can put it on your site.', 'radio-player'),
                showCancelButton: true,
                confirmButtonText: __('Save and continue', 'radio-player'),
                cancelButtonText: __('Cancel', 'radio-player'),
                reverseButtons: true,
                customClass: {container: 'radio-player-swal no-icon'},
            }).then(r => {
                if (r.value) updatePlayer(editData).then(() => setPlacing(true));
            });
            return;
        }
        setPlacing(true);
    };

    const leave = () => {
        const exit = () => {
            removeIdParam();
            setEdit(null);
        };
        if (!isDirty) return exit();
        Swal.fire({
            title: __('Leave without saving?', 'radio-player'),
            text: __('Your latest changes to this player will be lost.', 'radio-player'),
            icon: 'warning',
            showCancelButton: true,
            showDenyButton: true,
            confirmButtonText: __('Save and leave', 'radio-player'),
            denyButtonText: __('Leave', 'radio-player'),
            cancelButtonText: __('Stay', 'radio-player'),
            customClass: {container: 'radio-player-swal'},
        }).then(r => {
            if (r.isConfirmed) updatePlayer(editData, true);
            else if (r.isDenied) exit();
        });
    };

    const preview = () => {
        if (!saved || isDirty) {
            updatePlayer(editData, false, true);
            return;
        }
        window.open(`${radioPlayer.site_url}?radio_player=${editData.id}&preview=1`);
    };

    const previewData = {playerType: 'shortcode', ...editData, ...(previewTheme ? {theme_mode: previewTheme} : {})};
    const firstStation = (editData.stations || [])[0];

    const panelProps = {step: idx + 1, total: sections.length, onBack: back, onNext: next, isNew, canCreate: hasStation && !updating, onCreate: save};

    return (
        <div className="rp-builder">
            <header className="rp-b-top">
                <button type="button" className="rp-b-iconbtn is-lg" onClick={leave} aria-label={__('Back to all players', 'radio-player')} title={__('Back to all players', 'radio-player')}>
                    <Icon name="back" size={18}/>
                </button>
                <span className="rp-b-top__sep"/>
                <div className="rp-b-top__title">
                    <label className="rp-b-top__name">
                        <input ref={titleRef} id="player-title" type="text" value={editData.title || ''} placeholder={__('Name this player', 'radio-player')}
                               style={{width: `${Math.min(40, Math.max(editData.title ? 10 : 17, (editData.title || '').length + 1))}ch`}}
                               onChange={e => setEditData(d => ({...d, title: e.target.value}))} aria-label={__('Player name', 'radio-player')}/>
                        <Icon name="edit" size={14}/>
                    </label>
                </div>
                {isNew ? (
                    <span className="rp-b-top__draft"><i/>{__('New player · not created yet', 'radio-player')}</span>
                ) : (
                    <label className={`rp-b-top__status ${editData.status !== false ? 'is-on' : ''}`} title={__('Turn the player on or off on your site', 'radio-player')}>
                        <Switch checked={editData.status !== false} label={__('Player on', 'radio-player')} onChange={() => setEditData(d => ({...d, status: d.status === false}))}/>
                        <span>{editData.status !== false ? __('Live on site', 'radio-player') : __('Turned off', 'radio-player')}</span>
                    </label>
                )}

                <div className="rp-b-grow"/>

                {isNew ? null : isDirty
                    ? <span className="rp-b-save is-dirty"><i/>{__('Unsaved changes', 'radio-player')}</span>
                    : saved && <span className="rp-b-save is-saved"><Icon name="check" size={15} strokeWidth={2.6}/>{__('All changes saved', 'radio-player')}</span>}

                {!showPreview && (
                    <button type="button" className="rp-b-btn rp-b-btn--line rp-b-top__show" onClick={togglePreview} aria-expanded="false" aria-controls="rp-b-preview">
                        <Icon name="eye" size={16}/>{__('Show preview', 'radio-player')}
                    </button>
                )}

                <button type="button" className="rp-b-iconbtn is-lg" onClick={resetChanges} disabled={!isDirty || !saved} aria-label={__('Undo changes', 'radio-player')} title={__('Undo changes since the last save', 'radio-player')}>
                    <Icon name="undo" size={17}/>
                </button>
                {!isNew && <button type="button" className="rp-b-btn rp-b-btn--line" onClick={preview}><Icon name="external" size={16}/>{__('Preview', 'radio-player')}</button>}
                <button type="button" className="rp-b-btn rp-b-btn--primary" onClick={save} disabled={updating || (isNew ? !hasStation : !isDirty)}
                        title={isNew && !hasStation ? __('Add a station first', 'radio-player') : undefined}>
                    {updating ? <span className="rp-b-spinner is-light"/> : <Icon name="check" size={16} strokeWidth={2.6}/>}
                    {updating ? __('Saving…', 'radio-player') : isNew ? __('Create player', 'radio-player') : (isDirty ? __('Save changes', 'radio-player') : __('Saved', 'radio-player'))}
                </button>
            </header>

            <div className={`rp-b-main ${showPreview ? '' : 'is-nopreview'}`}>
                <nav className="rp-b-nav" aria-label={__('Player settings', 'radio-player')}>
                    <div className="rp-b-nav__label">{__('Build your player', 'radio-player')}</div>
                    {sections.map(s => {
                        const on = s.key === tab;
                        const done = !on && visited.includes(s.key) && sections.findIndex(x => x.key === s.key) < sections.findIndex(x => x.key === tab);
                        return (
                            <button key={s.key} type="button" className={`rp-b-nav__item ${on ? 'is-on' : ''}`} onClick={() => go(s.key)} aria-current={on ? 'step' : undefined}>
                                <span className={`rp-b-ico ${on ? 'is-green' : 'is-muted'}`}><Icon name={s.icon} size={19}/></span>
                                <span className="rp-b-nav__text"><b>{s.label}</b><small>{info[s.key]}</small></span>
                                {done && <span className="rp-b-nav__done"><Icon name="check" size={12} strokeWidth={3.2}/></span>}
                            </button>
                        );
                    })}
                    <span className="rp-b-nav__sep"/>
                    <button type="button" className="rp-b-nav__item" onClick={openPlace}>
                        <span className="rp-b-ico is-solid"><Icon name="send" size={18}/></span>
                        <span className="rp-b-nav__text">
                            <b>{__('Place on site', 'radio-player')}</b>
                            <small className={placed || isNew ? '' : 'is-amber'}>{!saved ? __('Opens after you create the player', 'radio-player') : placed
                                ? [record.locations?.length ? sprintf(_n('On %d page', 'On %d pages', record.locations.length, 'radio-player'), record.locations.length) : '', isSticky ? __('every page', 'radio-player') : ''].filter(Boolean).join(' · ')
                                : __('Not on your site yet', 'radio-player')}</small>
                        </span>
                        {saved && !placed && <i className="rp-b-nav__dot"/>}
                    </button>
                    {isNew && hasStation && (
                        <div className="rp-b-nav__ready">
                            <b>{__('Ready when you are', 'radio-player')}</b>
                            {__('One working station is enough. “Create player” saves it and opens Place on site. Look, Features and the rest can wait.', 'radio-player')}
                        </div>
                    )}
                    <div className="rp-b-grow"/>
                    <a className="rp-b-nav__guide" href={DOCS} target="_blank" rel="noreferrer"><Icon name="bookOpen" size={18}/>{__('Read the builder guide', 'radio-player')}</a>
                </nav>

                <section className="rp-b-panel" ref={panelRef}>
                    <div className="rp-b-panel__inner">
                        {tab === 'stations' && <StationsPanel {...panelProps}/>}
                        {tab === 'schedule' && <SchedulePanel {...panelProps}/>}
                        {tab === 'design' && <DesignPanel {...panelProps}/>}
                        {tab === 'features' && <FeaturesPanel {...panelProps}/>}
                        {tab === 'behavior' && <BehaviorPanel {...panelProps}/>}
                    </div>
                </section>

                <aside className="rp-b-preview" id="rp-b-preview">
                    <div className="rp-b-preview__bar">
                        <span className="rp-b-preview__eye"><Icon name="eye" size={18}/><i/></span>
                        <div className="rp-b-preview__titles">
                            <b>{__('Live preview', 'radio-player')}</b>
                            <small>{!hasStation ? __('Appears after the stream check', 'radio-player') : firstStation?.title ? sprintf(__('First station: %s', 'radio-player'), firstStation.title) : __('Updates as you make changes', 'radio-player')}</small>
                        </div>
                        <Seg value={device} onChange={setDevice} label={__('Preview device', 'radio-player')} options={[
                            {value: 'desktop', icon: 'monitor', title: __('Desktop', 'radio-player')},
                            {value: 'mobile', icon: 'phone', title: __('Mobile', 'radio-player')},
                        ]}/>
                        <Seg value={previewTheme || (editData.theme_mode === 'dark' ? 'dark' : 'light')} onChange={setPreviewTheme} label={__('Preview theme', 'radio-player')} options={[
                            {value: 'light', icon: 'sun', title: __('Preview in light', 'radio-player')},
                            {value: 'dark', icon: 'moon', title: __('Preview in dark', 'radio-player')},
                        ]}/>
                        <button type="button" className="rp-b-iconbtn" onClick={preview} aria-label={__('Open preview in a new tab', 'radio-player')} title={__('Open preview in a new tab', 'radio-player')}><Icon name="popup" size={15}/></button>
                        <button type="button" className="rp-b-iconbtn" onClick={togglePreview} aria-expanded="true" aria-controls="rp-b-preview" aria-label={__('Hide preview', 'radio-player')} title={__('Hide preview', 'radio-player')}><Icon name="panelHide" size={16}/></button>
                    </div>

                    <div className="rp-b-preview__stage">
                        <div className={`rp-b-browser device-${device}`}>
                            <div className="rp-b-browser__bar"><i/><i/><i/><span>{(radioPlayer.site_url || '').replace(/^https?:\/\//, '')}</span></div>
                            <div className={`rp-b-browser__page ${(['win11', 'macos', 'lockscreen'].includes(editData.layout) || editData.style === 'glass') ? `is-wallpaper is-wall-${editData.layout}` : ''}`}>
                                {hasStation ? (
                                    <div className="rp-b-browser__player" ref={fitRef}>
                                        <div className="radio_player" data-player-type="shortcode" data-data={base64Encode(JSON.stringify(previewData))}>
                                            <Player data={previewData} previewDevice={device}/>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="rp-b-preview__empty">
                                        <div className="rp-b-preview__ghost"><i/><i/><i/><i/></div>
                                        <p>{__('Your player shows up here, playing your station, as soon as the stream is checked.', 'radio-player')}</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </aside>
            </div>

            {placing && saved && (
                <PlaceDialog player={editData} locations={record.locations || []}
                             onClose={() => setPlacing(false)}
                             onPlaced={() => refreshPlayers && refreshPlayers()}/>
            )}
        </div>
    );
}
