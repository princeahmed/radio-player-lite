/**
 * Builder › Look › Fine-tune.
 * Small overrides on top of the chosen style. Same config keys as 2.x.
 */
import AppContext from "../../../contexts/AppContext";
import Uploader from "../Form/Uploader";
import ColorField from "./ColorField";
import Icon from "../../Dashboard/Icon";
import {Seg, ProBadge} from "./ui";
import {showProModal} from "../../../includes/functions";
import {getStyle, lookColors, STYLE_OVERRIDES} from "../../../includes/styles";
import {ALL_LAYOUTS} from "../Form/Design";

const {useContext, useState} = React;
const {__, sprintf, _n} = wp.i18n;
let {GradientPicker, __experimentalGradientPicker: GradientPicker2} = wp.components;
if (!GradientPicker) GradientPicker = GradientPicker2;

const GRADIENTS = [
    'linear-gradient(135deg, #E3FDF5 0%, #FFE6FA 100%)',
    'linear-gradient(135deg, #61E89D 0%, #2DCA74 100%)',
    'linear-gradient(135deg, #CE80FF 0%, #8A75FF 100%)',
    'linear-gradient(135deg, #F7CCDC 0%, #FD80D2 100%)',
    'linear-gradient(135deg, #8D7DFE 0%, #6FB9FF 100%)',
    'linear-gradient(135deg, #FFCDA3 0%, #FD6C87 100%)',
    'linear-gradient(135deg, #0F766E 0%, #4C1D95 100%)',
    'linear-gradient(135deg, #0F172A 0%, #334155 100%)',
].map(gradient => ({gradient}));

const CORNERS = () => [
    {value: 0, label: __('Square', 'radio-player')},
    {value: 6, label: __('Soft', 'radio-player')},
    {value: 14, label: __('Round', 'radio-player')},
    {value: 24, label: __('Pill', 'radio-player')},
];

const SHADOWS = () => [
    {value: 'none', label: __('None', 'radio-player'), sh: 'inset 0 0 0 1px #e2e8f0'},
    {value: 'soft', label: __('Soft', 'radio-player'), sh: '0 2px 6px rgba(0,0,0,.12)'},
    {value: 'medium', label: __('Medium', 'radio-player'), sh: '0 6px 14px rgba(0,0,0,.18)'},
    {value: 'strong', label: __('Strong', 'radio-player'), sh: '0 12px 22px rgba(0,0,0,.28)'},
    {value: 'custom', label: __('Custom', 'radio-player'), sh: '0 0 0 1px #c7d2fe, 0 4px 10px rgba(79,70,229,.3)'},
];

function Range({value, min, max, step = 1, unit = 'px', onChange, label, placeholder}) {
    const num = value === '' || value === undefined || value === null || isNaN(parseInt(value)) ? '' : parseInt(value);
    const pct = num === '' ? 0 : Math.max(0, Math.min(100, ((num - min) / (max - min)) * 100));
    return (
        <div className="rp-b-range">
            <input type="range" min={min} max={max} step={step} value={num === '' ? min : num} aria-label={label}
                   style={{'--p': `${pct}%`}} className={num === '' ? 'is-empty' : ''}
                   onChange={e => onChange(parseInt(e.target.value))}/>
            <label className="rp-b-range__num">
                <input type="number" min={min} max={max} step={step} value={num} placeholder={placeholder} aria-label={label}
                       onChange={e => onChange(e.target.value === '' ? '' : parseInt(e.target.value))}/>
                <span>{unit}</span>
            </label>
        </div>
    );
}

function Row({icon, title, right, children, changed, onReset}) {
    return (
        <div className="rp-b-ft__row">
            <div className="rp-b-ft__row-head">
                <span className="rp-b-ft__row-ico"><Icon name={icon} size={16}/></span>
                <b>{title}</b>
                {changed && <span className="rp-b-ft__changed">{__('Changed', 'radio-player')}</span>}
                {changed && onReset && (
                    <button type="button" className="rp-b-ft__reset-one" onClick={onReset} title={__('Back to the style', 'radio-player')} aria-label={sprintf(__('Reset %s', 'radio-player'), title)}>
                        <Icon name="undo" size={14}/>
                    </button>
                )}
                {right}
            </div>
            {children}
        </div>
    );
}

export function countOverrides(d) {
    let n = 0;
    if (d.width || d.width_mobile) n++;
    if (d.height || d.height_mobile) n++;
    if (d.border_radius !== undefined && d.border_radius !== '' && d.border_radius !== null) n++;
    if ((d.bg_type && d.bg_type !== 'color') || d.bg_color) n++;
    if (d.text_color) n++;
    if (d.shadow_preset || d.box_shadow) n++;
    return n;
}

export default function FineTune() {
    const isPro = !!radioPlayer.isPro;
    const {editData, setEditData} = useContext(AppContext);
    const [open, setOpen] = useState(false);

    const d = editData;
    const set = patch => setEditData(data => ({...data, ...patch}));
    const style = getStyle(d.style);
    const colors = lookColors(d.layout || 'bar', d.style);
    const baseName = d.style ? style.title : ((ALL_LAYOUTS().find(l => l.id === d.layout) || {}).title || style.title);
    const device = d.width_device || 'desktop';
    const widthKey = device === 'mobile' ? 'width_mobile' : 'width';
    const widthVal = d[widthKey] || '';
    const ignoresWidth = ['hero', 'grid'].includes(d.layout);
    const heightKey = device === 'mobile' ? 'height_mobile' : 'height';
    const heightVal = d[heightKey] || '';
    const shortAlready = ['bar', 'button', 'streaming', 'retro'].includes(d.layout || 'bar');

    const proGuard = msg => () => {
        if (isPro) return true;
        showProModal(msg);
        return false;
    };
    const bgGuard = proGuard(__('Upgrade to PRO to customize the player background.', 'radio-player'));
    const textGuard = proGuard(__('Upgrade to PRO to customize the player colors.', 'radio-player'));

    const bgMode = d.bg_type === 'image' ? 'image' : d.bg_type === 'blur' ? 'blur' : !d.bg_color ? 'style' : d.color_type === 'gradient' ? 'gradient' : 'color';
    const setBgMode = mode => {
        if (mode === 'style') return set({bg_type: 'color', color_type: 'solid', bg_color: ''});
        if (!bgGuard()) return;
        if (mode === 'color') set({bg_type: 'color', color_type: 'solid', bg_color: d.color_type === 'solid' && d.bg_color ? d.bg_color : '#ffffff'});
        if (mode === 'gradient') set({bg_type: 'color', color_type: 'gradient', bg_color: d.color_type === 'gradient' && d.bg_color ? d.bg_color : GRADIENTS[4].gradient});
        if (mode === 'image') set({bg_type: 'image'});
        if (mode === 'blur') set({bg_type: 'blur'});
    };

    const shadow = d.shadow_preset || (d.box_shadow ? 'custom' : '');
    const radius = d.border_radius === undefined || d.border_radius === null ? '' : d.border_radius;
    const count = countOverrides(d);

    return (
        <div className={`rp-b-ft ${open ? 'is-open' : ''}`}>
            <div className="rp-b-ft__head">
                <button type="button" className="rp-b-ft__toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
                    <span className="rp-b-ico is-indigo"><Icon name="sliders" size={17}/></span>
                    <span className="rp-b-ft__titles">
                        <b>{__('Fine-tune', 'radio-player')}</b>
                        <small>{count
                            ? <>{sprintf(_n('%d change on top of', '%d changes on top of', count, 'radio-player'), count)} <em>{baseName}</em></>
                            : __('Width, corners, background, text and shadow', 'radio-player')}</small>
                    </span>
                </button>
                {count > 0 && (
                    <button type="button" className="rp-b-btn rp-b-btn--ghost rp-b-btn--xs" onClick={() => set({...STYLE_OVERRIDES, width: '', width_mobile: '', height: '', height_mobile: ''})}>
                        <Icon name="undo" size={13}/>{__('Reset to style', 'radio-player')}
                    </button>
                )}
                <button type="button" className="rp-b-ft__chev" onClick={() => setOpen(!open)} aria-label={open ? __('Collapse', 'radio-player') : __('Expand', 'radio-player')}>
                    <Icon name="chevron" size={16}/>
                </button>
            </div>

            {open && (
                <div className="rp-b-ft__body">
                    <Row icon="width" title={__('Width', 'radio-player')} changed={!!(d.width || d.width_mobile)} onReset={() => set({width: '', width_mobile: ''})}
                         right={<Seg value={device} label={__('Device', 'radio-player')} onChange={v => set({width_device: v})} options={[
                             {value: 'desktop', icon: 'monitor', title: __('Desktop', 'radio-player')},
                             {value: 'mobile', icon: 'phone', title: __('Mobile', 'radio-player')},
                         ]}/>}>
                        {ignoresWidth
                            ? <p className="rp-b-hint">{__('This layout always fills the width of its container.', 'radio-player')}</p>
                            : <>
                                {widthVal !== 'full' && (
                                    <Range value={widthVal} min={device === 'mobile' ? 200 : 240} max={device === 'mobile' ? 500 : 1000} step={5} label={__('Width', 'radio-player')}
                                           placeholder={__('Auto', 'radio-player')} onChange={v => set({[widthKey]: v})}/>
                                )}
                                <div className="rp-b-chips" role="radiogroup" aria-label={__('Width presets', 'radio-player')}>
                                    {[['', __('Auto', 'radio-player')], [320, '320'], [420, '420'], [560, '560'], ['full', __('Full width', 'radio-player')]].map(([v, l]) => (
                                        <button key={l} type="button" role="radio" aria-checked={String(widthVal) === String(v)}
                                                className={`rp-b-chipbtn ${String(widthVal) === String(v) ? 'is-on' : ''}`} onClick={() => set({[widthKey]: v})}>{l}</button>
                                    ))}
                                </div>
                            </>}
                    </Row>

                    <Row icon="height" title={__('Height', 'radio-player')} changed={!!(d.height || d.height_mobile)} onReset={() => set({height: '', height_mobile: ''})}
                         right={<Seg value={device} label={__('Device', 'radio-player')} onChange={v => set({width_device: v})} options={[
                             {value: 'desktop', icon: 'monitor', title: __('Desktop', 'radio-player')},
                             {value: 'mobile', icon: 'phone', title: __('Mobile', 'radio-player')},
                         ]}/>}>
                        {shortAlready
                            ? <p className="rp-b-hint">{__('This layout is already as short as it gets. Pick a taller layout to change its height.', 'radio-player')}</p>
                            : <>
                                <div className="rp-b-chips" role="radiogroup" aria-label={__('Height', 'radio-player')}>
                                    {[['', __('Auto', 'radio-player')], ['medium', __('Medium', 'radio-player')], ['short', __('Short', 'radio-player')], ['shortest', __('Shortest', 'radio-player')]].map(([v, l]) => (
                                        <button key={l} type="button" role="radio" aria-checked={heightVal === v}
                                                className={`rp-b-chipbtn ${heightVal === v ? 'is-on' : ''}`} onClick={() => set({[heightKey]: v})}>{l}</button>
                                    ))}
                                </div>
                                <p className="rp-b-hint">{device === 'mobile'
                                    ? __('Phones only. Makes the artwork smaller and the spacing tighter, so the player takes less room on small screens. Short and Shortest also hide the visualizer and extra song details.', 'radio-player')
                                    : __('Makes the artwork smaller and the spacing tighter. Short and Shortest also hide the visualizer and extra song details.', 'radio-player')}</p>
                            </>}
                    </Row>

                    <Row icon="corner" title={__('Corners', 'radio-player')} changed={radius !== ''} onReset={() => set({border_radius: ''})}
                         right={radius === '' ? <span className="rp-b-ft__meta">{__('From style', 'radio-player')}</span> : null}>
                        <div className="rp-b-tiles">
                            {CORNERS().map(c => (
                                <button key={c.value} type="button" aria-pressed={radius !== '' && parseInt(radius) === c.value}
                                        className={`rp-b-ftile ${radius !== '' && parseInt(radius) === c.value ? 'is-on' : ''}`}
                                        onClick={() => set({border_radius: c.value})}>
                                    <span className="rp-b-ftile__corner" style={{borderTopLeftRadius: Math.min(c.value, 22)}}/>{c.label}
                                </button>
                            ))}
                        </div>
                        <Range value={radius} min={0} max={40} label={__('Corner radius', 'radio-player')} placeholder={__('Style', 'radio-player')} onChange={v => set({border_radius: v})}/>
                    </Row>

                    <Row icon="image" title={__('Background', 'radio-player')} changed={bgMode !== 'style'} onReset={() => setBgMode('style')}>
                        <Seg full value={bgMode} label={__('Background', 'radio-player')} onChange={setBgMode} options={[
                            {value: 'style', icon: 'wand', label: __('Style', 'radio-player')},
                            {value: 'color', icon: 'drop', label: <>{__('Color', 'radio-player')}{!isPro && <ProBadge/>}</>},
                            {value: 'gradient', icon: 'gradient', label: <>{__('Gradient', 'radio-player')}{!isPro && <ProBadge/>}</>},
                            {value: 'image', icon: 'image', label: <>{__('Image', 'radio-player')}{!isPro && <ProBadge/>}</>},
                            {value: 'blur', icon: 'blur', label: <>{__('Blur', 'radio-player')}{!isPro && <ProBadge/>}</>},
                        ]}/>
                        {bgMode === 'style' && <p className="rp-b-hint">{sprintf(__('Uses the %s background.', 'radio-player'), baseName)}</p>}
                        {bgMode === 'color' && <ColorField label={__('Background color', 'radio-player')} value={d.bg_color} guard={bgGuard} allowReset={false}
                                                           onChange={v => set({bg_color: v || '#ffffff'})}/>}
                        {bgMode === 'gradient' && (
                            <div className="rp-b-gradient">
                                <GradientPicker value={d.bg_color} gradients={GRADIENTS} clearable={false}
                                                onChange={v => bgGuard() && set({bg_color: v || GRADIENTS[4].gradient})}/>
                            </div>
                        )}
                        {bgMode === 'image' && (
                            <div className="rp-b-upload">
                                <Uploader media={d.bg_image} onChange={media => bgGuard() && set({bg_image: media})}/>
                            </div>
                        )}
                        {bgMode === 'blur' && <p className="rp-b-hint">{__('A soft blur of the current station or song artwork.', 'radio-player')}</p>}
                    </Row>

                    <Row icon="type" title={__('Text color', 'radio-player')} changed={!!d.text_color} onReset={() => set({text_color: ''})}
                         right={!isPro ? <ProBadge/> : (!d.text_color ? <span className="rp-b-ft__meta">{__('From style', 'radio-player')}</span> : null)}>
                        <ColorField label={__('Text color', 'radio-player')} value={d.text_color} guard={textGuard}
                                    placeholder={colors.text} note={d.text_color ? '' : __('Automatic', 'radio-player')}
                                    onChange={v => set({text_color: v})}/>
                    </Row>

                    <Row icon="shadow" title={__('Shadow', 'radio-player')} changed={!!shadow} onReset={() => set({shadow_preset: '', box_shadow: false})}
                         right={!shadow ? <span className="rp-b-ft__meta">{__('From style', 'radio-player')}</span> : null}>
                        <div className="rp-b-tiles">
                            {SHADOWS().map(s => (
                                <button key={s.value} type="button" aria-pressed={shadow === s.value}
                                        className={`rp-b-ftile is-shadow ${shadow === s.value ? 'is-on' : ''}`}
                                        onClick={() => set(s.value === 'custom' ? {shadow_preset: 'custom', box_shadow: true, box_shadow_v: d.box_shadow_v ?? 8, box_shadow_blur: d.box_shadow_blur || 24, box_shadow_color: d.box_shadow_color || 'rgba(15,23,42,0.25)'} : {shadow_preset: s.value, box_shadow: false})}>
                                    <span className="rp-b-ftile__shadow" style={{boxShadow: s.sh}}/>{s.label}
                                </button>
                            ))}
                        </div>
                        {shadow === 'custom' && (
                            <div className="rp-b-shadow-custom">
                                {[['box_shadow_h', __('Horizontal', 'radio-player'), -50, 50], ['box_shadow_v', __('Vertical', 'radio-player'), -50, 50], ['box_shadow_blur', __('Blur', 'radio-player'), 0, 100], ['box_shadow_spread', __('Spread', 'radio-player'), -50, 50]].map(([k, l, min, max]) => (
                                    <div key={k} className="rp-b-shadow-custom__item">
                                        <span>{l}</span>
                                        <Range value={d[k] ?? 0} min={min} max={max} label={l} onChange={v => set({[k]: v === '' ? 0 : v})}/>
                                    </div>
                                ))}
                                <div className="rp-b-shadow-custom__item">
                                    <span>{__('Color', 'radio-player')}</span>
                                    <ColorField label={__('Shadow color', 'radio-player')} value={d.box_shadow_color || ''} allowReset={false} onChange={v => set({box_shadow_color: v || 'rgba(15,23,42,0.25)'})}/>
                                </div>
                                <label className="rp-b-check">
                                    <input type="checkbox" checked={d.box_shadow_type === 'inset'} onChange={e => set({box_shadow_type: e.target.checked ? 'inset' : ''})}/>
                                    {__('Inner shadow', 'radio-player')}
                                </label>
                            </div>
                        )}
                    </Row>

                    {(d.stations || []).length > 1 && (
                        <Row icon="listTitle" title={__('Station list title', 'radio-player')}>
                            <label className="rp-b-input">
                                <input type="text" value={d.station_list_title ?? __('Stations', 'radio-player')} aria-label={__('Station list title', 'radio-player')}
                                       onChange={e => set({station_list_title: e.target.value})}/>
                            </label>
                        </Row>
                    )}
                </div>
            )}
        </div>
    );
}
