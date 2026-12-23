/* Radio Player modules for the Divi 5 Visual Builder. Plain script: React and the Divi packages come from the builder. */
(function () {
    var cfg = window.radioPlayerDivi5;
    var hooks = window.vendor && window.vendor.wp && window.vendor.wp.hooks;

    if (!cfg || !hooks || !window.React) return;

    var React = window.React;
    var el = React.createElement;

    function settingsOf(attrs) {
        var out = {};
        var adv = (attrs && attrs.player && attrs.player.advanced) || {};

        Object.keys(adv).forEach(function (key) {
            var value = adv[key] && adv[key].desktop ? adv[key].desktop.value : undefined;
            if (typeof value === 'string' || typeof value === 'number') out[key] = String(value);
        });

        return out;
    }

    /*
     * Ask the site for the real markup, then let the player script mount it.
     * No React hooks here: WordPress and Divi each ship their own React, and hooks break across the two.
     */
    function load(node, type, settings) {
        var key = type + JSON.stringify(settings);

        if (!node || node.__rpKey === key) return;
        node.__rpKey = key;

        if (!node.innerHTML) node.innerHTML = '<p class="radio-player-widget-notice">' + cfg.i18n.loading + '</p>';

        var url = cfg.restUrl + (cfg.restUrl.indexOf('?') > -1 ? '&' : '?') + 'type=' + encodeURIComponent(type) + '&settings=' + encodeURIComponent(JSON.stringify(settings));

        fetch(url, {credentials: 'same-origin', headers: {'X-WP-Nonce': cfg.nonce}})
            .then(function (r) { return r.json(); })
            .then(function (d) {
                if (node.__rpKey !== key) return;

                node.innerHTML = (d && d.html) || '<p class="radio-player-widget-notice">' + cfg.i18n.choose + '</p>';

                var win = node.ownerDocument.defaultView;
                if (win && win.RadioPlayer && typeof win.RadioPlayer.init === 'function') win.RadioPlayer.init();
            })
            .catch(function () {
                if (node.__rpKey === key) node.innerHTML = '<p class="radio-player-widget-notice">' + cfg.i18n.choose + '</p>';
            });
    }

    function preview(type, settings) {
        return el('div', {className: 'radio_player_d5_inner', ref: function (node) { load(node, type, settings); }});
    }

    function register() {
        var module = window.divi && window.divi.module;
        var library = window.divi && window.divi.moduleLibrary;

        if (!module || !library || !library.registerModule) return;

        var ModuleContainer = module.ModuleContainer, StyleContainer = module.StyleContainer, elementClassnames = module.elementClassnames;

        function ModuleStyles(p) {
            return el(StyleContainer, {mode: p.mode, state: p.state, noStyleTag: p.noStyleTag},
                p.elements.style({attrName: 'module', styleProps: {disabledOn: {disabledModuleVisibility: p.settings ? p.settings.disabledModuleVisibility : undefined}}}));
        }

        function ModuleScriptData(p) {
            return el(React.Fragment, null, p.elements.scriptData({attrName: 'module'}));
        }

        function moduleClassnames(p) {
            p.classnamesInstance.add(elementClassnames({attrs: (p.attrs && p.attrs.module && p.attrs.module.decoration) || {}}));
        }

        Object.keys(cfg.modules).forEach(function (type) {
            var metadata = cfg.modules[type];
            var fields = metadata.attributes.player.settings.advanced;

            // Player and station lists come from the site, not from module.json.
            ['id', 'player'].forEach(function (k) { if (fields[k]) fields[k].item.component.props.options = cfg.players; });
            if (fields.station) fields.station.item.component.props.options = cfg.stations;

            library.registerModule(metadata, {
                metadata: metadata,
                placeholderContent: {},
                renderers: {
                    edit: function (props) {
                        return el(ModuleContainer, {
                                attrs: props.attrs, elements: props.elements, id: props.id, name: props.name,
                                moduleClassName: metadata.moduleClassName,
                                scriptDataComponent: ModuleScriptData, stylesComponent: ModuleStyles, classnamesFunction: moduleClassnames
                            },
                            props.elements.styleComponents({attrName: 'module'}),
                            preview(type, settingsOf(props.attrs)));
                    }
                }
            });
        });
    }

    hooks.addAction('divi.moduleLibrary.registerModuleLibraryStore.after', 'radioPlayer.modules', register);
})();
