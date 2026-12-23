/**
 * Shared settings field + toggle row.
 */
import {showProModal} from "../../includes/functions";

const {FormToggle} = wp.components;

export function Field({label, pro = false, children, description}) {
    const locked = pro && !radioPlayer.isPro;

    return (
        <div className="setting-field">
            <h4 className="setting-field-label">
                {label}
                {locked && <span className="radio-player-pro-icon"><i className="radio-player-icon icon-pro"/></span>}
            </h4>
            <div className={`setting-field-content ${locked ? 'pro-disabled' : ''}`}>
                <div className="input-group">{children}</div>
                {description && <p className="description">{description}</p>}
            </div>
        </div>
    );
}

export function Toggle({data, setData, name, def = false, pro = false}) {
    const value = data[name] === undefined ? def : !!data[name];

    return (
        <FormToggle
            checked={value}
            onChange={() => {
                if (pro && !radioPlayer.isPro) {
                    showProModal();
                    return;
                }
                setData(d => ({...d, [name]: !value}));
            }}
        />
    );
}

export function SectionHeader({icon, title}) {
    return (
        <div className="settings-header">
            <img src={`${radioPlayer.plugin_url}/assets/images/settings/${icon}.svg`} alt=""/>
            <span>{title}</span>
        </div>
    );
}
