/**
 * Design tab: layout, style preset, theme, then the detailed appearance options.
 */
import AppContext from "../../../contexts/AppContext";
import Appearance from "./Appearance";
import ColorPickerWrapper from "../../../includes/ColorPickerWrapper";
import {getSkins, showProModal} from "../../../includes/functions";
import {POPULAR_LAYOUTS} from "../../../includes/styles";
import {LookShape} from "../../../includes/LookMini";

const {useContext} = React;
const {FormToggle} = wp.components;
const {__} = wp.i18n;

export const SKIN_LAYOUT = {
    skin1: 'bar', skin2: 'bar', skin5: 'bar',
    skin3: 'card', skin4: 'card', skin6: 'card', skin9: 'card',
    skin7: 'hero', skin8: 'hero', skin12: 'hero',
    skin10: 'button', skin11: 'button',
};

export const LAYOUT_OPTIONS = () => [
    {id: 'bar', title: __('Bar', 'radio-player'), desc: __('Compact strip for headers, footers and sidebars.', 'radio-player'), pro: false},
    {id: 'card', title: __('Card', 'radio-player'), desc: __('Artwork-led card with big controls.', 'radio-player'), pro: false},
    {id: 'button', title: __('Listen button', 'radio-player'), desc: __('A "Listen Live" pill that shows the song while playing.', 'radio-player'), pro: false},
    {id: 'hero', title: __('Hero', 'radio-player'), desc: __('Large now playing with stations and recently played side by side.', 'radio-player'), pro: true},
    {id: 'grid', title: __('Station grid', 'radio-player'), desc: __('Tiles for many stations, each with live now playing.', 'radio-player'), pro: true},
];

/* Classic + popular-player layouts. */
export const ALL_LAYOUTS = () => [...LAYOUT_OPTIONS(), ...POPULAR_LAYOUTS()];

export function LayoutThumb({id}) {
    if (POPULAR_LAYOUTS().some(l => l.id === id)) {
        return <div className="rp-layout-thumb rp-layout-thumb--look" aria-hidden="true"><LookShape layout={id}/></div>;
    }
    return (
        <div className={`rp-layout-thumb rp-layout-thumb--${id}`} aria-hidden="true">
            {id === 'bar' && <><i className="art"/><i className="lines"><b/><b/></i><i className="dot"/></>}
            {id === 'card' && <><i className="art"/><i className="lines"><b/><b/></i><i className="dot"/></>}
            {id === 'button' && <><i className="pill"><i className="dot"/><b/></i></>}
            {id === 'hero' && <><i className="main"><i className="art"/><i className="dot"/></i><i className="side"><b/><b/><b/><b/></i></>}
            {id === 'grid' && <>{Array.from({length: 6}).map((_, i) => <i key={i} className="tile"/>)}</>}
        </div>
    );
}

export default function Design() {
    const isPro = !!radioPlayer.isPro;
    const {editData, setEditData} = useContext(AppContext);
    const {
        layout = SKIN_LAYOUT[editData.skin] || 'bar',
        skin = 'skin1',
        theme_mode = 'light',
        accent_color = '',
        accent_adaptive = false,
        density = 'comfortable',
    } = editData;

    const skins = getSkins();
    const set = (patch) => setEditData(data => ({...data, ...patch}));

    return (
        <div className="settings-body">
            <div className="settings-header">
                <h3 className="header-title">{__('Design', 'radio-player')}</h3>
                <p>{__('Pick a layout, then a style. Everything updates in the live preview.', 'radio-player')}</p>
            </div>

            {/* Layout */}
            <div className="form-group rp-design-group">
                <h4 className="form-label">{__('Layout', 'radio-player')}</h4>
                <div className="rp-layout-picker">
                    {LAYOUT_OPTIONS().map(opt => (
                        <button
                            type="button"
                            key={opt.id}
                            className={`rp-layout-option ${layout === opt.id ? 'is-active' : ''} ${opt.pro && !isPro ? 'is-pro' : ''}`}
                            onClick={() => {
                                if (opt.pro && !isPro) {
                                    showProModal(__('Upgrade to PRO to use this layout.', 'radio-player'));
                                    return;
                                }
                                set({layout: opt.id});
                            }}
                            aria-pressed={layout === opt.id}
                        >
                            <LayoutThumb id={opt.id}/>
                            <span className="rp-layout-option__title">
                                {opt.title}
                                {opt.pro && !isPro && <span className="rp-pro-badge">PRO</span>}
                            </span>
                            <span className="rp-layout-option__desc">{opt.desc}</span>
                        </button>
                    ))}
                </div>
            </div>

            {/* Style presets (the 2.x skins' colors) */}
            <div className="form-group rp-design-group">
                <h4 className="form-label">{__('Style preset', 'radio-player')}</h4>
                <div className="form-field">
                    <div className="rp-presets">
                        {Object.keys(skins).map(key => {
                            const preset = skins[key];
                            const locked = preset.isPro && !isPro;

                            return (
                                <button
                                    type="button"
                                    key={key}
                                    className={`rp-preset ${skin === key ? 'is-active' : ''} ${locked ? 'is-pro' : ''}`}
                                    style={{background: preset.config.bg_color, color: preset.config.text_color}}
                                    title={preset.title}
                                    aria-label={preset.title}
                                    aria-pressed={skin === key}
                                    onClick={() => {
                                        if (locked) {
                                            showProModal(__('Upgrade to PRO to use this style.', 'radio-player'));
                                            return;
                                        }
                                        set({skin: key, ...preset.config});
                                    }}
                                >
                                    <span>Aa</span>
                                    {locked && <i className="rp-pro-dot"/>}
                                </button>
                            );
                        })}
                    </div>
                    <p className="description">{__('Applies background, text color, radius and shadow. Fine-tune them below.', 'radio-player')}</p>
                </div>
            </div>

            {/* Theme */}
            <div className="form-group rp-design-group">
                <h4 className="form-label">{__('Theme', 'radio-player')}</h4>
                <div className="form-field">
                    <div className="rp-segmented" role="radiogroup" aria-label={__('Theme', 'radio-player')}>
                        {[
                            ['light', __('Light', 'radio-player')],
                            ['dark', __('Dark', 'radio-player')],
                            ['auto', __('Match visitor', 'radio-player')],
                        ].map(([value, label]) => (
                            <button key={value} type="button" role="radio" aria-checked={theme_mode === value} className={theme_mode === value ? 'is-active' : ''} onClick={() => {
                                const patch = {theme_mode: value};
                                // Dark/auto look best on the theme's own colors.
                                if (value !== 'light') Object.assign(patch, {bg_color: '', text_color: '', bg_type: 'color'});
                                set(patch);
                            }}>{label}</button>
                        ))}
                    </div>
                    <p className="description">{__('"Match visitor" follows the visitor\'s light or dark system setting.', 'radio-player')}</p>
                </div>
            </div>

            <div className="form-group rp-design-group">
                <h4 className="form-label">{__('Accent color', 'radio-player')}</h4>
                <div className="form-field">
                    <ColorPickerWrapper value={accent_color || ''} allowReset onChange={value => set({accent_color: value || ''})}/>
                    <p className="description">{__('Used for the play button, active station and progress.', 'radio-player')}</p>

                    <label className="rp-toggle-row">
                        <FormToggle checked={!!accent_adaptive} onChange={() => {
                            if (!isPro) {
                                showProModal(__('Upgrade to PRO to use adaptive colors.', 'radio-player'));
                                return;
                            }
                            set({accent_adaptive: !accent_adaptive});
                        }}/>
                        <span>{__('Adapt accent to the song artwork', 'radio-player')}</span>
                        {!isPro && <span className="rp-pro-badge">PRO</span>}
                    </label>
                </div>
            </div>

            <div className="form-group rp-design-group">
                <h4 className="form-label">{__('Density', 'radio-player')}</h4>
                <div className="form-field">
                    <div className="rp-segmented">
                        {[['comfortable', __('Comfortable', 'radio-player')], ['compact', __('Compact', 'radio-player')]].map(([value, label]) => (
                            <button key={value} type="button" className={density === value ? 'is-active' : ''} onClick={() => set({density: value})}>{label}</button>
                        ))}
                    </div>
                </div>
            </div>

            <Appearance embedded/>
        </div>
    );
}
