/**
 * Settings 3.0 building blocks.
 */
import Icon from "../../Dashboard/Icon";
import {showProModal} from "../../../includes/functions";

const {__} = wp.i18n;

export const isPro = () => !!radioPlayer.isPro;

export function proGuard(msg) {
    if (isPro()) return true;
    showProModal(msg || __('Upgrade to PRO to use this feature.', 'radio-player'));
    return false;
}

export function Card({icon, tone = 'muted', title, aside, children, className = ''}) {
    return (
        <section className={`rp-set-card ${className}`}>
            {title && (
                <header className="rp-set-card__head">
                    {icon && <span className="rp-set-ico is-muted"><Icon name={icon} size={15}/></span>}
                    <h2>{title}</h2>
                    {aside && <span className="rp-set-card__aside">{aside}</span>}
                </header>
            )}
            {children}
        </section>
    );
}

export function Row({id, title, desc, pro = false, stack = false, children, sub}) {
    const locked = pro && !isPro();
    return (
        <div className={`rp-set-row ${stack ? 'is-stack' : ''}`} id={id ? `rp-set-${id}` : undefined}>
            <div className="rp-set-row__main">
                <div className="rp-set-row__text">
                    <b>{title}{locked && <span className="rp-b-pro">PRO</span>}</b>
                    {desc && <small>{desc}</small>}
                </div>
                {children !== undefined && <div className="rp-set-row__ctl">{children}</div>}
            </div>
            {sub && <div className="rp-set-row__sub">{sub}</div>}
        </div>
    );
}

export function Toggle({value, onChange, label, pro = false, proMsg}) {
    return (
        <button type="button" role="switch" aria-checked={!!value} aria-label={label}
                className={`rp-b-switch ${value ? 'is-on' : ''}`}
                onClick={() => {
                    if (pro && !value && !proGuard(proMsg)) return;
                    onChange(!value);
                }}/>
    );
}

export function Seg({value, options, onChange, label, full = false}) {
    return (
        <div className={`rp-b-seg ${full ? 'is-full' : ''}`} role="radiogroup" aria-label={label}>
            {options.map(o => (
                <button key={String(o.value)} type="button" role="radio" aria-checked={String(value) === String(o.value)}
                        className={String(value) === String(o.value) ? 'is-on' : ''} onClick={() => onChange(o.value)}>
                    {o.icon && <Icon name={o.icon} size={14}/>}{o.label}
                </button>
            ))}
        </div>
    );
}

export function Select({value, onChange, options, icon, label, width}) {
    return (
        <label className="rp-set-select" style={width ? {width} : undefined}>
            {icon && <Icon name={icon} size={15}/>}
            <select value={value ?? ''} onChange={e => onChange(e.target.value)} aria-label={label}>
                {options.map(o => <option key={String(o.value)} value={o.value}>{o.label}</option>)}
            </select>
            <Icon name="down" size={15} className="rp-set-select__chev"/>
        </label>
    );
}

export function TextInput({value, onChange, icon, placeholder, type = 'text', width, suffix, label}) {
    return (
        <label className="rp-set-input" style={width ? {width} : undefined}>
            {icon && <Icon name={icon} size={15}/>}
            <input type={type} value={value ?? ''} placeholder={placeholder} aria-label={label || placeholder} onChange={e => onChange(e.target.value)}/>
            {suffix && <span className="rp-set-input__suffix">{suffix}</span>}
        </label>
    );
}

export function Button({icon, children, onClick, tone = 'line', disabled, busy}) {
    return (
        <button type="button" className={`rp-b-btn rp-b-btn--sm rp-b-btn--${tone}`} onClick={onClick} disabled={disabled || busy}>
            {busy ? <span className={`rp-b-spinner ${tone === 'primary' ? 'is-light' : ''}`}/> : icon && <Icon name={icon} size={14}/>}{children}
        </button>
    );
}

/* Players for selects (settings page localizes them for PRO). */
export function playerOptions(placeholder) {
    const list = (typeof radioPlayerPlayers !== 'undefined' && Array.isArray(radioPlayerPlayers) ? radioPlayerPlayers : []).filter(Boolean);
    const opts = list.map(p => ({value: p.id, label: p.title || `#${p.id}`}));
    return placeholder ? [{value: '', label: placeholder}, ...opts] : opts;
}

export function PlayerSelect({value, onChange, width = 260}) {
    return <Select icon="player" value={value || ''} width={width} label={__('Player', 'radio-player')}
                   onChange={v => onChange(parseInt(v, 10) || 0)} options={playerOptions(__('Choose a player…', 'radio-player'))}/>;
}

/* Tag-style list editor stored as newline-separated text. */
export function ChipsInput({value = '', onChange, placeholder}) {
    const items = String(value || '').split('\n').map(s => s.trim()).filter(Boolean);
    const [text, setText] = React.useState('');
    const add = () => {
        const t = text.trim();
        if (!t) return;
        if (!items.includes(t)) onChange([...items, t].join('\n'));
        setText('');
    };
    return (
        <div className="rp-set-chips">
            {items.map(t => (
                <span key={t} className="rp-set-chip">{t}
                    <button type="button" aria-label={__('Remove', 'radio-player')} onClick={() => onChange(items.filter(x => x !== t).join('\n'))}><Icon name="close" size={12}/></button>
                </span>
            ))}
            <input value={text} placeholder={placeholder} aria-label={placeholder}
                   onChange={e => setText(e.target.value)}
                   onKeyDown={e => {
                       if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); }
                       if (e.key === 'Backspace' && !text && items.length) onChange(items.slice(0, -1).join('\n'));
                   }}
                   onBlur={add}/>
        </div>
    );
}

/* Selector → player rows (sticky and popup triggers). */
export function Triggers({value = [], onChange, proMsg}) {
    const list = Array.isArray(value) ? value.filter(Boolean) : [];
    const update = (i, patch) => onChange(list.map((t, n) => n === i ? {...t, ...patch} : t));
    return (
        <div className="rp-set-triggers">
            {list.map((t, i) => (
                <div key={i} className="rp-set-trigger">
                    <TextInput icon="code" value={t.selector} placeholder=".listen-btn" label={__('CSS selector', 'radio-player')} onChange={v => update(i, {selector: v})}/>
                    <PlayerSelect value={t.player} width="100%" onChange={v => update(i, {player: v})}/>
                    <button type="button" className="rp-set-iconbtn" aria-label={__('Remove trigger', 'radio-player')} onClick={() => onChange(list.filter((_, n) => n !== i))}><Icon name="trash" size={15}/></button>
                </div>
            ))}
            {!list.length && <p className="rp-set-empty">{__('No triggers yet.', 'radio-player')}</p>}
            <div><Button icon="plus" onClick={() => proGuard(proMsg) && onChange([...list, {selector: '', player: ''}])}>{__('Add trigger', 'radio-player')}</Button></div>
        </div>
    );
}

export function Note({icon = 'info', tone = 'muted', children}) {
    return <div className={`rp-set-note is-${tone}`}><Icon name={icon} size={15}/><span>{children}</span></div>;
}
