/**
 * Behavior tab: autoplay, fallback texts, button labels, local file progress.
 */
import AppContext from "../../../contexts/AppContext";
import {showProModal} from "../../../includes/functions";

const {useContext} = React;
const {FormToggle} = wp.components;
const {__} = wp.i18n;

export default function Behavior() {
    const isPro = !!radioPlayer.isPro;
    const {editData, setEditData} = useContext(AppContext);
    const set = (patch) => setEditData(data => ({...data, ...patch}));

    const {
        autoplay = false,
        fallback_title = '',
        fallback_artist = '',
        player_text = __('Listen Live', 'radio-player'),
        show_progressbar = true,
        stations = [],
    } = editData;

    const hasLocal = stations.some(s => s.source_type === 'local');

    return (
        <div className="settings-body">
            <div className="settings-header">
                <h3 className="header-title">{__('Behavior', 'radio-player')}</h3>
                <p>{__('How the player starts and what it shows when a stream has no song data.', 'radio-player')}</p>
            </div>

            <div className="form-group">
                <h4 className="form-label">
                    {__('Autoplay', 'radio-player')}
                    {!isPro && <span className="rp-pro-badge">PRO</span>}
                </h4>
                <div className="form-field">
                    <FormToggle checked={!!autoplay} onChange={() => {
                        if (!isPro) {
                            showProModal(__('Upgrade to PRO to enable autoplay.', 'radio-player'));
                            return;
                        }
                        set({autoplay: !autoplay});
                    }}/>
                    <p className="description">{__('Start playing when the page loads. Browsers often block sound until the visitor interacts; the player then starts on the first click or key press.', 'radio-player')}</p>
                </div>
            </div>

            <div className="form-group">
                <h4 className="form-label">{__('Fallback song title', 'radio-player')}</h4>
                <div className="form-field">
                    <input type="text" value={fallback_title} placeholder={__('e.g. Live on Radio One', 'radio-player')} onChange={e => set({fallback_title: e.target.value})}/>
                    <p className="description">{__('Shown when the stream does not provide a song title.', 'radio-player')}</p>
                </div>
            </div>

            <div className="form-group">
                <h4 className="form-label">{__('Fallback artist', 'radio-player')}</h4>
                <div className="form-field">
                    <input type="text" value={fallback_artist} onChange={e => set({fallback_artist: e.target.value})}/>
                </div>
            </div>

            <div className="form-group">
                <h4 className="form-label">{__('Button text', 'radio-player')}</h4>
                <div className="form-field">
                    <input type="text" value={player_text} onChange={e => set({player_text: e.target.value})}/>
                    <p className="description">{__('Label of the "Listen button" layout.', 'radio-player')}</p>
                </div>
            </div>

            {hasLocal && (
                <div className="form-group">
                    <h4 className="form-label">{__('Progress bar for audio files', 'radio-player')}</h4>
                    <div className="form-field">
                        <FormToggle checked={show_progressbar !== false} onChange={() => set({show_progressbar: show_progressbar === false})}/>
                        <p className="description">{__('Lets listeners seek in local audio files. Live streams show song progress automatically when the server reports it.', 'radio-player')}</p>
                    </div>
                </div>
            )}
        </div>
    );
}
