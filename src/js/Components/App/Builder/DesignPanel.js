/**
 * Builder › Look: Layout (structure) then Style (colors & finish + fine-tune).
 */
import AppContext from "../../../contexts/AppContext";
import {showProModal} from "../../../includes/functions";
import {STYLES, STYLE_CATEGORIES, STYLE_OVERRIDES, POPULAR_LAYOUTS, DARK_LAYOUTS, getStyle, defaultAccent} from "../../../includes/styles";
import LookMini from "../../../includes/LookMini";
import {LAYOUT_OPTIONS, ALL_LAYOUTS, SKIN_LAYOUT} from "../Form/Design";
import Icon from "../../Dashboard/Icon";
import ColorField from "./ColorField";
import FineTune from "./FineTune";
import {PanelHead, PanelFoot, Seg, ProBadge} from "./ui";

const {useContext, useState} = React;
const {__, sprintf} = wp.i18n;

const ACCENTS = ['#0067c0', '#15803d', '#4f46e5', '#9333ea', '#db2777', '#ea580c', '#e11d48', '#0f172a'];

function Tile({on, locked, onClick, children, title, desc}) {
    return (
        <button type="button" aria-pressed={on} className={`rp-b-style ${on ? 'is-on' : ''} ${locked ? 'is-locked' : ''}`} onClick={onClick}>
            {children}
            <span className="rp-b-style__meta">
                <b>{title}{locked && <ProBadge/>}</b>
                <small>{desc}</small>
            </span>
            {on && <span className="rp-b-layout__check"><Icon name="check" size={12} strokeWidth={3.2}/></span>}
        </button>
    );
}

function GroupHead({icon, tone, title, desc}) {
    return (
        <div className="rp-b-group">
            <span className={`rp-b-ico is-${tone}`}><Icon name={icon} size={16}/></span>
            <span className="rp-b-group__text"><b>{title}</b><small>{desc}</small></span>
        </div>
    );
}

export default function DesignPanel({step, total, onBack, onNext}) {
    const isPro = !!radioPlayer.isPro;
    const {editData, setEditData} = useContext(AppContext);
    const {
        layout = SKIN_LAYOUT[editData.skin] || 'bar',
        theme_mode = 'light',
        accent_color = '',
        accent_adaptive = false,
        density = 'comfortable',
    } = editData;
    const styleId = editData.style || '';

    const [cat, setCat] = useState('all');
    const set = patch => setEditData(data => ({...data, ...patch}));

    const styles = STYLES();
    const current = getStyle(styleId);
    const shown = cat === 'all' ? styles : styles.filter(s => s.cat === cat || s.id === '');
    const layoutInfo = ALL_LAYOUTS().find(l => l.id === layout) || {};
    const accentMode = accent_adaptive ? 'artwork' : (accent_color ? 'custom' : 'style');
    const baseAccent = defaultAccent(layout, styleId);
    const alwaysDark = styleId ? current.dark : DARK_LAYOUTS.includes(layout);

    const pickLayout = opt => {
        if (opt.pro && !isPro) {
            showProModal(__('Upgrade to PRO to use this layout.', 'radio-player'));
            return;
        }
        set({layout: opt.id});
    };

    const pickStyle = s => {
        if (s.pro && !isPro) {
            showProModal(__('Upgrade to PRO to use this style.', 'radio-player'));
            return;
        }
        if (s.id !== styleId) set({style: s.id, ...STYLE_OVERRIDES});
    };

    const pickColor = c => set({accent_color: c, accent_adaptive: false});
    const setAccentMode = mode => {
        if (mode === 'style') return set({accent_color: '', accent_adaptive: false});
        if (mode === 'custom') return set({accent_color: accent_color || baseAccent, accent_adaptive: false});
        if (!isPro) {
            showProModal(__('Upgrade to PRO to match the accent to the song artwork.', 'radio-player'));
            return;
        }
        set({accent_adaptive: true, accent_color: ''});
    };

    const layoutTile = opt => (
        <Tile key={opt.id} on={layout === opt.id} locked={opt.pro && !isPro} onClick={() => pickLayout(opt)} title={opt.title} desc={opt.desc}>
            <LookMini layout={opt.id}/>
        </Tile>
    );

    return (
        <>
            <PanelHead icon="palette" tone="indigo" step={step} total={total}
                       title={__('Look', 'radio-player')}
                       desc={__('First pick a layout for the structure, then a style for colors and finish.', 'radio-player')}/>

            <section className="rp-b-look">
                <GroupHead icon="grid" tone="indigo" title={__('Layout', 'radio-player')}
                           desc={__('The structure: which parts show and how they’re arranged', 'radio-player')}/>

                <div className="rp-b-field">
                    <span className="rp-b-sublabel">{__('Inspired by popular players', 'radio-player')}</span>
                    <div className="rp-b-styles">{POPULAR_LAYOUTS().map(layoutTile)}</div>
                </div>
                <div className="rp-b-field">
                    <span className="rp-b-sublabel">{__('Classic', 'radio-player')}</span>
                    <div className="rp-b-styles">{LAYOUT_OPTIONS().map(layoutTile)}</div>
                </div>

                <div className="rp-b-field rp-b-field--half">
                    <span className="rp-b-label">{__('Size', 'radio-player')}</span>
                    <Seg full value={density} label={__('Size', 'radio-player')}
                         options={[
                             {value: 'compact', icon: 'compact', label: __('Compact', 'radio-player')},
                             {value: 'comfortable', icon: 'comfy', label: __('Comfortable', 'radio-player')},
                         ]}
                         onChange={value => set({density: value})}/>
                </div>
            </section>

            <section className="rp-b-look">
                <GroupHead icon="palette" tone="pink" title={__('Style', 'radio-player')}
                           desc={__('Colors and finish, then fine-tune. The layout stays the same.', 'radio-player')}/>

                <div className="rp-b-field">
                    <div className="rp-b-field__head">
                        <span className="rp-b-label">{__('Colors', 'radio-player')} <em>· {sprintf(__('shown as %s', 'radio-player'), layoutInfo.title || '')}</em></span>
                        <div className="rp-b-filter" role="tablist" aria-label={__('Filter styles', 'radio-player')}>
                            {STYLE_CATEGORIES().map(c => (
                                <button key={c.id} type="button" role="tab" aria-selected={cat === c.id} className={cat === c.id ? 'is-on' : ''} onClick={() => setCat(c.id)}>{c.label}</button>
                            ))}
                        </div>
                    </div>
                    <div className="rp-b-styles">
                        {shown.map(s => (
                            <Tile key={s.id || 'default'} on={styleId === s.id} locked={s.pro && !isPro} onClick={() => pickStyle(s)} title={s.title} desc={s.desc}>
                                <LookMini layout={layout} style={s.id} accent={accent_color || undefined}/>
                            </Tile>
                        ))}
                    </div>
                </div>

                <div className="rp-b-field">
                    <span className="rp-b-label">{__('Theme', 'radio-player')}</span>
                    <Seg full value={theme_mode} label={__('Theme', 'radio-player')}
                         options={[
                             {value: 'light', icon: 'sun', label: __('Light', 'radio-player')},
                             {value: 'dark', icon: 'moon', label: __('Dark', 'radio-player')},
                             {value: 'auto', icon: 'monitor', label: __('Match device', 'radio-player')},
                         ]}
                         onChange={value => {
                             const patch = {theme_mode: value};
                             if (value !== 'light') Object.assign(patch, {bg_color: '', text_color: '', bg_type: 'color'});
                             set(patch);
                         }}/>
                    {alwaysDark && <span className="rp-b-hint">{sprintf(__('%s always uses dark colors.', 'radio-player'), styleId ? current.title : layoutInfo.title)}</span>}
                </div>

                <div className="rp-b-field">
                    <div className="rp-b-field__head">
                        <span className="rp-b-label">{__('Accent color', 'radio-player')}</span>
                        <span className="rp-b-field__aside">{__('Buttons, progress and highlights', 'radio-player')}</span>
                    </div>
                    <Seg full value={accentMode} label={__('Accent source', 'radio-player')} onChange={setAccentMode} options={[
                        {value: 'style', icon: 'wand', label: __('Style default', 'radio-player')},
                        {value: 'custom', icon: 'palette', label: __('Custom', 'radio-player')},
                        {value: 'artwork', icon: 'image', label: <>{__('Artwork', 'radio-player')}{!isPro && <ProBadge/>}</>},
                    ]}/>
                    <div className={`rp-b-accentbox is-${accentMode}`}>
                        {accentMode === 'artwork' && (
                            <div className="rp-b-accentbox__note">
                                <span className="rp-b-accentbox__art"/>
                                <span><b>{__('Follows each song’s artwork', 'radio-player')}</b><small>{__('Pick a color below to use a fixed accent instead.', 'radio-player')}</small></span>
                            </div>
                        )}
                        <div className="rp-b-accents" role="radiogroup" aria-label={__('Accent color', 'radio-player')}>
                            {ACCENTS.map(c => {
                                const on = accentMode === 'custom' && (accent_color || '').toLowerCase() === c;
                                return (
                                    <button key={c} type="button" role="radio" aria-checked={on} aria-label={c}
                                            className={`rp-b-accent ${on ? 'is-on' : ''}`} style={{background: c, '--c': c}}
                                            onClick={() => pickColor(c)}>
                                        {on && <Icon name="check" size={13} strokeWidth={3}/>}
                                    </button>
                                );
                            })}
                        </div>
                        <ColorField label={__('Accent color', 'radio-player')}
                                    value={accentMode === 'custom' ? accent_color : ''}
                                    placeholder={baseAccent}
                                    note={accentMode === 'custom' ? '' : (accentMode === 'artwork' ? __('From artwork', 'radio-player') : sprintf(__('%s default', 'radio-player'), styleId ? current.title : layoutInfo.title))}
                                    alpha={false}
                                    allowReset={accentMode === 'custom'}
                                    onChange={v => v ? pickColor(v) : set({accent_color: '', accent_adaptive: false})}/>
                    </div>
                    <span className="rp-b-hint rp-b-hint--icon"><Icon name="info" size={14}/>
                        <span>{__('Only one source is used at a time. Picking a color switches off Artwork; turning Artwork on clears the custom color.', 'radio-player')}</span>
                    </span>
                </div>

                <FineTune/>
            </section>

            <PanelFoot back={__('Stations', 'radio-player')} onBack={onBack} next={__('Features', 'radio-player')} onNext={onNext}/>
        </>
    );
}
