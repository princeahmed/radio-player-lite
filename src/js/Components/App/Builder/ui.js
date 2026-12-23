/**
 * Small shared pieces for the player builder.
 */
import Icon from "../../Dashboard/Icon";

const {__, sprintf} = wp.i18n;

export const SECTIONS = () => [
    {key: 'stations', icon: 'radio', tone: 'green', label: __('Stations', 'radio-player')},
    {key: 'design', icon: 'palette', tone: 'indigo', label: __('Look', 'radio-player')},
    {key: 'features', icon: 'toggle', tone: 'amber', label: __('Features', 'radio-player')},
    {key: 'behavior', icon: 'sliders', tone: 'sky', label: __('Behavior', 'radio-player')},
    {key: 'schedule', icon: 'clock', tone: 'violet', label: __('Schedule', 'radio-player')},
];

export function PanelHead({icon, tone, title, desc, step, total, action}) {
    return (
        <div className="rp-b-panel__head">
            <div className="rp-b-panel__top">
                <span className="rp-b-ico is-muted is-lg"><Icon name={icon} size={22}/></span>
                <div className="rp-b-panel__titles">
                    <h1>{title}</h1>
                    {desc && <p className="rp-b-panel__desc">{desc}</p>}
                </div>
                {action}
            </div>
        </div>
    );
}

export function PanelFoot({back, onBack, next, onNext, note, extra, nextDisabled = false}) {
    return (
        <div className="rp-b-panel__foot">
            {back
                ? <button type="button" className="rp-b-btn rp-b-btn--line" onClick={onBack}><Icon name="back"/>{back}</button>
                : <span className="rp-b-panel__note">{note}</span>}
            <span className="rp-b-panel__btns">
                {extra}
                {next && (
                    <button type="button" className="rp-b-btn rp-b-btn--soft" onClick={onNext} disabled={nextDisabled}>
                        {sprintf(__('Next: %s', 'radio-player'), next)}<Icon name="arrow"/>
                    </button>
                )}
            </span>
        </div>
    );
}

export function Seg({value, options, onChange, label, full = false}) {
    return (
        <div className={`rp-b-seg ${full ? 'is-full' : ''}`} role="radiogroup" aria-label={label}>
            {options.map(opt => (
                <button key={opt.value} type="button" role="radio" aria-checked={value === opt.value}
                        className={value === opt.value ? 'is-on' : ''} onClick={() => onChange(opt.value)}
                        aria-label={opt.label ? undefined : opt.title} title={opt.title}>
                    {opt.icon && <Icon name={opt.icon} size={15}/>}
                    {opt.label}
                </button>
            ))}
        </div>
    );
}

export function Switch({checked, onChange, label}) {
    return (
        <button type="button" role="switch" aria-checked={!!checked} aria-label={label}
                className={`rp-b-switch ${checked ? 'is-on' : ''}`} onClick={onChange}/>
    );
}

export function ProBadge() {
    return <span className="rp-b-pro">PRO</span>;
}

export function Collapse({icon, tone, title, desc, badge, children, defaultOpen = false}) {
    const [open, setOpen] = React.useState(defaultOpen);

    return (
        <div className={`rp-b-acc ${open ? 'is-open' : ''}`}>
            <button type="button" className="rp-b-acc__head" onClick={() => setOpen(!open)} aria-expanded={open}>
                <span className={`rp-b-acc__ico is-${tone}`}><Icon name={icon} size={18}/></span>
                <span className="rp-b-acc__text"><b>{title}</b><small>{desc}</small></span>
                {badge}
                <Icon name="chevron" size={16} className="rp-b-acc__chev"/>
            </button>
            {open && <div className="rp-b-acc__body">{children}</div>}
        </div>
    );
}
