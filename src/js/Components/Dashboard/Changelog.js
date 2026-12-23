import Icon from "./Icon";
import {data} from "./helpers";

const {useState, useEffect, useRef} = React;
const {__, _n, sprintf} = wp.i18n;

const TYPES = () => ({
    new: {tag: __('NEW', 'radio-player'), icon: 'sparkle', count: n => sprintf(_n('%d new', '%d new', n, 'radio-player'), n)},
    improved: {tag: __('IMPROVED', 'radio-player'), icon: 'trendUp', count: n => sprintf(_n('%d improved', '%d improved', n, 'radio-player'), n)},
    fix: {tag: __('FIXED', 'radio-player'), icon: 'wrench', count: n => sprintf(_n('%d fix', '%d fixes', n, 'radio-player'), n)},
    security: {tag: __('SECURITY', 'radio-player'), icon: 'shield', count: n => sprintf(_n('%d security', '%d security', n, 'radio-player'), n)},
});

const PAGE = 6;

export function openChangelog() {
    window.dispatchEvent(new Event('rp-dash-changelog'));
}

function summaryOf(version) {
    if (version.summary) return version.summary;
    const first = version.items[0];
    return first ? first.text : sprintf(__('Version %s', 'radio-player'), version.version);
}

/**
 * The readme writes dates as dd-mm-yyyy. Show them in the site language ("5 Oct 2026").
 */
function niceDate(raw) {
    const m = /^(\d{1,2})-(\d{1,2})-(\d{4})$/.exec(raw || '');
    if (!m) return raw || '';

    const date = new Date(+m[3], +m[2] - 1, +m[1]);
    if (isNaN(date.getTime())) return raw;

    try {
        return date.toLocaleDateString(document.documentElement.lang || undefined, {day: 'numeric', month: 'short', year: 'numeric'});
    } catch (e) {
        return raw;
    }
}

/**
 * Items of one release, grouped by type in a fixed order.
 */
function groupsOf(version, types) {
    return Object.keys(types)
        .map(key => ({key, items: version.items.filter(i => i.type === key)}))
        .filter(g => g.items.length);
}

function Groups({groups, types}) {
    return groups.map(g => (
        <div key={g.key} className="rp-cl__group">
            <span className={`rp-cl__tag is-${g.key}`}><Icon name={types[g.key].icon} size={12}/>{types[g.key].tag}</span>
            <ul className={`rp-cl__list is-${g.key}`}>
                {g.items.map((item, i) => <li key={i}>{item.text}</li>)}
            </ul>
        </div>
    ));
}

export default function Changelog() {
    const d = data();
    const versions = d.changelog || [];
    const types = TYPES();

    const [open, setOpen] = useState(false);
    const [expanded, setExpanded] = useState([]);
    const [limit, setLimit] = useState(PAGE);
    const closeRef = useRef(null);

    useEffect(() => {
        const show = () => setOpen(true);
        window.addEventListener('rp-dash-changelog', show);
        return () => window.removeEventListener('rp-dash-changelog', show);
    }, []);

    useEffect(() => {
        if (!open) return;
        const onKey = (e) => e.key === 'Escape' && setOpen(false);
        document.addEventListener('keydown', onKey);
        document.body.classList.add('rp-dash-noscroll');
        setTimeout(() => closeRef.current && closeRef.current.focus(), 0);
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.classList.remove('rp-dash-noscroll');
        };
    }, [open]);

    if (!open) return null;

    const latest = versions[0];
    const older = versions.slice(1, limit);
    const upToDate = latest && latest.version === d.version;
    const latestGroups = latest ? groupsOf(latest, types) : [];

    const toggle = (ver) => setExpanded(list => list.includes(ver) ? list.filter(x => x !== ver) : [...list, ver]);

    return (
        <div className="rp-cl" role="presentation" onMouseDown={e => e.target === e.currentTarget && setOpen(false)}>
            <div className="rp-cl__dialog" role="dialog" aria-modal="true" aria-labelledby="rp-cl-title">
                <header className="rp-cl__head">
                    <span className="rp-cl__ico" aria-hidden="true"><Icon name="gift" size={22} strokeWidth={1.75}/></span>
                    <div>
                        <h2 id="rp-cl-title">{__('What’s new in Radio Player', 'radio-player')}</h2>
                        <p>
                            <span>{sprintf(__('You’re on version %s', 'radio-player'), d.version)}</span>
                            {upToDate && <span className="rp-cl__ok"><Icon name="check" size={12} strokeWidth={2.5}/>{__('Up to date', 'radio-player')}</span>}
                        </p>
                    </div>
                    <button ref={closeRef} type="button" className="rp-cl__close" onClick={() => setOpen(false)} aria-label={__('Close', 'radio-player')}>
                        <Icon name="close" size={18}/>
                    </button>
                </header>

                <div className="rp-cl__body">
                    {!latest && <p className="rp-cl__empty">{__('No release notes found.', 'radio-player')}</p>}

                    {!!latest && (
                        <section className="rp-cl__latest">
                            <div className="rp-cl__lhead">
                                <h3>{sprintf(__('Version %s', 'radio-player'), latest.version)}</h3>
                                <span className="rp-cl__pill"><Icon name="tag" size={12}/>{__('Latest release', 'radio-player')}</span>
                                {!!latest.date && <small>{niceDate(latest.date)}</small>}
                            </div>
                            {!!latest.summary && <p className="rp-cl__sum">{latest.summary}</p>}
                            <Groups groups={latestGroups} types={types}/>
                        </section>
                    )}

                    {older.length > 0 && (
                        <section className="rp-cl__older">
                            <h3>{__('Earlier releases', 'radio-player')}</h3>
                            <div className="rp-cl__acc">
                                {older.map(v => {
                                    const isOpen = expanded.includes(v.version);
                                    const groups = groupsOf(v, types);

                                    return (
                                        <div key={v.version} className={`rp-cl__item ${isOpen ? 'is-open' : ''}`}>
                                            <button type="button" className="rp-cl__row" aria-expanded={isOpen} onClick={() => toggle(v.version)}>
                                                <span className="rp-cl__ver">{v.version}</span>
                                                <span className="rp-cl__title">
                                                    <b>{summaryOf(v)}</b>
                                                    <span className="rp-cl__meta">
                                                        {!!v.date && <span>{niceDate(v.date)}</span>}
                                                        {groups.map(g => (
                                                            <span key={g.key}><i className={`rp-cl__dot is-${g.key}`}/>{types[g.key].count(g.items.length)}</span>
                                                        ))}
                                                    </span>
                                                </span>
                                                <span className="rp-cl__chev"><Icon name="down" size={16}/></span>
                                            </button>

                                            {isOpen && (
                                                <div className="rp-cl__content">
                                                    <Groups groups={groups} types={types}/>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>

                            {limit < versions.length && (
                                <div className="rp-cl__more">
                                    <button type="button" className="rp-dash-btn rp-dash-btn--line rp-dash-btn--sm" onClick={() => setLimit(l => l + PAGE)}>
                                        <Icon name="down"/>{__('Show older versions', 'radio-player')}
                                    </button>
                                </div>
                            )}
                        </section>
                    )}
                </div>

                <footer className="rp-cl__foot">
                    <button type="button" className="rp-dash-btn rp-dash-btn--primary" onClick={() => setOpen(false)}>
                        <Icon name="check" strokeWidth={2.25}/>{__('Got it', 'radio-player')}
                    </button>
                </footer>
            </div>
        </div>
    );
}
