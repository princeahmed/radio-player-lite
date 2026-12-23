import {Field, Toggle, SectionHeader} from "./Field";

const {RangeControl} = wp.components;
const {__, sprintf} = wp.i18n;

export default function PlaybackSettings({data, setData}) {
    const {volume = 80, persistentPlayback = false, persistentExclude = '', autoplay = false, autoplayTarget = 'player', autoplayPlayer = 0} = data;
    const isPro = !!radioPlayer.isPro;
    const players = (typeof radioPlayerPlayers !== 'undefined' && Array.isArray(radioPlayerPlayers) ? radioPlayerPlayers : []).filter(Boolean);
    const set = patch => setData(d => ({...d, ...patch}));

    return (
        <div className="tab-content">
            <SectionHeader icon="general" title={__('Playback', 'radio-player')}/>

            <Field label={__('Autoplay', 'radio-player')} pro description={__('Start one player when a page opens. Only one player can autoplay at a time.', 'radio-player')}>
                <div className="rp-autoplay">
                    <label className="rp-autoplay__toggle">
                        <Toggle data={data} setData={setData} name="autoplay" pro/>
                        <span>{__('Autoplay on page load', 'radio-player')}</span>
                    </label>

                    {autoplay && isPro && (
                        <>
                            <div className="rp-autoplay__label">{__('Player that starts', 'radio-player')}</div>
                            <div className="rp-autoplay__options" role="radiogroup" aria-label={__('Player that starts', 'radio-player')}>
                                {[
                                    {value: 'any', title: __('All players', 'radio-player'), desc: __('The first player on each page starts.', 'radio-player')},
                                    {value: 'sticky', title: __('Sticky player', 'radio-player'), desc: __('Starts on every page that shows the sticky player.', 'radio-player')},
                                    {value: 'player', title: __('A specific player', 'radio-player'), desc: __('Starts wherever that player is placed.', 'radio-player')},
                                ].map(o => (
                                    <label key={o.value} className={`rp-autoplay__option ${autoplayTarget === o.value ? 'is-on' : ''}`}>
                                        <input type="radio" name="rp-autoplay-target" value={o.value} checked={autoplayTarget === o.value} onChange={() => set({autoplayTarget: o.value})}/>
                                        <span><b>{o.title}</b><small>{o.desc}</small></span>
                                    </label>
                                ))}
                            </div>

                            {autoplayTarget === 'player' && (
                                <select className="rp-autoplay__select" value={autoplayPlayer || ''} onChange={e => set({autoplayPlayer: parseInt(e.target.value, 10) || 0})} aria-label={__('Player', 'radio-player')}>
                                    <option value="">{__('Choose a player…', 'radio-player')}</option>
                                    {players.map(p => <option key={p.id} value={p.id}>{p.title || sprintf(__('Player #%d', 'radio-player'), p.id)}</option>)}
                                </select>
                            )}
                            {autoplayTarget === 'sticky' && !radioPlayer.settings?.stickyPlayer && !data.stickyPlayer && (
                                <p className="rp-autoplay__warn">{__('No sticky player is set yet. Choose one under Sticky Player.', 'radio-player')}</p>
                            )}
                        </>
                    )}

                    <p className="rp-autoplay__note">{__('Most browsers block sound until the visitor clicks once. The player then starts on that first click or key press.', 'radio-player')}</p>
                </div>
            </Field>

            <Field label={__('Default volume', 'radio-player')} description={__('Starting volume for new listeners. Returning listeners keep their own level.', 'radio-player')}>
                <RangeControl value={volume} onChange={v => setData(d => ({...d, volume: v}))} min={0} max={100} step={5} allowReset resetFallbackValue={80} __nextHasNoMarginBottom/>
            </Field>

            <Field label={__('Auto-reconnect', 'radio-player')} description={__('When a stream drops or stalls, retry automatically (and try backup URLs) instead of stopping.', 'radio-player')}>
                <Toggle data={data} setData={setData} name="autoReconnect" def/>
            </Field>

            <Field label={__('Resume audio files', 'radio-player')} description={__('Continue local audio files from where the listener stopped.', 'radio-player')}>
                <Toggle data={data} setData={setData} name="resumeLocalPlayback" def/>
            </Field>

            <Field label={__('Keyboard shortcuts', 'radio-player')} description={__('Space or K: play/pause · M: mute · Arrow keys (when a player has focus): volume and station.', 'radio-player')}>
                <Toggle data={data} setData={setData} name="keyboardShortcuts" def/>
            </Field>

            <Field label={__('Announce song changes', 'radio-player')} description={__('Screen readers announce each new song while playing.', 'radio-player')}>
                <Toggle data={data} setData={setData} name="announceTracks"/>
            </Field>

            <Field label={__('Keep playing across pages', 'radio-player')} pro description={__('Experimental. While audio plays, internal links load without a full page reload so the music never stops. Pages that fail to load this way fall back to a normal reload. Test with your theme and plugins before enabling on a live site.', 'radio-player')}>
                <Toggle data={data} setData={setData} name="persistentPlayback" pro/>
            </Field>

            {persistentPlayback && radioPlayer.isPro && (
                <Field label={__('Always reload these links', 'radio-player')} description={__('One per line: a URL part (e.g. /checkout) or a CSS selector (e.g. .no-ajax a). Admin, login, cart and file links always reload.', 'radio-player')}>
                    <textarea rows={4} className="large-text code" value={persistentExclude} onChange={e => setData(d => ({...d, persistentExclude: e.target.value}))}/>
                </Field>
            )}
        </div>
    );
}
