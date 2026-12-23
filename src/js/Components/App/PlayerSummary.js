/**
 * Players list: layout, station count and live now playing for a player.
 */
import {useNowPlaying} from "../../player/core/hooks";
import {normalizeConfig} from "../../player/core/config";

const {__, sprintf, _n} = wp.i18n;

const LAYOUT_LABELS = () => ({
    bar: __('Bar', 'radio-player'),
    card: __('Card', 'radio-player'),
    hero: __('Hero', 'radio-player'),
    button: __('Listen button', 'radio-player'),
    grid: __('Station grid', 'radio-player'),
});

export default function PlayerSummary({config}) {
    const c = normalizeConfig(config || {});
    const station = (config?.stations || [])[0] || {};
    const np = useNowPlaying(station, station.source_type !== 'local' && !!station.stream);
    const count = (config?.stations || []).length;

    return (
        <div className="rp-player-summary">
            <span className="rp-player-summary__meta">
                {LAYOUT_LABELS()[c.layout] || c.layout} · {sprintf(_n('%d station', '%d stations', count, 'radio-player'), count)}
            </span>
            {np?.title && (
                <span className="rp-player-summary__np" title={__('Playing now on the first station', 'radio-player')}>
                    <span className="rp-live-dot"/>{np.artist ? `${np.artist} – ` : ''}{np.title}
                </span>
            )}
        </div>
    );
}
