import Icon from "../../Dashboard/Icon";
import {Card, Row, Toggle, Seg, Select, ChipsInput, Button, Note, isPro, proGuard} from "./ui";

const {__} = wp.i18n;

export default function NowPlaying({data, set, goTo}) {
    const {
        metadataRefreshFrequency = 30, artworkLookup = true, metaDataTextSpeed = 10,
        metadataIgnore = '', historyRetention = 90, historyCollector = false,
    } = data;

    const clear = () => {
        Swal.fire({
            title: __('Delete all song history?', 'radio-player'),
            text: __('This removes every recorded song for all stations. It can’t be undone.', 'radio-player'),
            icon: 'warning', showCancelButton: true, confirmButtonText: __('Delete history', 'radio-player'),
        }).then(r => {
            if (!r.isConfirmed) return;
            wp.apiFetch({path: '/radio-player/v1/history/clear', method: 'POST'})
                .then(() => Swal.fire({icon: 'success', title: __('History deleted', 'radio-player'), toast: true, timer: 2000, showConfirmButton: false}));
        });
    };

    return (
        <>
            <Card icon="music" tone="amber" title={__('Song info', 'radio-player')}>
                <Row id="metadataRefreshFrequency" title={__('Check for new songs', 'radio-player')} desc={__('How often players look for a new title. Hidden tabs pause.', 'radio-player')}>
                    <Seg value={metadataRefreshFrequency} label={__('Check for new songs', 'radio-player')} onChange={v => set({metadataRefreshFrequency: v})} options={[
                        {value: 10, icon: 'bolt', label: '10s'},
                        {value: 15, icon: 'clock', label: '15s'},
                        {value: 30, icon: 'clock', label: '30s'},
                        {value: 60, icon: 'clock', label: __('1 min', 'radio-player')},
                        {value: 'never', icon: 'once', label: __('Once', 'radio-player')},
                    ]}/>
                </Row>
                <Row id="artworkLookup" title={__('Find missing artwork', 'radio-player')} desc={__('Look up covers on iTunes, Deezer and MusicBrainz. Cached for 30 days.', 'radio-player')}>
                    <Toggle value={artworkLookup} label={__('Find missing artwork', 'radio-player')} onChange={v => set({artworkLookup: v})}/>
                </Row>
                <Row id="metaDataTextSpeed" title={__('Scroll long titles', 'radio-player')} desc={__('Titles that don’t fit scroll slowly.', 'radio-player')}>
                    <Seg value={metaDataTextSpeed} label={__('Scroll long titles', 'radio-player')} onChange={v => set({metaDataTextSpeed: v})} options={[
                        {value: 'disabled', icon: 'ban', label: __('Off', 'radio-player')},
                        {value: '20', icon: 'slow', label: __('Slow', 'radio-player')},
                        {value: '10', icon: 'medium', label: __('Medium', 'radio-player')},
                        {value: '5', icon: 'fast', label: __('Fast', 'radio-player')},
                    ]}/>
                </Row>
            </Card>

            <Card icon="filter" tone="red" title={__('Ignore list', 'radio-player')}>
                <Row id="metadataIgnore" stack title={__('Hide these titles', 'radio-player')}
                     desc={__('Ads, jingles and station IDs that contain these words keep the previous song on screen and stay out of history. Each station can add its own list too.', 'radio-player')}
                     sub={<ChipsInput value={metadataIgnore} placeholder={__('Type and press Enter…', 'radio-player')} onChange={v => set({metadataIgnore: v})}/>}/>
            </Card>

            <Card icon="history" tone="green" title={__('Song history', 'radio-player')}>
                {!isPro() && <div className="rp-set-pad"><Note icon="history" tone="violet">{__('Song history, the Recently Played panel and the history widget are part of Radio Player PRO.', 'radio-player')}</Note></div>}
                <Row id="historyRetention" pro title={__('Keep history for', 'radio-player')} desc={__('Recently Played is turned on per player, in its Features step.', 'radio-player')}>
                    <Select icon="calendar" width={180} value={historyRetention} label={__('Keep history for', 'radio-player')}
                            onChange={v => proGuard() && set({historyRetention: parseInt(v, 10)})}
                            options={[[7, __('7 days', 'radio-player')], [30, __('30 days', 'radio-player')], [90, __('90 days', 'radio-player')], [365, __('1 year', 'radio-player')], [0, __('Forever', 'radio-player')]].map(([v, l]) => ({value: v, label: l}))}/>
                </Row>
                <Row id="historyCollector" pro title={__('Record when nobody is listening', 'radio-player')}
                     desc={__('Keep checking stations in the background so history has no gaps. Uses WP-Cron, which runs when your site gets visits.', 'radio-player')}>
                    <Toggle pro value={historyCollector} label={__('Record when nobody is listening', 'radio-player')} onChange={v => set({historyCollector: v})}/>
                </Row>
                {isPro() && (
                    <div className="rp-set-pad rp-set-actions">
                        <Button icon="pulse" onClick={() => goTo('tools')}>{__('Check collector status', 'radio-player')}</Button>
                        <a className="rp-b-btn rp-b-btn--sm rp-b-btn--line" href={`${radioPlayer.admin_url}admin.php?page=radio-player-statistics&tab=history`}><Icon name="history" size={14}/>{__('Browse song history', 'radio-player')}</a>
                        <span className="rp-set-grow"/>
                        <Button icon="trash" tone="danger-soft" onClick={clear}>{__('Delete history…', 'radio-player')}</Button>
                    </div>
                )}
            </Card>
        </>
    );
}
