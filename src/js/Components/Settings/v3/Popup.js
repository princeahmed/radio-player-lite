import Icon from "../../Dashboard/Icon";
import {Card, Row, Toggle, Seg, TextInput, Triggers, Note, isPro} from "./ui";

const {__} = wp.i18n;
const {useRef} = React;
const PRO_MSG = __('Upgrade to PRO to use the popup player.', 'radio-player');

function HtmlBox({value = '', onChange, placeholder, label}) {
    const ref = useRef(null);
    const wrap = (before, after) => {
        const el = ref.current;
        if (!el) return;
        const {selectionStart: a, selectionEnd: b} = el;
        const next = value.slice(0, a) + before + value.slice(a, b) + after + value.slice(b);
        onChange(next);
        requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + before.length, b + before.length); });
    };
    return (
        <div className="rp-set-html">
            <div className="rp-set-html__bar">
                <button type="button" onClick={() => wrap('<strong>', '</strong>')} aria-label={__('Bold', 'radio-player')}><b>B</b></button>
                <button type="button" onClick={() => wrap('<em>', '</em>')} aria-label={__('Italic', 'radio-player')}><i>I</i></button>
                <button type="button" onClick={() => wrap('<a href="https://">', '</a>')} aria-label={__('Link', 'radio-player')}><Icon name="link" size={14}/></button>
                <button type="button" onClick={() => wrap('<img src="', '" alt="">')} aria-label={__('Image', 'radio-player')}><Icon name="image" size={14}/></button>
                <span className="rp-set-html__tag"><Icon name="code" size={13}/>HTML</span>
            </div>
            <textarea ref={ref} rows={3} value={value} placeholder={placeholder} aria-label={label} onChange={e => onChange(e.target.value)}/>
        </div>
    );
}

export default function Popup({data, set}) {
    const {
        alwaysPopup = false, popupButton = false, customPopupSize = false, popupWidth = 420, popupHeight = 640,
        popupHeaderContent = '', popupFooterContent = '', popupTriggers = [],
    } = data;
    const presets = [[__('Small', 'radio-player'), 360, 480], [__('Medium', 'radio-player'), 420, 640], [__('Tall', 'radio-player'), 420, 780]];

    return (
        <>
            <Card icon="popup" tone="pink" title={__('Popup window', 'radio-player')}>
                <Row id="alwaysPopup" pro title={__('Open players in a popup', 'radio-player')} desc={__('Pressing play opens the player in its own small window instead of playing on the page.', 'radio-player')}>
                    <Toggle pro proMsg={PRO_MSG} value={alwaysPopup} label={__('Open players in a popup', 'radio-player')} onChange={v => set({alwaysPopup: v})}/>
                </Row>
                <Row id="popupButton" pro title={__('Show a “Pop out” option', 'radio-player')} desc={__('Adds “Open in a popup” to every player’s menu so visitors can choose it.', 'radio-player')}>
                    <Toggle pro proMsg={PRO_MSG} value={popupButton} label={__('Show a Pop out option', 'radio-player')} onChange={v => set({popupButton: v})}/>
                </Row>
                <div className="rp-set-explain">
                    <span className="rp-set-explain__art" aria-hidden="true"><i className="win"><i/><i/><i/></i></span>
                    <span>{__('The popup is a small separate window, so music keeps playing while visitors browse in the main tab, even on themes where the sticky bar doesn’t fit.', 'radio-player')}</span>
                </div>
            </Card>

            <Card icon="monitor" tone="sky" title={__('Window size', 'radio-player')}>
                <Row id="customPopupSize" title={__('Size', 'radio-player')} desc={__('Auto fits the player’s layout.', 'radio-player')}
                     sub={customPopupSize && (
                         <div className="rp-set-inline">
                             <TextInput type="number" width={130} value={popupWidth} suffix="px" icon="width" label={__('Width', 'radio-player')} onChange={v => set({popupWidth: parseInt(v, 10) || ''})}/>
                             <span className="rp-set-x">×</span>
                             <TextInput type="number" width={130} value={popupHeight} suffix="px" label={__('Height', 'radio-player')} onChange={v => set({popupHeight: parseInt(v, 10) || ''})}/>
                             <span className="rp-set-grow"/>
                             {presets.map(([t, w, h]) => (
                                 <button key={t} type="button" className={`rp-b-chipbtn ${+popupWidth === w && +popupHeight === h ? 'is-on' : ''}`} onClick={() => set({popupWidth: w, popupHeight: h})}>{t}</button>
                             ))}
                         </div>
                     )}>
                    <Seg value={customPopupSize ? 'custom' : 'auto'} label={__('Size', 'radio-player')} onChange={v => set({customPopupSize: v === 'custom'})} options={[
                        {value: 'auto', icon: 'wand', label: __('Auto', 'radio-player')},
                        {value: 'custom', icon: 'sliders', label: __('Custom', 'radio-player')},
                    ]}/>
                </Row>
            </Card>

            <Card icon="page" tone="amber" title={__('Header & footer', 'radio-player')}>
                <Row id="popupHeaderContent" stack title={__('Header', 'radio-player')} desc={__('Text or HTML above the player, like your logo or a welcome line.', 'radio-player')}
                     sub={<HtmlBox value={popupHeaderContent} label={__('Header', 'radio-player')} placeholder={__('Welcome to our radio, live 24/7.', 'radio-player')} onChange={v => set({popupHeaderContent: v})}/>}/>
                <Row id="popupFooterContent" stack title={__('Footer', 'radio-player')} desc={__('Shown under the player, like links or a sponsor message.', 'radio-player')}
                     sub={<HtmlBox value={popupFooterContent} label={__('Footer', 'radio-player')} placeholder={__('Thanks for listening!', 'radio-player')} onChange={v => set({popupFooterContent: v})}/>}/>
            </Card>

            <Card icon="link" tone="violet" title={__('Open from your own buttons', 'radio-player')}>
                <Row id="popupTriggers" stack title={__('Triggers', 'radio-player')} desc={__('Any element matching a CSS selector opens a chosen player in the popup.', 'radio-player')}
                     sub={<Triggers value={popupTriggers} proMsg={PRO_MSG} onChange={v => set({popupTriggers: v})}/>}/>
            </Card>

            {!isPro() && <Note icon="popup" tone="violet">{__('The popup player is part of Radio Player PRO.', 'radio-player')}</Note>}
        </>
    );
}
