/**
 * Builder › Behavior: playback, fallback song info and labels.
 */
import AppContext from "../../../contexts/AppContext";
import {showProModal} from "../../../includes/functions";
import Icon from "../../Dashboard/Icon";
import {PanelHead, PanelFoot, Switch, ProBadge} from "./ui";

const {useContext} = React;
const {__} = wp.i18n;

function Card({icon, title, desc, right, children}) {
    return (
        <div className="rp-b-card">
            <div className="rp-b-card__row">
                <span className="rp-b-ico is-sky"><Icon name={icon} size={19}/></span>
                <span className="rp-b-card__text"><b>{title}</b><small>{desc}</small></span>
                {right}
            </div>
            {children}
        </div>
    );
}

export function autoplayStatus(d) {
    const s = radioPlayer.settings || {};
    const sticky = String(s.stickyPlayer || '') === String(d.id);
    if (!s.autoplay) return {state: 'off', on: false, label: __('Autoplay is off for the site', 'radio-player')};
    if (s.autoplayTarget === 'any') return {state: 'on', on: true, label: __('Starts automatically when it’s the first player on a page', 'radio-player')};
    if (s.autoplayTarget === 'sticky') {
        return sticky
            ? {state: 'on', on: true, label: __('Starts automatically as the sticky player', 'radio-player')}
            : {state: 'other', on: false, label: __('The sticky player autoplays', 'radio-player')};
    }
    return String(s.autoplayPlayer) === String(d.id)
        ? {state: 'on', on: true, label: __('This player starts automatically', 'radio-player')}
        : {state: 'other', on: false, label: __('Another player is set to autoplay', 'radio-player')};
}

export default function BehaviorPanel({step, total, onBack, onNext}) {
    const isPro = !!radioPlayer.isPro;
    const {editData, setEditData} = useContext(AppContext);
    const set = patch => setEditData(data => ({...data, ...patch}));

    const {
        fallback_title = '',
        fallback_artist = '',
        player_text = __('Listen Live', 'radio-player'),
        show_progressbar = true,
        startOnAir = true,
        show_schedule = true,
    } = editData;
    const hasPrograms = (editData.stations || []).some(st => (st.programs || []).length);

    const auto = autoplayStatus(editData);

    return (
        <>
            <PanelHead icon="sliders" tone="sky" step={step} total={total}
                       title={__('Behavior', 'radio-player')}
                       desc={__('How the player starts, and what it shows when the stream sends no song info.', 'radio-player')}/>

            <div className="rp-b-subhead"><b>{__('Playback', 'radio-player')}</b><span>{__('What happens when the page loads', 'radio-player')}</span></div>

            <Card icon="play" title={<>{__('Autoplay', 'radio-player')}{!isPro && <ProBadge/>}</>}
                  desc={<span className="rp-b-autoplay">
                      <span className={`rp-b-autoplay__state is-${auto.state}`}><span className="rp-b-dot"/>{auto.label}</span>
                      <span>{__('Set for the whole site in Settings.', 'radio-player')}</span>
                  </span>}
                  right={<a className="rp-b-btn rp-b-btn--line rp-b-btn--sm" href={`${radioPlayer.admin_url}admin.php?page=radio-player-settings&tab=playback`}><Icon name="gear" size={15}/>{__('Open Settings', 'radio-player')}</a>}/>

            <Card icon="bars" title={__('Progress bar for audio files', 'radio-player')}
                  desc={__('Show the time and a seek bar when a station plays an audio file.', 'radio-player')}
                  right={<Switch checked={show_progressbar !== false} label={__('Progress bar for audio files', 'radio-player')} onChange={() => set({show_progressbar: show_progressbar === false})}/>}/>

            {hasPrograms && (
                <>
                    <div className="rp-b-subhead"><b>{__('Program schedule', 'radio-player')}</b><span>{__('For stations with programs', 'radio-player')}</span></div>
                    <Card icon="mic" title={<>{__('Start with the station that’s on air', 'radio-player')}{!isPro && <ProBadge/>}</>}
                          desc={__('If the first station is off air, the player opens on one that has a program on now.', 'radio-player')}
                          right={<Switch checked={startOnAir !== false} label={__('Start with the station that’s on air', 'radio-player')} onChange={() => set({startOnAir: startOnAir === false})}/>}/>
                    <Card icon="calendar" title={<>{__('Schedule tab in the player', 'radio-player')}{!isPro && <ProBadge/>}</>}
                          desc={__('Adds a Schedule tab next to Stations and Recently played.', 'radio-player')}
                          right={<Switch checked={show_schedule !== false} label={__('Schedule tab in the player', 'radio-player')} onChange={() => set({show_schedule: show_schedule === false})}/>}/>
                </>
            )}

            <div className="rp-b-subhead"><b>{__('When song info is missing', 'radio-player')}</b><span>{__('Shown when the stream doesn’t send a song title', 'radio-player')}</span></div>

            <div className="rp-b-card">
                <div className="rp-b-grid-2">
                    <div className="rp-b-field">
                        <label className="rp-b-label" htmlFor="rp-b-fb-title">{__('Fallback song title', 'radio-player')}</label>
                        <div className="rp-b-input"><input id="rp-b-fb-title" type="text" value={fallback_title} placeholder={__('e.g. Live on Radio One', 'radio-player')} onChange={e => set({fallback_title: e.target.value})}/></div>
                    </div>
                    <div className="rp-b-field">
                        <label className="rp-b-label" htmlFor="rp-b-fb-artist">{__('Fallback artist', 'radio-player')}</label>
                        <div className="rp-b-input"><input id="rp-b-fb-artist" type="text" value={fallback_artist} placeholder={__('e.g. The Morning Show', 'radio-player')} onChange={e => set({fallback_artist: e.target.value})}/></div>
                    </div>
                </div>
                <span className="rp-b-hint">{__('Shown in place of the song title and artist when the stream doesn’t send them.', 'radio-player')}</span>
            </div>

            <div className="rp-b-subhead"><b>{__('Labels', 'radio-player')}</b><span>{__('Text on the player', 'radio-player')}</span></div>

            <div className="rp-b-card">
                <div className="rp-b-field">
                    <label className="rp-b-label" htmlFor="rp-b-btn-text">{__('Button text', 'radio-player')}</label>
                    <div className="rp-b-input"><Icon name="type" size={16}/><input id="rp-b-btn-text" type="text" value={player_text} onChange={e => set({player_text: e.target.value})}/></div>
                    <span className="rp-b-hint">{__('Label of the Listen button layout.', 'radio-player')}</span>
                </div>
            </div>

            <PanelFoot back={__('Features', 'radio-player')} onBack={onBack} next={__('Schedule', 'radio-player')} onNext={onNext}/>
        </>
    );
}
