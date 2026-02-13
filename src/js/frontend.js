import RadioPlayerInit from './player';
import { openPopup, openStickyPlayer } from "./includes/functions";
import metadataHandler from "./includes/metadata-handler";

const { isPro, settings } = radioPlayer;

; (function ($) {

    const app = {

        init: function () {

            window.RadioPlayerInit = RadioPlayerInit;
            RadioPlayerInit();

            $(window).on('elementor/frontend/init', function () {
                window.elementorFrontend.hooks.addAction('frontend/element_ready/radio_player.default', RadioPlayerInit);
            });

        },

        ready: function () {

            metadataHandler.init();

            if (isPro) {
                // Handle popup triggers
                app.handlePopupTriggers();

                // Handle sticky triggers
                app.handleStickyTriggers();

                // Handle sticky draggable
                app.handleStickyDraggable();
            }

        },

        handlePopupTriggers: () => {
            const { popupTriggers = [] } = settings;

            if (popupTriggers.length) {
                const selectors = popupTriggers.map((trigger) => trigger.selector);
                const playerIds = popupTriggers.map((trigger) => parseInt(trigger.player));

                selectors.forEach((selector, index) => {

                    if (!selector) return;

                    $(document).on('click', selector, function (e) {
                        e.preventDefault();
                        openPopup(playerIds[index]);
                    });
                });
            }
        },

        handleStickyTriggers: () => {
            const players = window.radioPlayer?.players;
            const { stickyTriggers = [] } = settings;

            if (stickyTriggers.length) {
                const selectors = stickyTriggers.map((trigger) => trigger.selector);
                const playerIds = stickyTriggers.map((trigger) => parseInt(trigger.player));

                selectors.forEach((selector, index) => {
                    const player = players.find(player => player.id === playerIds[index]);
                    let data = player?.config;

                    if (!selector || !data) return;

                    $(document).on('click', selector, function (e) {
                        e.preventDefault();

                        // open sticky player
                        openStickyPlayer(data);
                    });
                });
            }
        },

        handleStickyDraggable: () => {

            const { draggableFloating = true } = settings;
            if (!isPro || !draggableFloating) return;

            let element = document.querySelector('.radio-player.floating.draggable');

            if (!element) {
                // if element not found then try again
                setTimeout(() => {
                    app.handleStickyDraggable();
                }, 100);
                return;
            }

            // Restore saved position
            const saved = localStorage.getItem('radio_player_sticky_position');
            if (saved) {
                const pos = JSON.parse(saved);
                element.style.position = 'fixed';
                element.style.top = pos.top + 'px';
                element.style.left = pos.left + 'px';
            }

            let isDragging = false;
            let offsetX = 0, offsetY = 0;
            let startX = 0, startY = 0;

            const DRAG_THRESHOLD = 6;

            const startDrag = (clientX, clientY) => {
                isDragging = true;
                const rect = element.getBoundingClientRect();
                offsetX = clientX - rect.left;
                offsetY = clientY - rect.top;
            };

            const moveDrag = (clientX, clientY) => {
                if (!isDragging) return;

                const left = clientX - offsetX;
                const top = clientY - offsetY;

                element.style.position = 'fixed';
                element.style.left = left + 'px';
                element.style.top = top + 'px';

                localStorage.setItem(
                    'radio_player_sticky_position',
                    JSON.stringify({ top, left })
                );
            };

            const endDrag = () => {
                isDragging = false;
            };

            // Mouse events (unchanged)
            element.addEventListener('mousedown', e => {
                startDrag(e.clientX, e.clientY);
            });

            document.addEventListener('mousemove', e => {
                moveDrag(e.clientX, e.clientY);
            });

            document.addEventListener('mouseup', endDrag);

            // Touch events (FIXED)
            element.addEventListener('touchstart', e => {
                if (!e.touches || !e.touches[0]) return;

                const t = e.touches[0];
                startX = t.clientX;
                startY = t.clientY;
                isDragging = false; // IMPORTANT
            }, { passive: true }); // allow scroll initially

            element.addEventListener('touchmove', e => {
                if (!e.touches || !e.touches[0]) return;

                const t = e.touches[0];
                const dx = Math.abs(t.clientX - startX);
                const dy = Math.abs(t.clientY - startY);

                // only start dragging after threshold
                if (!isDragging && (dx > DRAG_THRESHOLD || dy > DRAG_THRESHOLD)) {
                    startDrag(t.clientX, t.clientY);
                }

                if (!isDragging) return;

                moveDrag(t.clientX, t.clientY);
                e.preventDefault(); // only while dragging
            }, { passive: false });

            element.addEventListener('touchend', endDrag);
        }
    }

    app.init();
    $(document).ready(app.ready);

})(jQuery);
