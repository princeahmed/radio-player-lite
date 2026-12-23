const {__, _n, sprintf} = wp.i18n;

export const data = () => window.radioPlayerDashboard || {};

export function api(path, options = {}) {
    return wp.apiFetch({...options, path: `/radio-player/v1/${path}`});
}

export function post(action, payload = {}) {
    return wp.ajax.post(action, {nonce: radioPlayer.nonce, ...payload});
}

export function timeAgo(seconds) {
    const diff = Math.max(0, Math.round(Date.now() / 1000 - seconds));
    if (diff < 60) return __('just now', 'radio-player');
    const m = Math.round(diff / 60);
    if (m < 60) return sprintf(_n('%d min ago', '%d min ago', m, 'radio-player'), m);
    const h = Math.round(m / 60);
    if (h < 24) return sprintf(_n('%d hour ago', '%d hours ago', h, 'radio-player'), h);
    const d = Math.round(h / 24);
    return sprintf(_n('%d day ago', '%d days ago', d, 'radio-player'), d);
}

export function hours(seconds) {
    const h = seconds / 3600;
    if (h >= 10) return `${Math.round(h).toLocaleString()} h`;
    if (h >= 1) return `${h.toFixed(1)} h`;
    return `${Math.round(seconds / 60)} min`;
}

export function change(current, previous) {
    if (!previous && !current) return undefined;
    if (!previous) return null;
    return Math.round(((current - previous) / previous) * 100);
}

export function greeting() {
    const hour = new Date().getHours();
    if (hour < 12) return __('Good morning.', 'radio-player');
    if (hour < 18) return __('Good afternoon.', 'radio-player');
    return __('Good evening.', 'radio-player');
}

/**
 * Gradient placeholder for stations/songs without artwork.
 */
const GRADIENTS = [
    ['#fde68a', '#f472b6'], ['#cbd5e1', '#334155'], ['#fed7aa', '#fb7185'], ['#7f1d1d', '#f97316'],
    ['#a7f3d0', '#059669'], ['#c7d2fe', '#4338ca'], ['#fecaca', '#b91c1c'], ['#bae6fd', '#0369a1'],
];

export function gradient(seed = '') {
    let n = 0;
    for (let i = 0; i < seed.length; i++) n = (n + seed.charCodeAt(i)) % GRADIENTS.length;
    const [a, b] = GRADIENTS[n];
    return `linear-gradient(135deg, ${a}, ${b})`;
}

export function openVideo(videoId, title) {
    window.dispatchEvent(new CustomEvent('rp-dash-video', {detail: {videoId, title}}));
}

export const storage = {
    get(key, fallback) {
        try {
            const v = localStorage.getItem(key);
            return v === null ? fallback : JSON.parse(v);
        } catch (e) {
            return fallback;
        }
    },
    set(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch (e) {
        }
    },
};
