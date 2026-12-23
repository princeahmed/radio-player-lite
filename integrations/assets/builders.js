/**
 * Page builders add players to the page without a reload. Mount them when they appear.
 */
(function () {
    if (!window.MutationObserver) return;

    var timer;
    var roots = '.radio_player, .radio-player-widget';

    function mount() {
        clearTimeout(timer);
        timer = setTimeout(function () {
            if (window.RadioPlayer && typeof window.RadioPlayer.init === 'function') {
                try {
                    window.RadioPlayer.init();
                } catch (e) {
                }
            }
        }, 150);
    }

    new MutationObserver(function (mutations) {
        for (var i = 0; i < mutations.length; i++) {
            var nodes = mutations[i].addedNodes;
            for (var j = 0; j < nodes.length; j++) {
                var el = nodes[j];
                if (el.nodeType !== 1) continue;
                if ((el.matches && el.matches(roots)) || (el.querySelector && el.querySelector(roots))) {
                    mount();
                    return;
                }
            }
        }
    }).observe(document.documentElement, {childList: true, subtree: true});
})();
