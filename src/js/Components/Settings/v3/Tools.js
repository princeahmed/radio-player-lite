import Icon from "../../Dashboard/Icon";
import {Card, Row, Toggle, Select, Button, Note} from "./ui";

const {__, sprintf, _n} = wp.i18n;
const {useState, useEffect} = React;

function Health() {
    const [diag, setDiag] = useState(null);
    const [tests, setTests] = useState({});
    const [running, setRunning] = useState(false);

    const load = () => wp.apiFetch({path: '/radio-player/v1/diagnostics'}).then(setDiag).catch(e => setDiag({error: e.message}));
    useEffect(() => { load(); }, []);

    const testOne = st => wp.apiFetch({path: '/radio-player/v1/stream-test', method: 'POST', data: {stream: st.stream}})
        .then(r => setTests(t => ({...t, [st.uid]: r})))
        .catch(e => setTests(t => ({...t, [st.uid]: {reachable: false, errors: [e.message]}})));

    const runAll = async () => {
        setRunning(true);
        for (const st of (diag?.stations || [])) await testOne(st);
        setRunning(false);
    };

    const tone = s => ({ok: 'green', good: 'green', warning: 'amber', warn: 'amber', error: 'red', bad: 'red'}[s] || 'muted');
    const icon = s => ({ok: 'check', good: 'check', warning: 'warn', warn: 'warn', error: 'alert', bad: 'alert'}[s] || 'info');
    const stations = diag?.stations || [];
    const tested = stations.filter(s => tests[s.uid]);
    const failing = tested.filter(s => !tests[s.uid].reachable);

    return (
        <Card icon="pulse" tone="red" title={__('Health check', 'radio-player')}
              aside={<Button icon="refresh" busy={running} onClick={runAll} disabled={!stations.length}>{__('Test all streams', 'radio-player')}</Button>}>
            {!diag && <div className="rp-set-pad"><span className="rp-b-spinner"/></div>}
            {diag?.error && <div className="rp-set-pad"><Note icon="alert" tone="red">{diag.error}</Note></div>}
            {(diag?.checks || []).map(c => (
                <div key={c.id} className="rp-set-check">
                    <span className={`rp-set-ico is-${tone(c.status)}`}><Icon name={icon(c.status)} size={14}/></span>
                    <div><b>{c.label}</b><small>{c.value}{c.help ? ` · ${c.help}` : ''}</small></div>
                </div>
            ))}
            {!!stations.length && (
                <div className="rp-set-check">
                    <span className={`rp-set-ico is-${!tested.length ? 'muted' : failing.length ? 'amber' : 'green'}`}><Icon name={!tested.length ? 'radio' : failing.length ? 'warn' : 'check'} size={14}/></span>
                    <div>
                        <b>{__('Streams', 'radio-player')}</b>
                        <small>{tested.length
                            ? sprintf(__('%1$d of %2$d tested stations reachable', 'radio-player'), tested.length - failing.length, tested.length)
                            : sprintf(__('%d stations · run the test to check each stream', 'radio-player'), stations.length)}</small>
                    </div>
                </div>
            )}
            {stations.filter(s => tests[s.uid]).map(s => {
                const r = tests[s.uid];
                return (
                    <div key={s.uid} className="rp-set-check is-sub">
                        <span className={`rp-set-ico is-${r.reachable ? 'green' : 'amber'}`}><Icon name={r.reachable ? 'check' : 'warn'} size={13}/></span>
                        <div>
                            <b>{s.title}</b>
                            <small>{r.reachable
                                ? [r.format, r.bitrate ? `${r.bitrate} kbps` : '', r.provider ? sprintf(__('song info: %s', 'radio-player'), r.provider) : ''].filter(Boolean).join(' · ') || __('Reachable', 'radio-player')
                                : ((r.errors || [])[0] || __('Can’t reach this stream', 'radio-player'))}</small>
                        </div>
                        {!r.reachable && <a className="rp-b-btn rp-b-btn--xs rp-b-btn--line" href={`${radioPlayer.admin_url}admin.php?page=radio-player&id=${s.player}`}><Icon name="edit" size={13}/>{__('Open player', 'radio-player')}</a>}
                    </div>
                );
            })}
        </Card>
    );
}

export default function Tools({data, set, replaceAll}) {
    const [what, setWhat] = useState('all');
    const [busy, setBusy] = useState('');

    const doExport = () => {
        setBusy('export');
        wp.ajax.post('rp_get_export_data', {type: what, nonce: radioPlayer.nonce})
            .done(res => {
                const blob = new Blob([JSON.stringify(res)], {type: 'application/json'});
                const a = document.createElement('a');
                a.href = URL.createObjectURL(blob);
                a.download = `radio-player-${what}-${new Date().toISOString().slice(0, 10)}.json`;
                a.click();
                URL.revokeObjectURL(a.href);
            })
            .always(() => setBusy(''));
    };

    const doImport = () => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'application/json';
        input.onchange = () => {
            const file = input.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
                let json;
                try { json = JSON.parse(reader.result); } catch (e) {
                    Swal.fire({icon: 'error', title: __('That file isn’t a Radio Player export.', 'radio-player')});
                    return;
                }
                // An export is an object with a list of players and/or a map of settings.
                const isExport = json && typeof json === 'object' && !Array.isArray(json)
                    && (Array.isArray(json.players) || (json.settings && typeof json.settings === 'object' && !Array.isArray(json.settings)));

                if (!isExport) {
                    Swal.fire({icon: 'error', title: __('That file isn’t a Radio Player export.', 'radio-player')});
                    return;
                }

                setBusy('import');
                wp.ajax.post('rp_import_data', {data: json, nonce: radioPlayer.nonce})
                    .done((res = {}) => {
                        if (res.settings && json.settings) replaceAll({...data, ...json.settings}, true);

                        const lines = [];
                        if (res.players) lines.push(sprintf(_n('%d player added.', '%d players added.', res.players, 'radio-player'), res.players));
                        if (res.skipped) lines.push(sprintf(_n('%d player skipped: it is already on this site or has no stations.', '%d players skipped: they are already on this site or have no stations.', res.skipped, 'radio-player'), res.skipped));
                        if (res.limit) lines.push(sprintf(_n('%d player left out: the free version holds 10 players.', '%d players left out: the free version holds 10 players.', res.limit, 'radio-player'), res.limit));
                        if (res.settings) lines.push(__('Settings updated.', 'radio-player'));

                        Swal.fire({icon: res.players || res.settings ? 'success' : 'info', title: __('Import finished', 'radio-player'), text: lines.join(' ')});
                    })
                    .fail(error => Swal.fire({icon: 'error', title: typeof error === 'string' && error ? error : __('Import failed.', 'radio-player')}))
                    .always(() => setBusy(''));
            };
            reader.readAsText(file);
        };
        input.click();
    };

    const doReset = () => {
        Swal.fire({
            title: __('Reset all settings?', 'radio-player'),
            text: __('Every setting goes back to its default. Your players are kept. Export first if you might want them back.', 'radio-player'),
            icon: 'warning', showCancelButton: true, confirmButtonText: __('Reset settings', 'radio-player'),
        }).then(r => r.isConfirmed && replaceAll({autoSave: data.autoSave}, true));
    };

    return (
        <>
            <Card icon="check" tone="green" title={__('Saving', 'radio-player')}>
                <Row id="autoSave" title={__('Save changes automatically', 'radio-player')} desc={__('Settings save a moment after you change them. Turn off to review before saving.', 'radio-player')}>
                    <Toggle value={data.autoSave !== false} label={__('Save changes automatically', 'radio-player')} onChange={v => set({autoSave: v})}/>
                </Row>
            </Card>

            <Health/>

            <div className="rp-set-tools">
                <div className="rp-set-tool">
                    <span className="rp-set-ico is-muted is-lg"><Icon name="download" size={18}/></span>
                    <b>{__('Export', 'radio-player')}</b>
                    <small>{__('Download players and settings as one file to back up or move to another site.', 'radio-player')}</small>
                    <Select width="100%" value={what} label={__('What to export', 'radio-player')} onChange={setWhat} options={[
                        {value: 'all', label: __('Players and settings', 'radio-player')},
                        {value: 'players', label: __('Players only', 'radio-player')},
                        {value: 'settings', label: __('Settings only', 'radio-player')},
                    ]}/>
                    <Button icon="download" busy={busy === 'export'} onClick={doExport}>{__('Export file', 'radio-player')}</Button>
                </div>
                <div className="rp-set-tool">
                    <span className="rp-set-ico is-muted is-lg"><Icon name="upload" size={18}/></span>
                    <b>{__('Import', 'radio-player')}</b>
                    <small>{__('Bring in a file exported from Radio Player. Imported settings replace the current ones.', 'radio-player')}</small>
                    <Button icon="plus" busy={busy === 'import'} onClick={doImport}>{__('Choose file', 'radio-player')}</Button>
                </div>
                <div className="rp-set-tool">
                    <span className="rp-set-ico is-muted is-lg"><Icon name="undo" size={18}/></span>
                    <b>{__('Reset settings', 'radio-player')}</b>
                    <small>{__('Put every setting back to its default. Players are kept.', 'radio-player')}</small>
                    <Button icon="undo" tone="danger-soft" onClick={doReset}>{__('Reset…', 'radio-player')}</Button>
                </div>
            </div>

            <Card icon="trash" title={__('Deleting the plugin', 'radio-player')}>
                <Row id="deleteDataOnUninstall" title={__('Remove all data when Radio Player is deleted', 'radio-player')} desc={__('Off: players, statistics, song history and settings stay in the database, so nothing is lost when you switch between the free and PRO version. Turn on only before you delete the plugin for good.', 'radio-player')}>
                    <Toggle value={!!data.deleteDataOnUninstall} label={__('Remove all data when Radio Player is deleted', 'radio-player')} onChange={v => set({deleteDataOnUninstall: v})}/>
                </Row>
            </Card>
        </>
    );
}
