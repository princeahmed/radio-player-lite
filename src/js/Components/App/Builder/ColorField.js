/**
 * Compact color input: swatch (opens a picker), editable value, reset.
 */
import Icon from "../../Dashboard/Icon";

const {useState, useEffect} = React;
const {__} = wp.i18n;
const {Dropdown, ColorPicker} = wp.components;

const VALID = /^(#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})|rgba?\([^)]+\)|hsla?\([^)]+\))$/i;

export default function ColorField({value = '', onChange, placeholder = '', note = '', label, allowReset = true, alpha = true, guard}) {
    const [text, setText] = useState(value || '');

    useEffect(() => setText(value || ''), [value]);

    const run = fn => (...args) => {
        if (guard && !guard()) return;
        fn(...args);
    };

    const commit = run(next => {
        if (next === '' || VALID.test(next.trim())) onChange(next.trim());
        else setText(value || '');
    });

    const shown = value || placeholder;

    return (
        <div className={`rp-b-color ${value ? '' : 'is-empty'}`}>
            <Dropdown
                popoverProps={{placement: 'bottom-start', offset: 8}}
                contentClassName="rp-b-color__pop"
                renderToggle={({isOpen, onToggle}) => (
                    <button type="button" className="rp-b-color__swatch" aria-expanded={isOpen}
                            aria-label={label ? `${label}: ${__('open color picker', 'radio-player')}` : __('Open color picker', 'radio-player')}
                            onClick={run(onToggle)}>
                        <i style={{background: shown || 'transparent'}}/>
                    </button>
                )}
                renderContent={() => (
                    <div className="rp-b-color__picker">
                        <ColorPicker color={value || placeholder || '#4f46e5'} enableAlpha={alpha} onChange={c => onChange(c)}/>
                    </div>
                )}
            />
            <input type="text" className="rp-b-color__input" value={text} placeholder={placeholder} spellCheck={false}
                   aria-label={label}
                   onChange={e => setText(e.target.value)}
                   onBlur={() => commit(text)}
                   onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); commit(text); } }}/>
            {note && <span className="rp-b-color__note">{note}</span>}
            {allowReset && !!value && (
                <button type="button" className="rp-b-color__btn" onClick={run(() => onChange(''))} title={__('Reset', 'radio-player')} aria-label={__('Reset', 'radio-player')}>
                    <Icon name="undo" size={15}/>
                </button>
            )}
        </div>
    );
}
