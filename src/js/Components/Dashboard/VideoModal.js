import Icon from "./Icon";

const {useState, useEffect, useRef} = React;
const {__} = wp.i18n;

/**
 * Tour video popup. Opened with openVideo() from helpers.
 */
export default function VideoModal() {
    const [video, setVideo] = useState(null);
    const closeRef = useRef(null);

    useEffect(() => {
        const show = (e) => setVideo(e.detail || null);
        window.addEventListener('rp-dash-video', show);
        return () => window.removeEventListener('rp-dash-video', show);
    }, []);

    useEffect(() => {
        if (!video) return;
        const onKey = (e) => e.key === 'Escape' && setVideo(null);
        document.addEventListener('keydown', onKey);
        document.body.classList.add('rp-dash-noscroll');
        setTimeout(() => closeRef.current && closeRef.current.focus(), 0);
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.classList.remove('rp-dash-noscroll');
        };
    }, [video]);

    if (!video || !video.videoId) return null;

    const close = () => setVideo(null);
    const src = `https://www.youtube.com/embed/${encodeURIComponent(video.videoId)}?rel=0&autoplay=1`;

    return (
        <div className="rp-vid" role="presentation" onMouseDown={e => e.target === e.currentTarget && close()}>
            <div className="rp-vid__dialog" role="dialog" aria-modal="true" aria-labelledby="rp-vid-title">
                <header className="rp-vid__head">
                    <span className="rp-vid__ico" aria-hidden="true"><Icon name="playCircle" size={20}/></span>
                    <div>
                        <h2 id="rp-vid-title">{__('Radio Player in 2 minutes', 'radio-player')}</h2>
                        <p>{__('See how to create a player, add stations and show it on your site.', 'radio-player')}</p>
                    </div>
                    <button ref={closeRef} type="button" className="rp-vid__close" onClick={close} aria-label={__('Close video', 'radio-player')}>
                        <Icon name="close" size={18}/>
                    </button>
                </header>

                <div className="rp-vid__frame">
                    <iframe src={src} title={video.title || __('Radio Player tour', 'radio-player')} frameBorder="0"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen/>
                </div>
            </div>
        </div>
    );
}
