import Icon from "./Icon";
import {data, openVideo} from "./helpers";

const {__, _n, sprintf} = wp.i18n;

function Illustration({onPlay, label}) {
    const bars = [8, 14, 10, 20, 13, 17, 9, 22, 12, 16, 7, 11];

    return (
        <div className="rp-ill">
            <span className="rp-ill__ring" aria-hidden="true"/>
            <span className="rp-ill__ring is-inner" aria-hidden="true"/>
            <div className="rp-ill__card">
                <div className="rp-ill__cover">
                    <button type="button" className="rp-ill__play" aria-label={label} onClick={onPlay}>
                        <Icon name="play" size={22}/>
                    </button>
                </div>
                <div className="rp-ill__meta" aria-hidden="true">
                    <div className="rp-ill__station"><span>Radio Padma</span><i><b/>{__('Live', 'radio-player')}</i></div>
                    <div className="rp-ill__song">Night Journey</div>
                    <div className="rp-ill__artist">DJ Mikkka</div>
                </div>
                <div className="rp-ill__eq" aria-hidden="true">
                    {bars.map((h, i) => <i key={i} className={h >= 16 ? 'is-3' : h >= 12 ? 'is-2' : ''} style={{height: h}}/>)}
                </div>
            </div>
        </div>
    );
}

export default function Hero() {
    const d = data();
    const stations = (d.stations || []).length;
    const hasPlayers = d.playersCount > 0;

    const welcome = d.userName
        ? sprintf(
            /* translators: %s: user's display name */
            hasPlayers ? __('Welcome back, %s', 'radio-player') : __('Welcome, %s', 'radio-player'), d.userName)
        : (hasPlayers ? __('Welcome back', 'radio-player') : __('Welcome', 'radio-player'));

    const tourLabel = __('Watch the 2-minute tour', 'radio-player');
    const play = () => openVideo(d.tourVideo, __('Radio Player tour', 'radio-player'));

    return (
        <section className="rp-dash-hero" aria-labelledby="rp-dash-hero-title">
            <div className="rp-dash-hero__text">
                <span className="rp-dash-hero__pill"><i/>{welcome}</span>
                <h1 id="rp-dash-hero-title">
                    <span className="rp-dash-hero__brand">Radio Player</span>
                    <span className="rp-dash-hero__sep" aria-hidden="true">–</span>
                    {__('live radio for WordPress', 'radio-player')}
                </h1>
                <p>{__('Add live radio stations to any page or post. Build players in 12 layouts, show song titles and artwork, keep the music playing across pages and see what your listeners tune in to.', 'radio-player')}</p>
                <div className="rp-dash-hero__actions">
                    <a className="rp-dash-btn rp-dash-btn--primary" href={d.urls.addPlayer}>
                        <Icon name="plus" size={17} strokeWidth={2.4}/>{__('Create a player', 'radio-player')}
                    </a>
                    {hasPlayers && (
                        <a className="rp-dash-btn rp-dash-btn--line" href={d.urls.players}>
                            <Icon name="page" size={17}/>{__('Add a player to a page', 'radio-player')}
                        </a>
                    )}
                </div>
                {stations > 0 && (
                    <div className="rp-dash-hero__meta">
                        <span>{sprintf(_n('%d station on air', '%d stations on air', stations, 'radio-player'), stations)}</span>
                        <i aria-hidden="true">·</i>
                        <span>{sprintf(_n('%d player', '%d players', d.playersCount, 'radio-player'), d.playersCount)}</span>
                    </div>
                )}
            </div>

            <div className="rp-dash-hero__media">
                <Illustration onPlay={play} label={tourLabel}/>
                <button type="button" className="rp-dash-hero__tour" onClick={play}>
                    <Icon name="playCircle" size={18}/>{tourLabel}
                </button>
            </div>
        </section>
    );
}
