/**
 * Editor UI for the Now Playing and Track History blocks (no build step needed).
 */
(function (wp, data) {
    if (!wp || !wp.blocks) return;

    var el = wp.element.createElement;
    var __ = wp.i18n.__;
    var be = wp.blockEditor || wp.editor;
    var c = wp.components;
    var players = (data && data.players) || [];

    function playerOptions() {
        return [{value: 0, label: __('— Select a player —', 'radio-player')}].concat(players.map(function (p) {
            return {value: p.id, label: p.title + ' (#' + p.id + ')'};
        }));
    }

    function stationOptions(playerId) {
        var p = players.find(function (x) { return x.id === playerId; });
        return [{value: '', label: __('All stations of the player', 'radio-player')}].concat(((p && p.stations) || []).map(function (s) {
            return {value: s.uid, label: s.title};
        }));
    }

    function summary(attributes) {
        var p = players.find(function (x) { return x.id === attributes.player; });
        if (!p) return __('Choose a player in the block settings.', 'radio-player');
        var s = (p.stations || []).find(function (x) { return x.uid === attributes.station; });
        return p.title + (s ? ' › ' + s.title : '');
    }

    function sourceControls(attributes, setAttributes) {
        return [
            el(c.SelectControl, {
                key: 'player',
                label: __('Player', 'radio-player'),
                value: attributes.player,
                options: playerOptions(),
                onChange: function (v) { setAttributes({player: parseInt(v, 10) || 0, station: ''}); }
            }),
            attributes.player ? el(c.SelectControl, {
                key: 'station',
                label: __('Station', 'radio-player'),
                value: attributes.station,
                options: stationOptions(attributes.player),
                onChange: function (v) { setAttributes({station: v}); }
            }) : null
        ];
    }

    function preview(icon, title, attributes, extra) {
        return el('div', {className: 'rp-block-preview'},
            el('span', {className: 'dashicons dashicons-' + icon}),
            el('div', null,
                el('strong', null, title),
                el('div', {className: 'rp-block-preview__desc'}, summary(attributes)),
                extra ? el('div', {className: 'rp-block-preview__desc'}, extra) : null
            )
        );
    }

    wp.blocks.registerBlockType('radio-player/now-playing', {
        title: __('Radio Player – Now Playing', 'radio-player'),
        description: __('Shows the song playing right now on one or more stations, with a play button.', 'radio-player'),
        icon: 'format-audio',
        category: 'media',
        keywords: ['radio', 'now playing', 'song'],
        attributes: {
            player: {type: 'number', default: 0},
            station: {type: 'string', default: ''},
            layout: {type: 'string', default: 'card'}
        },
        edit: function (props) {
            var a = props.attributes;
            return el('div', be.useBlockProps ? be.useBlockProps() : {},
                el(be.InspectorControls, null,
                    el(c.PanelBody, {title: __('Now Playing', 'radio-player')},
                        sourceControls(a, props.setAttributes),
                        el(c.SelectControl, {
                            label: __('Style', 'radio-player'),
                            value: a.layout,
                            options: [{value: 'card', label: __('Card', 'radio-player')}, {value: 'inline', label: __('Inline', 'radio-player')}],
                            onChange: function (v) { props.setAttributes({layout: v}); }
                        })
                    )
                ),
                preview('format-audio', __('Now Playing', 'radio-player'), a)
            );
        },
        save: function () { return null; }
    });

    wp.blocks.registerBlockType('radio-player/schedule', {
        title: __('Radio Player – Program Schedule', 'radio-player'),
        description: __('The weekly program schedule of a station, with what’s on air now (PRO).', 'radio-player'),
        icon: 'calendar-alt',
        category: 'media',
        keywords: ['radio', 'schedule', 'programs', 'shows', 'timetable'],
        attributes: {
            player: {type: 'number', default: 0},
            station: {type: 'string', default: ''},
            view: {type: 'string', default: 'week'}
        },
        edit: function (props) {
            var a = props.attributes;
            return el('div', be.useBlockProps ? be.useBlockProps() : {},
                el(be.InspectorControls, null,
                    el(c.PanelBody, {title: __('Program Schedule', 'radio-player')},
                        sourceControls(a, props.setAttributes),
                        el(c.SelectControl, {
                            label: __('Layout', 'radio-player'),
                            value: a.view,
                            options: [{value: 'week', label: __('Week grid', 'radio-player')}, {value: 'list', label: __('List by day', 'radio-player')}],
                            onChange: function (v) { props.setAttributes({view: v}); }
                        })
                    )
                ),
                preview('calendar-alt', __('Program Schedule', 'radio-player'), a, !data.isPro ? __('Requires Radio Player PRO.', 'radio-player') : (a.view === 'list' ? __('List by day', 'radio-player') : __('Week grid', 'radio-player')))
            );
        },
        save: function () { return null; }
    });

    wp.blocks.registerBlockType('radio-player/history', {
        title: __('Radio Player – Track History', 'radio-player'),
        description: __('Recently played songs for a station, with optional search (PRO).', 'radio-player'),
        icon: 'backup',
        category: 'media',
        keywords: ['radio', 'history', 'recently played', 'playlist'],
        attributes: {
            player: {type: 'number', default: 0},
            station: {type: 'string', default: ''},
            limit: {type: 'number', default: 10},
            layout: {type: 'string', default: 'list'},
            search: {type: 'boolean', default: false}
        },
        edit: function (props) {
            var a = props.attributes;
            return el('div', be.useBlockProps ? be.useBlockProps() : {},
                el(be.InspectorControls, null,
                    el(c.PanelBody, {title: __('Track History', 'radio-player')},
                        sourceControls(a, props.setAttributes),
                        el(c.RangeControl, {
                            label: __('Songs to show', 'radio-player'),
                            value: a.limit, min: 3, max: 100,
                            onChange: function (v) { props.setAttributes({limit: v}); }
                        }),
                        el(c.SelectControl, {
                            label: __('Style', 'radio-player'),
                            value: a.layout,
                            options: [
                                {value: 'list', label: __('List', 'radio-player')},
                                {value: 'grid', label: __('Grid', 'radio-player')},
                                {value: 'compact', label: __('Compact', 'radio-player')}
                            ],
                            onChange: function (v) { props.setAttributes({layout: v}); }
                        }),
                        el(c.ToggleControl, {
                            label: __('Search and date filter', 'radio-player'),
                            checked: a.search,
                            onChange: function (v) { props.setAttributes({search: v}); }
                        })
                    )
                ),
                preview('backup', __('Track History', 'radio-player'), a, !data.isPro ? __('Requires Radio Player PRO.', 'radio-player') : a.limit + ' ' + __('songs', 'radio-player'))
            );
        },
        save: function () { return null; }
    });
})(window.wp, window.radioPlayerBlocks);
