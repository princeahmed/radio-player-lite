/**
 * Setup wizard: Welcome → Station → Look & extras → Publish → Done.
 */
import Icon from "./Dashboard/Icon";
import Player from "../player/Player";
import {base64Encode, copyShortcode} from "../includes/functions";
import {Welcome, StationStep, LookStep, PublishStep, Done} from "./Setup/Steps";
import {setupData} from "./Setup/data";

const {useState, useMemo, useEffect} = React;
const {__} = wp.i18n;


const STEPS = () => [
    {key: 'station', label: __('Station', 'radio-player')},
    {key: 'look', label: __('Look', 'radio-player')},
    {key: 'publish', label: __('Publish', 'radio-player')},
];

export default function Setup() {
    const d = setupData();
    const isPro = !!d.isPro;

    const [step, setStep] = useState(0); // 0 welcome, 1-3 steps, 4 done
    const [stations, setStations] = useState([{title: '', stream: '', thumbnail: ''}]);
    const [report, setReport] = useState(null);
    const [look, setLook] = useState({layout: 'card', theme_mode: 'light', accent_color: '#1f7a4c', accent_adaptive: false});
    const [features, setFeatures] = useState({
        songinfo: true,
        history: isPro,
        statistics: isPro,
        persistent: !!(d.settings && d.settings.persistentPlayback),
        extras: true,
    });
    const [publish, setPublish] = useState({type: 'new_page', title: __('Listen live', 'radio-player'), pageId: 0});
    const [saving, setSaving] = useState(false);
    const [result, setResult] = useState(null);

    // Each step starts at the top of the form.
    useEffect(() => {
        const el = document.querySelector('.rp-wiz-scroll');
        if (el) el.scrollTop = 0;
    }, [step]);

    const config = useMemo(() => ({
        title: stations[0].title || __('My Radio', 'radio-player'),
        status: true,
        layout: look.layout,
        theme_mode: look.theme_mode,
        accent_color: look.accent_adaptive ? '' : look.accent_color,
        accent_adaptive: look.accent_adaptive,
        show_title: features.songinfo,
        show_artist: isPro && features.songinfo,
        show_artwork: isPro && features.songinfo,
        show_history: isPro && features.history,
        history_limit: 10,
        show_share: features.extras,
        show_sleep: features.extras,
        show_links: true,
        show_info: true,
        volume_control: true,
        player_status: true,
        player_text: __('Listen Live', 'radio-player'),
        width: 350,
        width_mobile: 320,
        border_radius: 14,
        stations: stations.filter(s => s.stream).map((s, i) => ({
            title: s.title || (i ? `${__('Station', 'radio-player')} ${i + 1}` : __('My Radio', 'radio-player')),
            stream: s.stream,
            source_type: 'stream',
            thumbnail: s.thumbnail || d.placeholder,
            ...(s.cors !== undefined ? {cors: s.cors} : {}),
        })),
    }), [stations, look, features, isPro]);

    const previewConfig = useMemo(() => ({
        playerType: 'shortcode',
        ...config,
        stations: config.stations.length ? config.stations : [{title: __('Your station', 'radio-player'), stream: '', thumbnail: d.placeholder}],
    }), [config]);

    const exit = () => {
        wp.ajax.post('rp_setup_dismiss', {nonce: radioPlayer.nonce}).always(() => {
            window.location.href = d.dashboard;
        });
    };

    const finish = () => {
        setSaving(true);

        wp.ajax.post('rp_update_player', {data: base64Encode(JSON.stringify(config)), nonce: radioPlayer.nonce})
            .then(player => wp.ajax.post('rp_setup_finish', {
                nonce: radioPlayer.nonce,
                player_id: player.id,
                publish: publish.type,
                page_title: publish.title,
                page_id: publish.pageId,
                features: {statistics: features.statistics ? 1 : 0, persistent: features.persistent ? 1 : 0},
            }).then(res => ({...res, id: parseInt(player.id)})))
            .done(res => {
                setResult(res);
                setStep(4);
            })
            .fail(err => Swal.fire({icon: 'error', title: __('Setup could not finish', 'radio-player'), text: typeof err === 'string' ? err : (err && err.responseText) || ''}))
            .always(() => setSaving(false));
    };

    const docsKey = ['welcome', 'station', 'look', 'publish', 'done'][step];
    const guide = (
        <a className="rp-wiz-guide" href={d.docs[docsKey] || d.docs.welcome} target="_blank" rel="noreferrer"><Icon name="book" size={16}/>{__('Guide', 'radio-player')}</a>
    );

    const brand = (
        <div className="rp-wiz-brand">
            <img src={`${radioPlayer.plugin_url}/assets/images/radio-player-logo.png`} width="32" height="32" alt=""/>
            <span>{__('Radio Player', 'radio-player')}</span>
        </div>
    );

    if (step === 0) {
        return (
            <div className="rp-wiz rp-wiz--welcome">
                <header className="rp-wiz-top">{brand}<div className="rp-wiz-spacer"/><div className="rp-wiz-top__end">{guide}<button type="button" className="rp-wiz-exit" onClick={exit}><Icon name="close" size={16}/>{__('Exit', 'radio-player')}</button></div></header>
                <Welcome onStart={() => setStep(1)} onLater={exit}/>
            </div>
        );
    }

    if (step === 4) {
        return (
            <div className="rp-wiz rp-wiz--done">
                <header className="rp-wiz-top">{brand}<div className="rp-wiz-spacer"/><div className="rp-wiz-top__end">{guide}</div></header>
                <Done result={result} config={config} isPro={isPro} onCopy={() => copyShortcode(result.id)}/>
            </div>
        );
    }

    const s1Ready = !!stations[0].stream && !!report;
    const canContinue = step === 1 ? s1Ready : step === 3 ? (publish.type !== 'existing_page' || !!publish.pageId) : true;

    return (
        <div className="rp-wiz">
            <header className="rp-wiz-top">
                {brand}
                <ol className="rp-wiz-steps" aria-label={__('Setup progress', 'radio-player')}>
                    {STEPS().map((s, i) => {
                        const n = i + 1;
                        const state = n < step ? 'is-done' : n === step ? 'is-current' : '';
                        return (
                            <li key={s.key} className={state} aria-current={n === step ? 'step' : undefined}>
                                <span className="rp-wiz-steps__n">{n < step ? <Icon name="check" size={14} strokeWidth={3}/> : n}</span>
                                {s.label}
                                {i < 2 && <span className={`rp-wiz-steps__sep ${n < step ? 'is-done' : ''}`} aria-hidden="true"/>}
                            </li>
                        );
                    })}
                </ol>
                <div className="rp-wiz-top__end">{guide}<button type="button" className="rp-wiz-exit" onClick={exit}><Icon name="close" size={16}/>{__('Exit', 'radio-player')}</button></div>
            </header>

            <main className="rp-wiz-main">
                <div className="rp-wiz-scroll">
                <section className="rp-wiz-form">
                    <span className="rp-wiz-eyebrow">{`${__('Step', 'radio-player')} ${step} ${__('of', 'radio-player')} 3`}</span>
                    {step === 1 && <StationStep stations={stations} setStations={setStations} report={report} setReport={setReport}/>}
                    {step === 2 && <LookStep look={look} setLook={setLook} features={features} setFeatures={setFeatures} isPro={isPro}/>}
                    {step === 3 && <PublishStep publish={publish} setPublish={setPublish} isPro={isPro}/>}
                </section>
                </div>

                <aside className="rp-wiz-preview" aria-label={__('Live preview', 'radio-player')}>
                    <div className="rp-wiz-preview__head"><Icon name="eye" size={16}/>{step === 3 ? __('Preview on your site', 'radio-player') : __('Live preview', 'radio-player')}</div>
                    <div className={`rp-wiz-preview__stage ${step === 3 ? 'is-browser' : ''} is-desktop`}>
                        {step === 3 && (
                            <div className="rp-wiz-browser__bar" aria-hidden="true"><i/><i/><i/>
                                <span>{publish.type === 'new_page' ? `${(radioPlayer.site_url || '').replace(/^https?:\/\//, '')}/${(publish.title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : (radioPlayer.site_url || '').replace(/^https?:\/\//, '')}</span>
                            </div>
                        )}
                        <div className="rp-wiz-preview__player" key={JSON.stringify([look, features.songinfo, features.history, features.extras])}>
                            <div className="radio_player" data-player-type="shortcode" data-data={base64Encode(JSON.stringify(previewConfig))}>
                                <Player data={previewConfig} previewDevice="desktop"/>
                            </div>
                        </div>
                    </div>
                </aside>
            </main>

            <footer className="rp-wiz-foot">
                {step > 1 && <button type="button" className="rp-wiz-btn rp-wiz-btn--line" onClick={() => setStep(step - 1)}><Icon name="back"/>{__('Back', 'radio-player')}</button>}
                <div className="rp-wiz-spacer"/>
                {step === 2 && <button type="button" className="rp-wiz-btn rp-wiz-btn--ghost" onClick={() => setStep(step + 1)}>{__('Skip for now', 'radio-player')}</button>}
                {step < 3 ? (
                    <button type="button" className="rp-wiz-btn rp-wiz-btn--primary" disabled={!canContinue} onClick={() => setStep(step + 1)}>
                        {__('Continue', 'radio-player')}<Icon name="arrow"/>
                    </button>
                ) : (
                    <button type="button" className="rp-wiz-btn rp-wiz-btn--primary" disabled={!canContinue || saving} onClick={finish}>
                        {saving ? __('Setting up…', 'radio-player') : __('Finish setup', 'radio-player')}<Icon name="arrow"/>
                    </button>
                )}
            </footer>
        </div>
    );
}
