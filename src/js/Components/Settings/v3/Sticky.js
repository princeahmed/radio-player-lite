import ReactSelect from "react-select";
import Icon from "../../Dashboard/Icon";
import {Card, Row, Toggle, Seg, PlayerSelect, Triggers, Note, isPro, proGuard, playerOptions} from "./ui";

const {__} = wp.i18n;
const PRO_MSG = __('Upgrade to PRO to use the sticky player.', 'radio-player');

const G = {
    prev: <path d="M7 6v12M18 6l-8 6 8 6z"/>,
    next: <path d="M17 6v12M6 6l8 6-8 6z"/>,
    expand: <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>,
    minimize: <path d="M5 12h14"/>,
};
const Glyph = ({name}) => <svg viewBox="0 0 24 24" aria-hidden="true">{G[name]}</svg>;

// Small preview of each sticky style: page skeleton + a player with artwork, title, now playing and controls.
function StyleShot({kind, position}) {
    return (
        <span className={`rp-set-shot is-${kind} is-${kind === 'floating' ? 'bottom' : position}`} aria-hidden="true">
            <i className="l1"/><i className="l2"/><i className="l3"/><i className="l4"/>
            <span className="rp-shot-bar">
                <b className="rp-shot-art"/>
                <span className="rp-shot-txt"><i/><i/></span>
                <span className="rp-shot-ctl"><Glyph name="prev"/><span className="rp-shot-play"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span><Glyph name="next"/></span>
                <span className="rp-shot-ext">{kind !== 'floating' && <Glyph name="expand"/>}<Glyph name="minimize"/></span>
            </span>
        </span>
    );
}

// Image field: preview, URL input, media library button and remove.
function ImageField({value, onChange}) {
    const pick = () => {
        if (!window.wp || !wp.media) return;
        const frame = wp.media({title: __('Minimized image', 'radio-player'), library: {type: 'image'}, button: {text: __('Use this image', 'radio-player')}, multiple: false});
        frame.on('select', () => onChange(frame.state().get('selection').first().toJSON().url));
        frame.open();
    };
    return (
        <div className="rp-set-img">
            <button type="button" className="rp-set-img__thumb" onClick={pick} data-tip={__('Choose from the media library', 'radio-player')}>
                {value ? <img src={value} alt=""/> : <Icon name="image" size={18}/>}
            </button>
            <div className="rp-set-img__field">
                <input type="url" value={value || ''} placeholder={__('Paste an image URL', 'radio-player')} aria-label={__('Image URL', 'radio-player')} onChange={e => onChange(e.target.value)}/>
                <button type="button" className="rp-b-btn rp-b-btn--sm rp-b-btn--line" onClick={pick}><Icon name="upload" size={14}/>{value ? __('Change', 'radio-player') : __('Choose', 'radio-player')}</button>
                {value && <button type="button" className="rp-set-img__remove" onClick={() => onChange('')} aria-label={__('Remove image', 'radio-player')}><Icon name="trash" size={14}/></button>}
            </div>
        </div>
    );
}

function pageOptions() {
    if (typeof radioPlayerExcludeList === 'undefined') return [];
    return Object.keys(radioPlayerExcludeList).map(key => ({
        label: radioPlayerExcludeList[key].label,
        options: Object.keys(radioPlayerExcludeList[key].options).map(v => ({value: v, label: radioPlayerExcludeList[key].options[v]})),
    }));
}

export default function Sticky({data, set}) {
    const {
        stickyPlayer = 0, stickySwitcher = 'pills',
        stickyStyle = 'fullwidth', stickyPosition = 'bottom', floatingPosition = 'bottom-right', draggableFloating = true,
        minimizePlayerImage = '', excludeAll = false, excludePages = [], excludeExceptPages = [], displayOnMobile = true,
        alwaysSticky = false, stickyTriggers = [],
    } = data;

    const on = !!stickyPlayer && isPro();
    const groups = pageOptions();
    const flat = groups.reduce((a, g) => a.concat(g.options), []);
    const where = excludeAll ? 'only' : ((excludePages || []).length ? 'except' : 'everywhere');
    const pagesValue = (where === 'only' ? excludeExceptPages : excludePages || []).map(v => flat.find(o => o.value == v) || {value: v, label: v});
    const allPlayers = playerOptions();

    return (
        <>
            <Card icon="sticky" title={__('Sticky player', 'radio-player')}>
                <Row id="stickyPlayer" pro title={__('Show a sticky player', 'radio-player')} desc={__('A player that stays on screen and keeps playing while visitors browse.', 'radio-player')}>
                    <Toggle pro proMsg={PRO_MSG} value={on} label={__('Show a sticky player', 'radio-player')}
                            onChange={v => set({stickyPlayer: v ? (stickyPlayer || (allPlayers[0] || {}).value || 0) : 0})}/>
                </Row>
                {on && (
                    <>
                        <Row id="stickyPlayerSelect" title={__('Player', 'radio-player')} desc={__('The player shown in the sticky bar.', 'radio-player')}>
                            <PlayerSelect value={stickyPlayer} onChange={v => set({stickyPlayer: v})}/>
                        </Row>
                        <Row id="stickySwitcher" stack title={__('Stations view', 'radio-player')} desc={__('How visitors switch stations when the player has more than one. Small screens use the dropdown instead of pills.', 'radio-player')}>
                            <Seg value={stickySwitcher} label={__('Stations view', 'radio-player')} onChange={v => set({stickySwitcher: v})} options={[
                                {value: 'pills', icon: 'pills', label: __('Tab pills', 'radio-player')},
                                {value: 'dropdown', icon: 'dropdown', label: __('Dropdown', 'radio-player')},
                                {value: 'playlist', icon: 'list', label: __('Playlist', 'radio-player')},
                            ]}/>
                        </Row>
                    </>
                )}
            </Card>

            {on && (
                <>
                    <Card icon="palette" tone="pink" title={__('Sticky player style', 'radio-player')}>
                        <div className="rp-set-tiles">
                            {[['fullwidth', __('Full-width bar', 'radio-player')], ['mini-fullwidth', __('Mini bar', 'radio-player')], ['floating', __('Floating card', 'radio-player')]].map(([k, t]) => (
                                <button key={k} type="button" aria-pressed={stickyStyle === k} className={`rp-set-tile ${stickyStyle === k ? 'is-on' : ''}`} onClick={() => set({stickyStyle: k})}>
                                    <StyleShot kind={k} position={stickyPosition}/><span>{t}</span>
                                </button>
                            ))}
                        </div>
                        {stickyStyle === 'floating' ? (
                            <>
                                <Row id="floatingPosition" title={__('Corner', 'radio-player')} desc={__('Where the floating card sits.', 'radio-player')}>
                                    <div className="rp-set-corners" role="radiogroup" aria-label={__('Corner', 'radio-player')}>
                                        {['top-left', 'top-right', 'bottom-left', 'bottom-right'].map(c => (
                                            <button key={c} type="button" role="radio" aria-checked={floatingPosition === c} aria-label={c.replace('-', ' ')}
                                                    className={`is-${c} ${floatingPosition === c ? 'is-on' : ''}`} onClick={() => set({floatingPosition: c})}><i/></button>
                                        ))}
                                    </div>
                                </Row>
                                <Row id="draggableFloating" title={__('Let visitors drag it', 'radio-player')} desc={__('They can move the floating card anywhere on screen.', 'radio-player')}>
                                    <Toggle value={draggableFloating} label={__('Let visitors drag it', 'radio-player')} onChange={v => set({draggableFloating: v})}/>
                                </Row>
                            </>
                        ) : (
                            <Row id="stickyPosition" title={__('Position', 'radio-player')} desc={__('Top or bottom of the screen.', 'radio-player')}>
                                <Seg value={stickyPosition} label={__('Position', 'radio-player')} onChange={v => set({stickyPosition: v})} options={[
                                    {value: 'top', icon: 'up', label: __('Top', 'radio-player')},
                                    {value: 'bottom', icon: 'down', label: __('Bottom', 'radio-player')},
                                ]}/>
                            </Row>
                        )}
                        <Row id="minimizePlayerImage" stack title={__('Minimized image', 'radio-player')} desc={__('Shown in the small round button when visitors minimize the player. Leave empty to use the station logo.', 'radio-player')}>
                            <ImageField value={minimizePlayerImage} onChange={m => set({minimizePlayerImage: m})}/>
                        </Row>
                    </Card>

                    <Card icon="page" tone="sky" title={__('Where it shows', 'radio-player')}>
                        <Row id="excludePages" stack title={__('Pages', 'radio-player')}
                             sub={where !== 'everywhere' && (
                                 <ReactSelect isMulti options={groups} value={pagesValue} className="radio-player-select rp-b-select rp-set-react" classNamePrefix="radio-player-select"
                                              placeholder={__('Add a page…', 'radio-player')} menuPortalTarget={document.body} styles={{menuPortal: b => ({...b, zIndex: 100001})}}
                                              onChange={sel => {
                                                  const vals = (sel || []).map(o => o.value);
                                                  set(where === 'only' ? {excludeExceptPages: vals} : {excludePages: vals});
                                              }}/>
                             )}>
                            <Seg value={where} label={__('Pages', 'radio-player')} onChange={v => {
                                if (v === 'everywhere') set({excludeAll: false, excludePages: []});
                                if (v === 'except') set({excludeAll: false, excludePages: (excludePages || []).length ? excludePages : []});
                                if (v === 'only') set({excludeAll: true});
                            }} options={[
                                {value: 'everywhere', icon: 'globe', label: __('Everywhere', 'radio-player')},
                                {value: 'except', icon: 'ban', label: __('Everywhere except…', 'radio-player')},
                                {value: 'only', icon: 'pin', label: __('Only on…', 'radio-player')},
                            ]}/>
                        </Row>
                        {where === 'except' && !(excludePages || []).length && <div className="rp-set-pad"><Note>{__('Pick the pages where the sticky player should be hidden.', 'radio-player')}</Note></div>}
                        <Row id="displayOnMobile" title={__('Show on phones', 'radio-player')} desc={__('Display the sticky player on small screens.', 'radio-player')}>
                            <Toggle value={displayOnMobile} label={__('Show on phones', 'radio-player')} onChange={v => set({displayOnMobile: v})}/>
                        </Row>
                    </Card>

                    <Card icon="sticky" tone="violet" title={__('Opening', 'radio-player')}>
                        <Row id="alwaysSticky" title={__('Play every player in the sticky bar', 'radio-player')} desc={__('When a visitor presses play on any player, it moves to the sticky bar so it keeps playing.', 'radio-player')}>
                            <Toggle value={alwaysSticky} label={__('Play every player in the sticky bar', 'radio-player')} onChange={v => set({alwaysSticky: v})}/>
                        </Row>
                        <Row id="stickyTriggers" stack title={__('Open from your own buttons', 'radio-player')} desc={__('Any element matching a CSS selector opens a chosen player in the sticky bar.', 'radio-player')}
                             sub={<Triggers value={stickyTriggers} proMsg={PRO_MSG} onChange={v => set({stickyTriggers: v})}/>}/>
                    </Card>
                </>
            )}

            {!isPro() && <Note icon="sticky" tone="violet">{__('The sticky player is part of Radio Player PRO.', 'radio-player')}</Note>}
        </>
    );
}
