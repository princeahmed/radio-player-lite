import {Card, Row, Note} from "./ui";

const {__} = wp.i18n;
const {useEffect, useRef, useState} = React;

const VARS = [
    ['--rp-accent', '#4f46e5'], ['--rp-bg', '#ffffff'], ['--rp-text', '#0f172a'], ['--rp-radius', '14px'],
    ['--rp-shadow', 'none'], ['--rp-font', 'inherit'], ['--rp-width', '360px'],
];

export default function Css({data, set}) {
    const host = useRef(null);
    const cm = useRef(null);
    const [lines, setLines] = useState(String(data.customCSS || '').split('\n').length);

    useEffect(() => {
        if (!host.current || !wp.codeEditor) return;
        const instance = wp.codeEditor.initialize(host.current, {
            ...wp.codeEditor.defaultSettings,
            codemirror: {...(wp.codeEditor.defaultSettings?.codemirror || {}), mode: 'css', lineNumbers: true, lineWrapping: true, tabSize: 2, indentUnit: 2},
        });
        cm.current = instance.codemirror;
        const onChange = c => {
            set({customCSS: c.getValue()});
            setLines(c.lineCount());
        };
        instance.codemirror.on('change', onChange);
        return () => instance.codemirror.off('change', onChange);
    }, []);

    const insert = name => {
        const c = cm.current;
        if (!c) return;
        c.replaceSelection(`${name}: `);
        c.focus();
    };

    return (
        <>
            <Card icon="code" tone="muted" title={__('Editor', 'radio-player')} className="rp-set-editor"
                  aside={<span className="rp-set-muted">{__('Applies wherever a player shows', 'radio-player')}</span>}>
                <div className="rp-set-code">
                    <textarea ref={host} defaultValue={data.customCSS || ''} aria-label={__('Custom CSS', 'radio-player')}
                              placeholder={'.rp-player {\n  --rp-radius: 20px;\n}'}/>
                </div>
                <div className="rp-set-code__foot">
                    <span>{lines} {lines === 1 ? __('line', 'radio-player') : __('lines', 'radio-player')}</span>
                    <span>·</span>
                    <span>{__('Target one player with', 'radio-player')} <code>.radio-player-ID</code></span>
                </div>
            </Card>

            <Card icon="palette" tone="pink" title={__('Variables', 'radio-player')}>
                <Row stack title={__('Quick reference', 'radio-player')} desc={__('Click a variable to add it to the editor. They work in every layout and style.', 'radio-player')}
                     sub={
                         <div className="rp-set-vars">
                             {VARS.map(([v, c]) => (
                                 <button key={v} type="button" onClick={() => insert(v)}>
                                     <i style={{background: c.startsWith('#') ? c : '#e2e8f0'}}/>{v}
                                 </button>
                             ))}
                         </div>
                     }/>
            </Card>

            <Note>{__('Your CSS only loads on pages that show a player.', 'radio-player')}</Note>
        </>
    );
}
