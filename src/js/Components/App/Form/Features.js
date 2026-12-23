/**
 * Features tab: toggle cards for everything the player shows.
 */
import AppContext from "../../../contexts/AppContext";
import {showProModal} from "../../../includes/functions";

const {useContext} = React;
const {FormToggle, RangeControl} = wp.components;
const {__} = wp.i18n;

export const GROUPS = () => [
    {
        title: __('Now Playing', 'radio-player'),
        items: [
            {key: 'show_title', label: __('Song title', 'radio-player'), desc: __('Current song from the stream metadata.', 'radio-player'), def: true},
            {key: 'show_artist', label: __('Artist', 'radio-player'), desc: __('Artist of the current song.', 'radio-player'), pro: true, def: true},
            {key: 'show_artwork', label: __('Song artwork', 'radio-player'), desc: __('Album cover instead of the station logo.', 'radio-player'), pro: true, def: true},
            {key: 'show_album', label: __('Album', 'radio-player'), desc: __('When the stream provides it.', 'radio-player')},
            {key: 'show_listeners', label: __('Listener count', 'radio-player'), desc: __('"1,248 listening" (Icecast, Shoutcast, AzuraCast).', 'radio-player'), pro: true},
            {key: 'player_status', label: __('Live status', 'radio-player'), desc: __('LIVE / Connecting / Offline badge.', 'radio-player'), def: true},
        ],
    },
    {
        title: __('Panels', 'radio-player'),
        items: [
            {key: 'show_stations', label: __('Station list', 'radio-player'), desc: __('Switch between stations, with search and categories.', 'radio-player'), pro: true, def: true},
            {key: 'show_history', label: __('Recently Played', 'radio-player'), desc: __('Track history for every station of this player.', 'radio-player'), pro: true},
            {key: 'show_favorites', label: __('Favorites', 'radio-player'), desc: __('Listeners save songs and pin stations.', 'radio-player'), pro: true},
            {key: 'show_info', label: __('Station info', 'radio-player'), desc: __('Description, website, social links, up next.', 'radio-player'), def: true},
        ],
    },
    {
        title: __('Controls', 'radio-player'),
        items: [
            {key: 'volume_control', label: __('Volume', 'radio-player'), desc: __('Mute button and volume slider.', 'radio-player'), def: true},
            {key: 'show_share', label: __('Share', 'radio-player'), desc: __('Share the station or current song.', 'radio-player'), def: true},
            {key: 'show_sleep', label: __('Sleep timer', 'radio-player'), desc: __('Stop after 15–90 minutes or the current song.', 'radio-player'), def: true},
            {key: 'show_links', label: __('Find this song', 'radio-player'), desc: __('Search links for Spotify, Apple Music and YouTube.', 'radio-player'), def: true},
            {key: 'show_lyrics', label: __('Lyrics search', 'radio-player'), desc: __('Opens a lyrics search for the song.', 'radio-player')},
            {key: 'show_quality', label: __('Quality switcher', 'radio-player'), desc: __('Shown when a station has quality options.', 'radio-player'), pro: true, def: true},
            {key: 'show_cast', label: __('AirPlay', 'radio-player'), desc: __('Send audio to AirPlay speakers (Safari).', 'radio-player'), pro: true},
            {key: 'popup_icon', label: __('Popup player', 'radio-player'), desc: __('Open the player in a small window.', 'radio-player'), pro: true},
            {key: 'show_visualizer', label: __('Visualizer', 'radio-player'), desc: __('Real spectrum when the stream allows it; animation otherwise.', 'radio-player')},
        ],
    },
];

export default function Features() {
    const isPro = !!radioPlayer.isPro;
    const {editData, setEditData} = useContext(AppContext);

    const value = (item) => (editData[item.key] === undefined ? !!item.def && (!item.pro || isPro) : !!editData[item.key]);

    const toggle = (item) => {
        if (item.pro && !isPro) {
            showProModal(__('Upgrade to PRO to use this feature.', 'radio-player'));
            return;
        }
        setEditData(data => ({...data, [item.key]: !value(item)}));
    };

    return (
        <div className="settings-body">
            <div className="settings-header">
                <h3 className="header-title">{__('Features', 'radio-player')}</h3>
                <p>{__('Turn on what your listeners need. Unused features stay out of the way.', 'radio-player')}</p>
            </div>

            {GROUPS().map(group => (
                <div key={group.title} className="rp-feature-group">
                    <h4 className="rp-feature-group__title">{group.title}</h4>
                    <div className="rp-feature-grid">
                        {group.items.map(item => (
                            <label key={item.key} className={`rp-feature ${value(item) ? 'is-on' : ''} ${item.pro && !isPro ? 'is-pro' : ''}`}>
                                <span className="rp-feature__text">
                                    <span className="rp-feature__label">
                                        {item.label}
                                        {item.pro && !isPro && <span className="rp-pro-badge">PRO</span>}
                                    </span>
                                    <span className="rp-feature__desc">{item.desc}</span>
                                </span>
                                <FormToggle checked={value(item)} onChange={() => toggle(item)}/>
                            </label>
                        ))}
                    </div>

                    {group.title === __('Panels', 'radio-player') && value({key: 'show_history'}) && isPro && (
                        <div className="rp-feature-extra">
                            <RangeControl
                                label={__('Songs shown in Recently Played', 'radio-player')}
                                value={editData.history_limit || 10}
                                onChange={v => setEditData(data => ({...data, history_limit: v}))}
                                min={3}
                                max={50}
                            />
                            <p className="description">
                                {__('History is recorded on your server as songs change. Show it anywhere with', 'radio-player')}{' '}
                                <code>{`[radio_player_history player="${editData.id || 'ID'}"]`}</code>
                            </p>
                        </div>
                    )}
                </div>
            ))}
        </div>
    );
}
