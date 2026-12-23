/**
 * Station fields added in 3.0: stream tester, backup + quality URLs,
 * metadata source, and station info (description, website, socials).
 */
import {showProModal} from "../../../includes/functions";
import Icon from "../../Dashboard/Icon";
import PlayerIcon from "../../../player/parts/Icon";

const {useState} = React;
const {__, sprintf} = wp.i18n;

const isPro = () => !!radioPlayer.isPro;

/* ---------------- Stream tester ---------------- */

export function StreamTester({station, onChange}) {
    const [loading, setLoading] = useState(false);
    const [report, setReport] = useState(null);

    const run = () => {
        if (!station.stream) return;
        setLoading(true);
        setReport(null);

        wp.apiFetch({
            path: '/radio-player/v1/stream-test',
            method: 'POST',
            data: {station},
        }).then(result => {
            setReport(result);

            // Remember what the test learned about the stream.
            if (result.resolved) onChange({stream: result.resolved, playlist_url: station.stream});
            onChange({cors: !!result.cors});
        }).catch(err => {
            setReport({errors: [err?.message || __('The test could not run.', 'radio-player')], warnings: []});
        }).finally(() => setLoading(false));
    };

    if (station.source_type === 'local') return null;

    const np = report?.now_playing;
    const ok = report && report.reachable && !(report.errors || []).length;

    return (
        <div className="rp-tester">
            <button type="button" className="button rp-tester__btn" onClick={run} disabled={loading || !station.stream}>
                <i className={`dashicons ${loading ? 'dashicons-update rp-spin' : 'dashicons-yes-alt'}`}/>
                {loading ? __('Testing stream…', 'radio-player') : __('Test stream', 'radio-player')}
            </button>

            {report && (
                <div className={`rp-tester__report ${ok ? 'is-ok' : 'is-error'}`}>
                    <div className="rp-tester__summary">
                        <strong>{ok ? __('Stream is reachable', 'radio-player') : __('Problem found', 'radio-player')}</strong>
                        {report.resolved && <span>{sprintf(__('Playlist resolved to %s', 'radio-player'), report.resolved)}</span>}
                    </div>

                    {ok && (
                        <dl className="rp-tester__facts">
                            {report.format && <><dt>{__('Format', 'radio-player')}</dt><dd>{report.format}</dd></>}
                            {report.bitrate && <><dt>{__('Bitrate', 'radio-player')}</dt><dd>{report.bitrate} kbps</dd></>}
                            {report.server_type && report.server_type !== 'unknown' && <><dt>{__('Server', 'radio-player')}</dt><dd>{report.server_type}</dd></>}
                            {report.name && <><dt>{__('Stream name', 'radio-player')}</dt><dd>{report.name}</dd></>}
                            <dt>{__('Metadata', 'radio-player')}</dt>
                            <dd>{np && np.title ? `${np.artist ? np.artist + ' – ' : ''}${np.title}` : __('None found', 'radio-player')}{report.provider ? ` (${report.provider})` : ''}</dd>
                            <dt>{__('Visualizer', 'radio-player')}</dt>
                            <dd>{report.cors ? __('Real spectrum (CORS allowed)', 'radio-player') : __('Animation only', 'radio-player')}</dd>
                        </dl>
                    )}

                    {(report.errors || []).map((e, i) => <p key={`e${i}`} className="rp-tester__error">{e}</p>)}
                    {(report.warnings || []).map((w, i) => <p key={`w${i}`} className="rp-tester__warning">{w}</p>)}
                </div>
            )}
        </div>
    );
}

/* ---------------- Custom JSON URL tester ---------------- */

function MetadataTester({station}) {
    const [loading, setLoading] = useState(false);
    const [report, setReport] = useState(null);

    const run = () => {
        setLoading(true);
        setReport(null);

        wp.apiFetch({path: '/radio-player/v1/metadata-test', method: 'POST', data: {station}})
            .then(setReport)
            .catch(err => setReport({ok: false, error: err?.message || __('The test could not run.', 'radio-player')}))
            .finally(() => setLoading(false));
    };

    return (
        <div className="rp-tester">
            <button type="button" className="button rp-tester__btn" onClick={run} disabled={loading || !station.metadata_url}>
                <i className={`dashicons ${loading ? 'dashicons-update rp-spin' : 'dashicons-yes-alt'}`}/>
                {loading ? __('Reading URL…', 'radio-player') : __('Test URL', 'radio-player')}
            </button>

            {report && (
                <div className={`rp-tester__report ${report.ok ? 'is-ok' : 'is-error'}`}>
                    <div className="rp-tester__summary">
                        <strong>{report.ok ? __('Song info found', 'radio-player') : __('Problem found', 'radio-player')}</strong>
                        {report.ok && <span>{__('The player will use this URL for song titles.', 'radio-player')}</span>}
                    </div>

                    {report.ok && (
                        <dl className="rp-tester__facts">
                            <dt>{__('Title', 'radio-player')}</dt><dd>{report.title}</dd>
                            <dt>{__('Artist', 'radio-player')}</dt><dd>{report.artist || '—'}</dd>
                            <dt>{__('Artwork', 'radio-player')}</dt><dd>{report.art || __('None (looked up automatically)', 'radio-player')}</dd>
                            {report.listeners !== '' && report.listeners !== undefined && <><dt>{__('Listeners', 'radio-player')}</dt><dd>{report.listeners}</dd></>}
                        </dl>
                    )}

                    {!!report.error && <p className="rp-tester__error">{report.error}</p>}
                </div>
            )}
        </div>
    );
}

/* ---------------- URL list (backups / qualities) ---------------- */

function UrlList({items = [], onChange, withLabel = false, placeholder, addLabel}) {
    const update = (i, patch) => onChange(items.map((item, idx) => (idx === i ? {...item, ...patch} : item)));

    return (
        <div className="rp-url-list">
            {items.map((item, i) => (
                <div key={i} className="rp-url-list__row">
                    {withLabel && (
                        <input type="text" className="rp-url-list__label" value={item.label || ''} placeholder={__('Label (e.g. High)', 'radio-player')} onChange={e => update(i, {label: e.target.value})}/>
                    )}
                    <input type="url" value={item.url || ''} placeholder={placeholder} onChange={e => update(i, {url: e.target.value})}/>
                    <button type="button" className="button button-link-delete" onClick={() => onChange(items.filter((_, idx) => idx !== i))} aria-label={__('Remove', 'radio-player')}>
                        <i className="dashicons dashicons-trash"/>
                    </button>
                </div>
            ))}
            <button type="button" className="button" onClick={() => {
                if (!isPro()) {
                    showProModal();
                    return;
                }
                onChange([...items, withLabel ? {label: '', url: ''} : {url: ''}]);
            }}>
                <i className="dashicons dashicons-plus-alt2"/> {addLabel}
            </button>
        </div>
    );
}

/* ---------------- Collapsible section ---------------- */

function Section({title, description, children, defaultOpen = false, pro = false, icon = '', tone = '', badge = null}) {
    const [open, setOpen] = useState(defaultOpen);

    return (
        <div className={`rp-section ${open ? 'is-open' : ''} ${icon ? 'has-icon' : ''}`}>
            <button type="button" className="rp-section__head" onClick={() => setOpen(!open)} aria-expanded={open}>
                {icon && <span className={`rp-section__icon is-${tone}`}><Icon name={icon} size={18}/></span>}
                {badge && <span className="rp-section__badge">{badge}</span>}
                <span className="rp-section__title">
                    {title}
                    {pro && !isPro() && <span className="rp-pro-badge">PRO</span>}
                </span>
                {description && <span className="rp-section__desc">{description}</span>}
                <i className={`dashicons dashicons-arrow-${open ? 'up' : 'down'}-alt2`}/>
            </button>
            {open && <div className="rp-section__body">{children}</div>}
        </div>
    );
}

/* ---------------- All extras ---------------- */

export default function StationExtras({station, onChange}) {
    const isLocal = station.source_type === 'local';
    const providers = radioPlayer.metadataProviders || {};
    const source = station.metadata_source || 'auto';

    const backups = (station.backup_streams || []).map(b => (typeof b === 'string' ? {url: b} : b));

    return (
        <div className="rp-station-extras">
            {!isLocal && (
                <Section icon="radio" tone="sky" title={__('Backup & quality streams', 'radio-player')} description={__('Fallback URLs and bitrate options', 'radio-player')} pro
                         badge={backups.length + (station.qualities || []).length ? sprintf(__('%d added', 'radio-player'), backups.length + (station.qualities || []).length) : __('None', 'radio-player')}>
                    <div className="form-group">
                        <span className="form-label">{__('Backup streams', 'radio-player')}</span>
                        <div className="form-field">
                            <UrlList items={backups} onChange={items => onChange({backup_streams: items})} placeholder="https://" addLabel={__('Add backup URL', 'radio-player')}/>
                            <p className="description">{__('Tried in order when the main stream fails, so listeners keep hearing the station.', 'radio-player')}</p>
                        </div>
                    </div>

                    <div className="form-group">
                        <span className="form-label">{__('Quality options', 'radio-player')}</span>
                        <div className="form-field">
                            <UrlList items={station.qualities || []} withLabel onChange={items => onChange({qualities: items})} placeholder="https://" addLabel={__('Add quality option', 'radio-player')}/>
                            <p className="description">{__('Extra bitrate URLs (e.g. "Low – 64 kbps", "High – 320 kbps"). Listeners pick one from the player menu.', 'radio-player')}</p>
                        </div>
                    </div>
                </Section>
            )}

            {!isLocal && (
                <Section icon="music" tone="amber" title={__('Now Playing metadata', 'radio-player')} description={__('Where song titles come from', 'radio-player')}
                         badge={source === 'auto' ? __('Automatic', 'radio-player') : source === 'none' ? __('Off', 'radio-player') : (providers[source] || __('Custom', 'radio-player'))}>
                    <div className="form-group">
                        <span className="form-label">{__('Metadata source', 'radio-player')}</span>
                        <div className="form-field">
                            <select value={source} onChange={e => onChange({metadata_source: e.target.value})}>
                                <option value="auto">{__('Automatic (recommended)', 'radio-player')}</option>
                                {Object.keys(providers).map(id => <option key={id} value={id}>{providers[id]}</option>)}
                                <option value="none">{__('None (use fallback title)', 'radio-player')}</option>
                            </select>
                            <p className="description">{__('Automatic detects Icecast, Shoutcast, AzuraCast and Radio.co, then falls back to in-stream metadata.', 'radio-player')}</p>
                        </div>
                    </div>

                    {(source === 'custom' || source === 'auto') && (
                        <div className="form-group">
                            <span className="form-label">{__('Custom JSON URL', 'radio-player')}</span>
                            <div className="form-field">
                                <input type="url" value={station.metadata_url || ''} placeholder="https://example.com/api/now-playing.json" onChange={e => onChange({metadata_url: e.target.value})}/>
                                <p className="description">
                                    {__('Optional. A URL that returns the current song as JSON, read by your server. The simplest format:', 'radio-player')}
                                    <code className="rp-json-example">{'{"title": "Song name", "artist": "Artist", "art": "https://…/cover.jpg"}'}</code>
                                    {__('For other formats, enter dot paths below, e.g. now_playing.song.title or data.0.title.', 'radio-player')}
                                </p>

                                {!!station.metadata_url && (
                                    <div className="rp-grid-2">
                                        {[
                                            ['metadata_title_path', __('Title path', 'radio-player'), 'title'],
                                            ['metadata_artist_path', __('Artist path', 'radio-player'), 'artist'],
                                            ['metadata_art_path', __('Artwork path', 'radio-player'), 'art'],
                                            ['metadata_listeners_path', __('Listeners path', 'radio-player'), 'listeners'],
                                        ].map(([key, label, ph]) => (
                                            <label key={key}>
                                                <span>{label}</span>
                                                <input type="text" value={station[key] || ''} placeholder={ph} onChange={e => onChange({[key]: e.target.value})}/>
                                            </label>
                                        ))}
                                    </div>
                                )}

                                {!!station.metadata_url && <MetadataTester station={station}/>}
                            </div>
                        </div>
                    )}

                    <div className="form-group">
                        <span className="form-label">{__('Title format', 'radio-player')}</span>
                        <div className="form-field rp-titleformat">
                            <label className="rp-titleformat__sep">
                                <span>{__('Separator', 'radio-player')}</span>
                                <input type="text" value={station.metadata_separator ?? ''} placeholder=" - " onChange={e => onChange({metadata_separator: e.target.value})}/>
                            </label>
                            <label className="rp-titleformat__swap">
                                <input type="checkbox" checked={!!station.metadata_swap} onChange={e => onChange({metadata_swap: e.target.checked})}/>
                                <span>{__('Swap them: this station sends “Title - Artist”', 'radio-player')}</span>
                            </label>
                        </div>
                        <p className="description">{__('Stations usually send “Artist - Title”. Change this only if songs show the wrong way round.', 'radio-player')}</p>
                    </div>

                    <div className="form-group">
                        <span className="form-label">{__('Ignore list', 'radio-player')}</span>
                        <div className="form-field">
                            <textarea rows={2} value={station.metadata_ignore || ''} placeholder={__('One per line, e.g. Commercial, Station ID', 'radio-player')} onChange={e => onChange({metadata_ignore: e.target.value})}/>
                            <p className="description">{__('Titles containing these words (jingles, ads) keep the previous song on screen and are not added to history.', 'radio-player')}</p>
                        </div>
                    </div>
                </Section>
            )}

            <Section icon="info" tone="pink" title={__('Station info', 'radio-player')} description={__('Shown in the player\'s Info tab', 'radio-player')}
                     badge={sprintf(__('%1$d of %2$d filled', 'radio-player'), [station.description, station.website, ['facebook', 'instagram', 'x', 'youtube', 'whatsapp'].some(k => station[`social_${k}`])].filter(Boolean).length, 3)}>
                <div className="form-group">
                    <span className="form-label">{__('Description', 'radio-player')}</span>
                    <div className="form-field">
                        <textarea rows={3} value={station.description || ''} onChange={e => onChange({description: e.target.value})}/>
                    </div>
                </div>

                <div className="form-group">
                    <span className="form-label">{__('Website', 'radio-player')}</span>
                    <div className="form-field">
                        <div className="rp-iconfield">
                            <span className="rp-iconfield__ico" aria-hidden="true"><PlayerIcon name="globe" size={17}/></span>
                            <input type="url" value={station.website || ''} placeholder="https://" aria-label={__('Website', 'radio-player')} onChange={e => onChange({website: e.target.value})}/>
                        </div>
                    </div>
                </div>

                <div className="form-group">
                    <span className="form-label">{__('Social links', 'radio-player')}</span>
                    <div className="form-field rp-grid-2">
                        {[['facebook', 'Facebook'], ['instagram', 'Instagram'], ['x', 'X'], ['youtube', 'YouTube'], ['whatsapp', 'WhatsApp']].map(([s, name]) => (
                            <label key={s}>
                                <span>{name}</span>
                                <div className="rp-iconfield">
                                    <span className={`rp-iconfield__ico is-${s}`} aria-hidden="true"><PlayerIcon name={s} size={17}/></span>
                                    <input type="url" value={station[`social_${s}`] || ''} placeholder="https://" onChange={e => onChange({[`social_${s}`]: e.target.value})}/>
                                </div>
                            </label>
                        ))}
                    </div>
                </div>
            </Section>
        </div>
    );
}
