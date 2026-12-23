/**
 * Confetti celebration: a burst from the success check plus two side cannons,
 * with gravity, drag, spin and flutter. Canvas based, ~4 seconds, no libraries.
 */
const {useEffect, useRef} = React;

const COLORS = ['#22c55e', '#fbbf24', '#f472b6', '#6366f1', '#38bdf8', '#f97316', '#a3e635'];

function makeParticle(x, y, angle, speed) {
    const shape = Math.random();
    return {
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        w: 6 + Math.random() * 7,
        h: 8 + Math.random() * 10,
        r: Math.random() * Math.PI,
        vr: (Math.random() - .5) * .35,
        tilt: Math.random() * Math.PI,
        vt: .08 + Math.random() * .12,
        color: COLORS[(Math.random() * COLORS.length) | 0],
        type: shape < .55 ? 'rect' : shape < .85 ? 'circle' : 'ribbon',
        life: 1,
        decay: .0018 + Math.random() * .0028,
    };
}

export default function Confetti({origin}) {
    const ref = useRef(null);

    useEffect(() => {
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

        const canvas = ref.current;
        const ctx = canvas.getContext('2d');
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        let W, H, raf, particles = [];

        const resize = () => {
            W = window.innerWidth;
            H = window.innerHeight;
            canvas.width = W * dpr;
            canvas.height = H * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };
        resize();
        window.addEventListener('resize', resize);

        const burst = () => {
            const o = origin && origin.current ? origin.current.getBoundingClientRect() : null;
            const cx = o ? o.left + o.width / 2 : W / 2;
            const cy = o ? o.top + o.height / 2 : H / 3;

            // Explosion from the check mark, all directions, biased upward.
            for (let i = 0; i < 140; i++) {
                const a = -Math.PI / 2 + (Math.random() - .5) * Math.PI * 1.9;
                particles.push(makeParticle(cx, cy, a, 6 + Math.random() * 11));
            }
        };

        const cannons = () => {
            // Two cannons from the bottom corners, aimed up and inward.
            for (let i = 0; i < 90; i++) {
                particles.push(makeParticle(0, H, -Math.PI / 3 - Math.random() * .45, 14 + Math.random() * 10));
                particles.push(makeParticle(W, H, -Math.PI * 2 / 3 + Math.random() * .45, 14 + Math.random() * 10));
            }
        };

        const rain = () => {
            // A soft shower from the top edge.
            for (let i = 0; i < 120; i++) {
                const p = makeParticle(Math.random() * W, -20 - Math.random() * 200, Math.PI / 2, 1 + Math.random() * 2);
                particles.push(p);
            }
        };

        burst();
        const t1 = setTimeout(cannons, 250);
        const t2 = setTimeout(burst, 900);
        const t3 = setTimeout(rain, 1500);

        const draw = () => {
            ctx.clearRect(0, 0, W, H);

            particles.forEach(p => {
                p.vx *= .985;
                p.vy = Math.min(p.vy * .985 + .26, 5.5);  // gravity + drag, gentle terminal speed
                p.x += p.vx + Math.sin(p.tilt) * .8; // flutter
                p.y += p.vy;
                p.r += p.vr;
                p.tilt += p.vt;
                if (p.vy > 0) p.life -= p.decay;

                ctx.save();
                ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
                ctx.translate(p.x, p.y);
                ctx.rotate(p.r);
                ctx.fillStyle = p.color;

                if (p.type === 'circle') {
                    ctx.beginPath();
                    ctx.arc(0, 0, p.w / 2.2, 0, Math.PI * 2);
                    ctx.fill();
                } else if (p.type === 'ribbon') {
                    ctx.scale(1, Math.cos(p.tilt));
                    ctx.fillRect(-p.w / 4, -p.h, p.w / 2, p.h * 2);
                } else {
                    ctx.scale(1, Math.cos(p.tilt));   // 3D flip
                    ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
                }
                ctx.restore();
            });

            particles = particles.filter(p => p.life > 0 && p.y < H + 40);
            if (particles.length) raf = requestAnimationFrame(draw);
        };
        raf = requestAnimationFrame(draw);

        return () => {
            cancelAnimationFrame(raf);
            clearTimeout(t1);
            clearTimeout(t2);
            clearTimeout(t3);
            window.removeEventListener('resize', resize);
        };
    }, []);

    return <canvas ref={ref} className="rp-wiz-confetti-canvas" aria-hidden="true"/>;
}
