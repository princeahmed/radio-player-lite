import {Field, Toggle, SectionHeader} from "./Field";

const {SelectControl} = wp.components;
const {__} = wp.i18n;

export default function HistorySettings({data, setData}) {
    const {historyRetention = 90, historyCollector = false} = data;

    const clear = () => {
        Swal.fire({
            title: __('Delete all track history?', 'radio-player'),
            text: __('This removes every recorded song for all stations. It cannot be undone.', 'radio-player'),
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: __('Delete history', 'radio-player'),
            reverseButtons: true,
            customClass: {container: 'radio-player-swal'},
        }).then(result => {
            if (!result.isConfirmed) return;

            wp.apiFetch({path: '/radio-player/v1/history/clear', method: 'POST'}).then(() => {
                Swal.fire({icon: 'success', title: __('History deleted', 'radio-player'), toast: true, timer: 2000, showConfirmButton: false, position: 'top-end'});
            });
        });
    };

    return (
        <div className="tab-content">
            <SectionHeader icon="statistics" title={__('Track History', 'radio-player')}/>

            {!radioPlayer.isPro && (
                <div className="rp-notice rp-notice--pro">
                    {__('Track history, the Recently Played panel and the history widget are PRO features.', 'radio-player')}
                </div>
            )}

            <div className="rp-help-box">
                <strong>{__('How it works', 'radio-player')}</strong>
                <p>{__('Turn on "Recently Played" in a player\'s Features tab. Songs are then recorded on your server as they change, and imported from the stream server\'s own history when it offers one (AzuraCast, Shoutcast 2).', 'radio-player')}</p>
                <p>{__('Show history anywhere with the "Radio Player – Track History" block or', 'radio-player')} <code>[radio_player_history player="ID" search="1"]</code></p>
            </div>

            <Field label={__('Keep history for', 'radio-player')} pro>
                <SelectControl
                    value={String(historyRetention)}
                    onChange={v => setData(d => ({...d, historyRetention: parseInt(v, 10)}))}
                    options={[
                        {label: __('7 days', 'radio-player'), value: '7'},
                        {label: __('30 days', 'radio-player'), value: '30'},
                        {label: __('90 days', 'radio-player'), value: '90'},
                        {label: __('1 year', 'radio-player'), value: '365'},
                        {label: __('Forever', 'radio-player'), value: '0'},
                    ]}
                    __nextHasNoMarginBottom
                />
            </Field>

            <Field label={__('Record when nobody is listening', 'radio-player')} pro description={__('Checks every station with history enabled once a minute in the background, so the log has no gaps. WP-Cron only runs when your site gets visits: for exact results, disable WP-Cron and add a server cron job that calls wp-cron.php every minute.', 'radio-player')}>
                <Toggle data={data} setData={setData} name="historyCollector" pro/>
            </Field>

            {radioPlayer.isPro && (
                <Field label={__('Delete history', 'radio-player')}>
                    <button type="button" className="button button-link-delete" onClick={clear}>{__('Delete all track history', 'radio-player')}</button>
                </Field>
            )}

            {radioPlayer.isPro && (
                <p className="description">
                    {__('Browse recorded songs and top tracks under', 'radio-player')}{' '}
                    <a href={`${radioPlayer.admin_url}admin.php?page=radio-player-statistics&tab=history`}>{__('Statistics › Song History', 'radio-player')}</a>.
                </p>
            )}

            {historyCollector && radioPlayer.isPro && (
                <p className="description">{__('Tip: check the collector status on the Diagnostics tab.', 'radio-player')}</p>
            )}
        </div>
    );
}
