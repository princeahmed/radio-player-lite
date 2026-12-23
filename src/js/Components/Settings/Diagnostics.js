import {SectionHeader} from "./Field";

const {useState, useEffect} = React;
const {Spinner} = wp.components;
const {__} = wp.i18n;

export default function Diagnostics() {
    const [data, setData] = useState(null);
    const [testing, setTesting] = useState({});
    const [results, setResults] = useState({});

    useEffect(() => {
        wp.apiFetch({path: '/radio-player/v1/diagnostics'}).then(setData).catch(e => setData({error: e.message}));
    }, []);

    const test = (station) => {
        setTesting(t => ({...t, [station.uid]: true}));
        wp.apiFetch({path: '/radio-player/v1/stream-test', method: 'POST', data: {stream: station.stream}})
            .then(r => setResults(res => ({...res, [station.uid]: r})))
            .catch(e => setResults(res => ({...res, [station.uid]: {errors: [e.message], warnings: []}})))
            .finally(() => setTesting(t => ({...t, [station.uid]: false})));
    };

    return (
        <div className="tab-content rp-diagnostics">
            <SectionHeader icon="tools" title={__('Diagnostics', 'radio-player')}/>

            {!data && <Spinner/>}
            {data?.error && <p className="rp-tester__error">{data.error}</p>}

            {data?.checks && (
                <table className="widefat striped rp-diag-table">
                    <tbody>
                    {data.checks.map(check => (
                        <tr key={check.id}>
                            <td className="rp-diag-status"><span className={`rp-dot rp-dot--${check.status}`}/></td>
                            <th>{check.label}</th>
                            <td>
                                {check.value}
                                {check.help && <p className="description">{check.help}</p>}
                            </td>
                        </tr>
                    ))}
                    </tbody>
                </table>
            )}

            {data?.stations && (
                <>
                    <h3 className="rp-diag-heading">{__('Stations', 'radio-player')}</h3>
                    <table className="widefat striped rp-diag-table">
                        <thead>
                        <tr>
                            <th>{__('Station', 'radio-player')}</th>
                            <th>{__('Player', 'radio-player')}</th>
                            <th>{__('History', 'radio-player')}</th>
                            <th>{__('Test', 'radio-player')}</th>
                        </tr>
                        </thead>
                        <tbody>
                        {data.stations.map(station => {
                            const r = results[station.uid];
                            const np = r?.now_playing;

                            return (
                                <tr key={station.uid}>
                                    <td>
                                        <strong>{station.title}</strong>
                                        <div className="rp-diag-url">{station.stream}</div>
                                        {r && (
                                            <div className="rp-diag-result">
                                                {r.reachable ? <span className="rp-ok">{__('Reachable', 'radio-player')}</span> : <span className="rp-bad">{__('Not reachable', 'radio-player')}</span>}
                                                {r.format && <span>{r.format}{r.bitrate ? ` · ${r.bitrate} kbps` : ''}</span>}
                                                {r.provider && <span>{__('Metadata:', 'radio-player')} {r.provider}</span>}
                                                {np?.title && <span>“{np.artist ? `${np.artist} – ` : ''}{np.title}”</span>}
                                                {(r.errors || []).concat(r.warnings || []).map((m, i) => <p key={i} className="description">{m}</p>)}
                                            </div>
                                        )}
                                    </td>
                                    <td>#{station.player}</td>
                                    <td>{station.history ? __('On', 'radio-player') : '—'}</td>
                                    <td>
                                        <button type="button" className="button" onClick={() => test(station)} disabled={testing[station.uid]}>
                                            {testing[station.uid] ? __('Testing…', 'radio-player') : __('Test', 'radio-player')}
                                        </button>
                                    </td>
                                </tr>
                            );
                        })}
                        </tbody>
                    </table>
                </>
            )}
        </div>
    );
}
