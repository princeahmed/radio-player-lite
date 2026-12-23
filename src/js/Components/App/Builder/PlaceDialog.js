/**
 * Builder › Place on site: new page, existing page, every page (sticky), shortcode, embed.
 */
import ReactSelect from "react-select";
import {copyShortcode, showProModal} from "../../../includes/functions";
import Icon from "../../Dashboard/Icon";
import {Switch, ProBadge} from "./ui";

const {useState, useEffect} = React;
const {__, sprintf} = wp.i18n;

function Row({icon, tone, title: t, desc, right, onClick, expanded, children}) {
    const Head = onClick ? 'button' : 'div';
    return (
        <div className={`rp-pd-row ${expanded ? 'is-open' : ''}`}>
            <Head {...(onClick ? {type: 'button', onClick, 'aria-expanded': !!expanded} : {})} className="rp-pd-row__head">
                <span className={`rp-pd-ico is-${tone}`}><Icon name={icon} size={17}/></span>
                <span className="rp-pd-row__text"><b>{t}</b><small>{desc}</small></span>
                {right !== undefined ? right : <Icon name="chevron" size={16} className="rp-pd-row__chev"/>}
            </Head>
            {expanded && children && <div className="rp-pd-row__body">{children}</div>}
        </div>
    );
}

export default function PlaceDialog({player, locations = [], onClose, onPlaced}) {
    const isPro = !!radioPlayer.isPro;
    const [open, setOpen] = useState('new');
    const [title, setTitle] = useState(player.title || __('Listen live', 'radio-player'));
    const [pages, setPages] = useState(null);
    const [pageId, setPageId] = useState(null);
    const [busy, setBusy] = useState('');
    const [done, setDone] = useState(null);
    const [sticky, setSticky] = useState(String(radioPlayer.settings?.stickyPlayer || '') === String(player.id));

    useEffect(() => {
        const onKey = e => e.key === 'Escape' && onClose();
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, []);

    useEffect(() => {
        if (open !== 'existing' || pages) return;
        wp.ajax.post('rp_get_pages', {nonce: radioPlayer.nonce})
            .done(list => setPages((list || []).map(p => ({value: p.id, label: p.title || `#${p.id}`}))))
            .fail(() => setPages([]));
    }, [open]);

    const fail = msg => Swal.fire({icon: 'error', title: typeof msg === 'string' ? msg : __('Something went wrong.', 'radio-player'), customClass: {container: 'radio-player-swal'}});

    const createPage = () => {
        if (!title.trim()) return;
        setBusy('new');
        wp.ajax.post('rp_create_page', {title: title.trim(), id: player.id, nonce: radioPlayer.nonce})
            .done(res => {
                setDone({type: 'new', title: res.title, edit: `${radioPlayer.admin_url}post.php?post=${res.id}&action=edit`});
                onPlaced && onPlaced();
            })
            .fail(fail)
            .always(() => setBusy(''));
    };

    const addToPage = () => {
        if (!pageId) return;
        setBusy('existing');
        wp.ajax.post('rp_place_player', {mode: 'existing_page', page_id: pageId.value, id: player.id, nonce: radioPlayer.nonce})
            .done(res => {
                setDone({type: 'existing', title: res.title, edit: res.edit, url: res.url});
                onPlaced && onPlaced();
            })
            .fail(fail)
            .always(() => setBusy(''));
    };

    const toggleSticky = () => {
        if (!isPro) {
            showProModal(__('Upgrade to PRO to show the player on every page.', 'radio-player'));
            return;
        }
        const next = !sticky;
        setBusy('sticky');
        wp.ajax.post('rp_place_player', {mode: next ? 'sticky_on' : 'sticky_off', id: player.id, nonce: radioPlayer.nonce})
            .done(() => {
                setSticky(next);
                radioPlayer.settings = {...(radioPlayer.settings || {}), stickyPlayer: next ? player.id : ''};
                onPlaced && onPlaced();
            })
            .fail(fail)
            .always(() => setBusy(''));
    };

    const embed = () => {
        if (!isPro) {
            showProModal(__('Upgrade to PRO to embed the player on any website or page.', 'radio-player'));
            return;
        }
        const code = `<iframe src="${radioPlayer.site_url}/?radio_player=${player.id}&embed" width="100%" height="350" frameborder="0"></iframe>`;
        Swal.fire({
            title: __('Embed code', 'radio-player'),
            html: `<p class="embed-code-title">${__('Paste this code into any web page to show the player.', 'radio-player')}</p><textarea class="embed-code" rows="4" readonly>${code}</textarea>`,
            showCloseButton: true,
            confirmButtonText: __('Copy', 'radio-player'),
            customClass: {container: 'radio-player-swal embed-code-swal no-icon'},
            didOpen: () => document.querySelector('.embed-code').select(),
        }).then(r => {
            if (!r.value) return;
            navigator.clipboard?.writeText(code);
            Swal.fire({title: __('Copied!', 'radio-player'), icon: 'success', toast: true, timer: 2000, showConfirmButton: false, position: 'top-end'});
        });
    };

    const toggle = id => setOpen(open === id ? '' : id);
    const placedOn = locations.length || sticky;

    return (
        <div className="rp-b-modal" role="presentation" onMouseDown={e => e.target === e.currentTarget && onClose()}>
            <div className="rp-pd" role="dialog" aria-modal="true" aria-labelledby="rp-b-place-title">
                <div className="rp-pd__head">
                    <span className="rp-pd-ico is-solid is-lg"><Icon name="send" size={18}/></span>
                    <div className="rp-pd__titles">
                        <h2 id="rp-b-place-title">{sprintf(__('Place %s', 'radio-player'), player.title || __('this player', 'radio-player'))}</h2>
                        <p>{__('Choose one or more. Edits show up everywhere it’s placed.', 'radio-player')}</p>
                    </div>
                    <a className="rp-b-btn rp-b-btn--line rp-b-btn--sm rp-pd__preview" href={`${radioPlayer.site_url}?radio_player=${player.id}&preview=1`} target="_blank" rel="noreferrer"
                       title={__('See the saved player on your site, in a new tab', 'radio-player')}>
                        <Icon name="external" size={14}/>{__('Preview', 'radio-player')}
                    </a>
                    <button type="button" className="rp-pd__close" onClick={onClose} aria-label={__('Close', 'radio-player')}><Icon name="close" size={15}/></button>
                </div>

                <div className="rp-pd__body">
                    {done && (
                        <div className="rp-b-success">
                            <Icon name="check" size={16} strokeWidth={3}/>
                            <span>{done.type === 'new'
                                ? sprintf(__('Draft page “%s” created with the player.', 'radio-player'), done.title)
                                : sprintf(__('Player added to the top of “%s”.', 'radio-player'), done.title)}</span>
                            <a className="rp-b-btn rp-b-btn--line rp-b-btn--xs" href={done.edit} target="_blank" rel="noreferrer"><Icon name="edit" size={13}/>{__('Edit page', 'radio-player')}</a>
                        </div>
                    )}

                    <section>
                        <div className="rp-pd__label">{__('Add to your site', 'radio-player')}</div>
                        <div className="rp-pd-list">
                            <Row icon="page" tone="green" title={__('New page', 'radio-player')} desc={__('Create a draft page with the player', 'radio-player')} expanded={open === 'new'} onClick={() => toggle('new')}>
                                <div className="rp-pd-form">
                                    <label className="rp-pd-input">
                                        <Icon name="page" size={15}/>
                                        <input id="rp-b-page-title" type="text" value={title} aria-label={__('Page title', 'radio-player')} placeholder={__('Page title', 'radio-player')}
                                               onChange={e => setTitle(e.target.value)} onKeyDown={e => e.key === 'Enter' && createPage()}/>
                                    </label>
                                    <button type="button" className="rp-b-btn rp-b-btn--primary rp-b-btn--sm" disabled={busy === 'new' || !title.trim()} onClick={createPage}>
                                        {busy === 'new' ? <span className="rp-b-spinner is-light"/> : <Icon name="plus" size={14} strokeWidth={2.4}/>}{__('Create', 'radio-player')}
                                    </button>
                                </div>
                                <span className="rp-pd-hint"><Icon name="info" size={12}/>{__('Saved as a draft so you can check it first.', 'radio-player')}</span>
                            </Row>

                            <Row icon="pin" tone="sky" title={__('Existing page', 'radio-player')} desc={__('Add it to the top of a page you pick', 'radio-player')} expanded={open === 'existing'} onClick={() => toggle('existing')}>
                                <div className="rp-pd-form">
                                    <div className="rp-b-grow">
                                        <ReactSelect options={pages || []} isLoading={!pages} value={pageId} onChange={setPageId} autoFocus
                                                     placeholder={__('Search your pages…', 'radio-player')} className="radio-player-select rp-b-select rp-pd-select" classNamePrefix="radio-player-select"
                                                     menuPortalTarget={document.body} styles={{menuPortal: base => ({...base, zIndex: 100001})}}/>
                                    </div>
                                    <button type="button" className="rp-b-btn rp-b-btn--primary rp-b-btn--sm" disabled={busy === 'existing' || !pageId} onClick={addToPage}>
                                        {busy === 'existing' ? <span className="rp-b-spinner is-light"/> : <Icon name="plus" size={14} strokeWidth={2.4}/>}{__('Add', 'radio-player')}
                                    </button>
                                </div>
                            </Row>

                            <Row icon="sticky" tone="violet" title={__('Every page', 'radio-player')} desc={__('A sticky bar that keeps playing while visitors browse', 'radio-player')}
                                 right={<span className="rp-pd-row__right">{!isPro && <ProBadge/>}{busy === 'sticky' ? <span className="rp-b-spinner"/> : <Switch checked={sticky} label={__('Show on every page', 'radio-player')} onChange={toggleSticky}/>}</span>}/>
                        </div>
                    </section>

                    <section>
                        <div className="rp-pd__label">{__('Or use code', 'radio-player')}</div>
                        <div className="rp-pd-list">
                            <Row icon="code" tone="muted" title={__('Shortcode', 'radio-player')} desc={__('Any page, post or widget · also a block and Elementor widget', 'radio-player')} right={null} expanded>
                                <div className="rp-pd-code">
                                    <code>{`[radio_player id="${player.id}"]`}</code>
                                    <button type="button" className="rp-b-btn rp-b-btn--line rp-b-btn--xs" onClick={() => copyShortcode(player.id)}><Icon name="copy" size={13}/>{__('Copy', 'radio-player')}</button>
                                </div>
                            </Row>
                            <Row icon="link" tone="muted" title={<>{__('Embed code', 'radio-player')}{!isPro && <ProBadge/>}</>} desc={__('Show this player on another website with an iframe', 'radio-player')}
                                 right={<button type="button" className="rp-b-btn rp-b-btn--line rp-b-btn--xs" onClick={embed}><Icon name="code" size={13}/>{__('Get code', 'radio-player')}</button>}/>
                        </div>
                    </section>
                </div>

                <div className="rp-pd__foot">
                    <span className={`rp-pd-status ${placedOn ? 'is-on' : ''}`}>
                        <span className="rp-b-dot"/>
                        {locations.length
                            ? <>{__('Used on:', 'radio-player')} {locations.map((l, i) => <React.Fragment key={i}>{i > 0 && ', '}<a href={l.url} target="_blank" rel="noreferrer">{l.title}</a></React.Fragment>)}{sticky && <>, {__('every page', 'radio-player')}</>}</>
                            : sticky ? __('Shown on every page', 'radio-player') : __('Not placed yet', 'radio-player')}
                    </span>
                    <button type="button" className="rp-b-btn rp-b-btn--primary rp-b-btn--sm" onClick={onClose}><Icon name="check" size={14} strokeWidth={2.6}/>{__('Done', 'radio-player')}</button>
                </div>
            </div>
        </div>
    );
}
