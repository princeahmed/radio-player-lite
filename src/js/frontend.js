/**
 * Radio Player 3.0 frontend entry.
 */
import RadioPlayerInit, {initKeyboard, unmountDetached} from './player';
import Toast from "./player/parts/Toast";
import {engine, engineStore} from "./player/core/engine";
import {normalizeConfig} from "./player/core/config";
import {openPopup, ensureStickyPlayer} from "./player/core/placements";
import {initPersistentPlayback} from "./player/core/persistent";
import {nowPlayingStore} from "./player/core/nowplaying";
import {mountReact, settings} from "./player/core/utils";
import initTooltips from "./includes/tooltip";

(function () {
    const isPro = !!window.radioPlayer?.isPro;

    // Styled tooltips on player buttons, with the keyboard shortcut when shortcuts are on.
    initTooltips({
        scope: '.rp-player, .rp-widget, .rp-popover__menu--portal, .rp-psheet, .rp-sticky-restore',
        shortcuts: (el) => {
            if (settings().keyboardShortcuts === false || !el.closest('.rp-player')) return '';
            if (el.matches('.rp-play')) return 'K';
            if (el.matches('.rp-volume__toggle')) return 'M';
            if (el.matches('.rp-next')) return '→';
            if (el.matches('.rp-prev')) return '←';
            return '';
        },
    });

    function mountToast() {
        if (document.querySelector('.rp-toast-root')) return;
        const el = document.createElement('div');
        el.className = 'rp-toast-root';
        document.body.appendChild(el);
        mountReact(el, <Toast/>);
    }

    function findPlayerConfig(id) {
        const players = window.radioPlayer.players || [];
        const p = players.find(item => parseInt(item.id) === parseInt(id));
        return p ? normalizeConfig({...p.config, id: p.id}) : null;
    }

    function initTriggers() {
        const {popupTriggers = [], stickyTriggers = []} = settings();

        if (!isPro) return;

        popupTriggers.forEach(({selector, player}) => {
            if (!selector) return;
            document.addEventListener('click', (e) => {
                if (e.target.closest && e.target.closest(selector)) {
                    e.preventDefault();
                    openPopup(parseInt(player));
                }
            });
        });

        stickyTriggers.forEach(({selector, player}) => {
            if (!selector) return;
            document.addEventListener('click', (e) => {
                if (!(e.target.closest && e.target.closest(selector))) return;
                const config = findPlayerConfig(player);
                if (!config) return;
                e.preventDefault();
                ensureStickyPlayer(config);
                engine.play(config, 0);
            });
        });
    }

    /**
     * Public developer API: window.RadioPlayer
     */
    window.RadioPlayer = {
        version: window.radioPlayer?.version,
        init: RadioPlayerInit,
        play(playerId, station = 0) {
            const config = findPlayerConfig(playerId) || (engineStore.get().playerId == playerId ? engineStore.get().player : null);
            const el = config ? null : document.querySelector(`.radio-player[data-id="${playerId}"] .rp-play`);
            if (config) engine.play(config, station);
            else if (el) el.click();
        },
        pause: () => engine.pause(),
        resume: () => engine.resume(),
        toggle: () => (engine.isActiveStatus(engineStore.get().status) ? engine.pause() : engine.resume()),
        next: () => engine.next(),
        prev: () => engine.prev(),
        setVolume: (v) => engine.setVolume(v),
        mute: () => engine.toggleMute(),
        sleep: (minutes) => engine.setSleep(minutes),
        getState: () => ({...engineStore.get(), station: engine.station}),
        getNowPlaying: () => nowPlayingStore.get(),
        on(event, callback) {
            const map = {statechange: 'radioplayer:statechange', trackchange: 'radioplayer:trackchange', pageload: 'radioplayer:pageload'};
            const name = map[event] || event;
            const handler = (e) => callback(e.detail);
            window.addEventListener(name, handler);
            return () => window.removeEventListener(name, handler);
        },
    };

    // Back-compat global
    window.RadioPlayerInit = RadioPlayerInit;

    function boot() {
        mountToast();
        RadioPlayerInit(document);
        initKeyboard();
        initTriggers();
        initPersistentPlayback({
            beforeSwap: () => null,
            onPageLoaded: () => {
                unmountDetached();
                RadioPlayerInit(document);
            },
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot, {once: true});
    } else {
        boot();
    }

    // Elementor editor / popups
    window.addEventListener('elementor/frontend/init', () => {
        ['radio_player', 'radio_player_now_playing', 'radio_player_history', 'radio_player_schedule'].forEach(name => {
            window.elementorFrontend?.hooks?.addAction(`frontend/element_ready/${name}.default`, ($el) => RadioPlayerInit($el && $el[0] ? $el[0] : document));
        });
    });
})();
