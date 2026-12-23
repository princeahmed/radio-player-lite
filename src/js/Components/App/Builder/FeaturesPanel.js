/**
 * Builder › Features: grouped switch cards with search and an On/Off filter.
 */
import AppContext from "../../../contexts/AppContext";
import {showProModal} from "../../../includes/functions";
import {GROUPS} from "../Form/Features";
import Icon from "../../Dashboard/Icon";
import {PanelHead, PanelFoot, Seg, Switch, ProBadge} from "./ui";

const {useContext, useState} = React;
const {__, sprintf} = wp.i18n;

const ICONS = {
    show_title: 'music', show_artist: 'user', show_artwork: 'image', show_album: 'disc', show_listeners: 'users', player_status: 'signal',
    show_stations: 'list', show_history: 'history', show_favorites: 'heart', show_info: 'info',
    volume_control: 'volume', show_share: 'share', show_sleep: 'timer', show_links: 'search', show_lyrics: 'mic',
    show_quality: 'hq', show_cast: 'airplay', popup_icon: 'popup', show_visualizer: 'wave',
};
const TONES = ['green', 'indigo', 'amber'];

export default function FeaturesPanel({step, total, onBack, onNext}) {
    const isPro = !!radioPlayer.isPro;
    const {editData, setEditData} = useContext(AppContext);
    const [query, setQuery] = useState('');
    const [filter, setFilter] = useState('all');

    const value = item => (editData[item.key] === undefined ? !!item.def && (!item.pro || isPro) : !!editData[item.key]);
    const locked = item => item.pro && !isPro;

    const toggle = item => {
        if (locked(item)) {
            showProModal(__('Upgrade to PRO to use this feature.', 'radio-player'));
            return;
        }
        setEditData(data => ({...data, [item.key]: !value(item)}));
    };

    const setAll = (items, on) => setEditData(data => {
        const next = {...data};
        items.forEach(item => {
            if (!locked(item)) next[item.key] = on;
        });
        return next;
    });

    const q = query.trim().toLowerCase();
    const groups = GROUPS();

    return (
        <>
            <PanelHead icon="toggle" tone="amber" step={step} total={total}
                       title={__('Features', 'radio-player')}
                       desc={__('Turn on what your listeners need. Anything you leave off stays out of the way.', 'radio-player')}/>

            <div className="rp-b-toolbar">
                <label className="rp-b-search">
                    <Icon name="search" size={16}/>
                    <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder={__('Find a feature', 'radio-player')} aria-label={__('Find a feature', 'radio-player')}/>
                </label>
                <Seg value={filter} onChange={setFilter} label={__('Show', 'radio-player')} options={[
                    {value: 'all', icon: 'grid', label: __('All', 'radio-player')},
                    {value: 'on', icon: 'check', label: __('On', 'radio-player')},
                    {value: 'off', icon: 'off', label: __('Off', 'radio-player')},
                ]}/>
            </div>

            {groups.map((group, gi) => {
                const onCount = group.items.filter(value).length;
                const items = group.items.filter(item => {
                    if (q && !(`${item.label} ${item.desc}`.toLowerCase().includes(q))) return false;
                    if (filter === 'on' && !value(item)) return false;
                    if (filter === 'off' && value(item)) return false;
                    return true;
                });
                if (!items.length) return null;

                const allOn = group.items.filter(i => !locked(i)).every(value);
                const isPanels = gi === 1;

                return (
                    <section key={group.title} className="rp-b-fgroup">
                        <div className="rp-b-fgroup__head">
                            <div><b>{group.title}</b></div>
                            <span className="rp-b-chip">{sprintf(__('%1$d of %2$d on', 'radio-player'), onCount, group.items.length)}</span>
                            <button type="button" className="rp-b-link" onClick={() => setAll(group.items, !allOn)}>
                                <Icon name="toggle" size={14}/>{allOn ? __('Turn all off', 'radio-player') : __('Turn all on', 'radio-player')}
                            </button>
                        </div>
                        <div className="rp-b-fgrid">
                            {items.map(item => {
                                const on = value(item);
                                return (
                                    <div key={item.key} className={`rp-b-feature ${on ? 'is-on' : ''} ${locked(item) ? 'is-locked' : ''}`} onClick={() => toggle(item)}>
                                        <span className={`rp-b-ico is-${on ? TONES[gi] : 'muted'}`}><Icon name={ICONS[item.key] || 'toggle'} size={18}/></span>
                                        <span className="rp-b-feature__text">
                                            <b>{item.label}{locked(item) && <ProBadge/>}</b>
                                            <small>{item.desc}</small>
                                        </span>
                                        <span onClick={e => e.stopPropagation()}><Switch checked={on} label={item.label} onChange={() => toggle(item)}/></span>
                                    </div>
                                );
                            })}
                        </div>

                        {isPanels && isPro && value({key: 'show_history'}) && (!q || 'recently played'.includes(q)) && (
                            <div className="rp-b-inline-setting">
                                <span className="rp-b-ico is-indigo"><Icon name="history" size={16}/></span>
                                <span className="rp-b-inline-setting__label">{__('Songs shown in Recently played', 'radio-player')}</span>
                                <select value={editData.history_limit || 10} onChange={e => setEditData(data => ({...data, history_limit: parseInt(e.target.value, 10)}))}>
                                    {[3, 5, 10, 15, 20, 30, 50].map(n => <option key={n} value={n}>{n}</option>)}
                                </select>
                            </div>
                        )}
                    </section>
                );
            })}

            {groups.every(g => !g.items.some(item => (!q || `${item.label} ${item.desc}`.toLowerCase().includes(q)) && (filter === 'all' || (filter === 'on') === value(item)))) && (
                <div className="rp-b-empty">{__('No features match.', 'radio-player')}</div>
            )}

            <PanelFoot back={__('Look', 'radio-player')} onBack={onBack} next={__('Behavior', 'radio-player')} onNext={onNext}/>
        </>
    );
}
