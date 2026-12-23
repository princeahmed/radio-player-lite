import Icon from "../../Dashboard/Icon";
import {Card, Row, Toggle, Seg, PlayerSelect, TextInput, Note, isPro} from "./ui";

const {__} = wp.i18n;

export default function Playback({data, set}) {
    const {
        autoplay = false, autoplayTarget = 'player', autoplayPlayer = 0, volume = 80,
        autoReconnect = true, resumeLocalPlayback = true, persistentPlayback = false, persistentExclude = '',
        keyboardShortcuts = true, announceTracks = false, openPlaylist = true,
        playlist_height = 'custom', playlist_height_custom = 300,
    } = data;

    const targets = [
        {value: 'any', icon: 'grid', title: __('All players', 'radio-player'), desc: __('First player on each page', 'radio-player')},
        {value: 'sticky', icon: 'sticky', title: __('Sticky player', 'radio-player'), desc: __('Pages with the sticky bar', 'radio-player')},
        {value: 'player', icon: 'player', title: __('A specific player', 'radio-player'), desc: __('Wherever it’s placed', 'radio-player')},
    ];

    return (
        <>
            <Card icon="play" tone="sky" title={__('Autoplay', 'radio-player')}>
                <Row id="autoplay" pro title={__('Autoplay on page load', 'radio-player')}
                     desc={__('Start one player when a page opens. Browsers wait for the visitor’s first click or key press.', 'radio-player')}
                     sub={autoplay && isPro() && (
                         <div className="rp-set-stack">
                             <div className="rp-set-options" role="radiogroup" aria-label={__('Player that starts', 'radio-player')}>
                                 {targets.map(t => (
                                     <button key={t.value} type="button" role="radio" aria-checked={autoplayTarget === t.value}
                                             className={`rp-set-option ${autoplayTarget === t.value ? 'is-on' : ''}`} onClick={() => set({autoplayTarget: t.value})}>
                                         <Icon name={t.icon} size={17}/>
                                         <span><b>{t.title}</b><small>{t.desc}</small></span>
                                         <i className="rp-set-radio"/>
                                     </button>
                                 ))}
                             </div>
                             {autoplayTarget === 'player' && <PlayerSelect value={autoplayPlayer} width={320} onChange={v => set({autoplayPlayer: v})}/>}
                             {autoplayTarget === 'sticky' && !data.stickyPlayer && <Note icon="warn" tone="amber">{__('No sticky player is set yet. Turn it on under Sticky player.', 'radio-player')}</Note>}
                         </div>
                     )}>
                    <Toggle pro value={autoplay} label={__('Autoplay on page load', 'radio-player')} onChange={v => set({autoplay: v})}/>
                </Row>
            </Card>

            <Card icon="headphones" tone="green" title={__('Listening', 'radio-player')}>
                <Row id="volume" title={__('Default volume', 'radio-player')} desc={__('For new listeners. Returning listeners keep their own level.', 'radio-player')}>
                    <div className="rp-set-range">
                        <Icon name="volume" size={15}/>
                        <input type="range" min="0" max="100" step="5" value={volume} style={{'--p': `${volume}%`}} aria-label={__('Default volume', 'radio-player')}
                               onChange={e => set({volume: parseInt(e.target.value, 10)})}/>
                        <span className="rp-set-range__val">{volume}%</span>
                    </div>
                </Row>
                <Row id="autoReconnect" title={__('Reconnect automatically', 'radio-player')} desc={__('If a stream drops, retry and try backup URLs instead of stopping.', 'radio-player')}>
                    <Toggle value={autoReconnect} label={__('Reconnect automatically', 'radio-player')} onChange={v => set({autoReconnect: v})}/>
                </Row>
                <Row id="resumeLocalPlayback" title={__('Resume audio files', 'radio-player')} desc={__('Continue local files from where the listener stopped.', 'radio-player')}>
                    <Toggle value={resumeLocalPlayback} label={__('Resume audio files', 'radio-player')} onChange={v => set({resumeLocalPlayback: v})}/>
                </Row>
                <Row id="persistentPlayback" pro title={__('Keep playing across pages', 'radio-player')}
                     desc={__('Internal links load without a full reload so music never stops. Experimental: test with your theme first.', 'radio-player')}
                     sub={persistentPlayback && isPro() && (
                         <div className="rp-set-stack">
                             <span className="rp-set-sublabel">{__('Always reload these links', 'radio-player')}</span>
                             <textarea className="rp-set-textarea is-code" rows={3} value={persistentExclude} placeholder={'/checkout\n.no-ajax a'}
                                       onChange={e => set({persistentExclude: e.target.value})}/>
                             <small className="rp-set-hint">{__('One per line: a URL part or a CSS selector. Admin, login, cart and file links always reload.', 'radio-player')}</small>
                         </div>
                     )}>
                    <Toggle pro value={persistentPlayback} label={__('Keep playing across pages', 'radio-player')} onChange={v => set({persistentPlayback: v})}/>
                </Row>
            </Card>

            <Card icon="keyboard" tone="violet" title={__('Controls & accessibility', 'radio-player')}>
                <Row id="keyboardShortcuts" title={__('Keyboard shortcuts', 'radio-player')} desc={__('Space or K play/pause · M mute · arrows change volume and station.', 'radio-player')}>
                    <Toggle value={keyboardShortcuts} label={__('Keyboard shortcuts', 'radio-player')} onChange={v => set({keyboardShortcuts: v})}/>
                </Row>
                <Row id="announceTracks" title={__('Announce song changes', 'radio-player')} desc={__('Screen readers read out each new song while playing.', 'radio-player')}>
                    <Toggle value={announceTracks} label={__('Announce song changes', 'radio-player')} onChange={v => set({announceTracks: v})}/>
                </Row>
            </Card>

            <Card icon="list" tone="amber" title={__('Station list', 'radio-player')}>
                <Row id="openPlaylist" title={__('Open the list by default', 'radio-player')} desc={__('Show the station list expanded when the player loads.', 'radio-player')}>
                    <Toggle value={openPlaylist} label={__('Open the list by default', 'radio-player')} onChange={v => set({openPlaylist: v})}/>
                </Row>
                <Row id="playlist_height" title={__('List height', 'radio-player')} desc={__('How tall the list can get before it scrolls.', 'radio-player')}
                     sub={playlist_height === 'custom' && <TextInput type="number" width={160} value={playlist_height_custom} suffix="px" label={__('List height', 'radio-player')} onChange={v => set({playlist_height_custom: parseInt(v, 10) || ''})}/>}>
                    <Seg value={playlist_height === 'custom' ? 'custom' : 'full'} label={__('List height', 'radio-player')} onChange={v => set({playlist_height: v})} options={[
                        {value: 'full', icon: 'wand', label: __('Auto', 'radio-player')},
                        {value: 'custom', icon: 'sliders', label: __('Custom', 'radio-player')},
                    ]}/>
                </Row>
            </Card>
        </>
    );
}
