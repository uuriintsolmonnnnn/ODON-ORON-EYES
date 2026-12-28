"use client";

/**
 * Post-image renderer.
 *
 * Renders one frame of the real 3D universe at a given moment and viewpoint,
 * with a social-media caption layout on top. scripts/render-post.mjs opens this
 * page in headless Chrome and screenshots it (1080×1350 by default).
 *
 * Query params:
 *   time=ISO  mode=SKY|FOCUS|UNIVERSE|LANDING  targets=moon,jupiter  focus=saturn
 *   lang=mn|en  kicker=…  title=…  sub=…  meta=…  w=1080  h=1350
 */
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { useProgress } from '@react-three/drei';
import { useAppStore } from '@/lib/store';
import type { Scene } from '@/lib/scenes';

const UniverseCanvas = dynamic(() => import('@/components/engine/UniverseCanvas'), { ssr: false });

interface Params {
    w: number; h: number; lang: 'mn' | 'en';
    kicker: string; title: string; sub: string; meta: string; scene: Scene;
}

function readParams(): Params {
    const q = new URLSearchParams(window.location.search);
    const mode = (q.get('mode') ?? 'SKY') as Scene['mode'];
    return {
        w: Number(q.get('w') ?? 1080), h: Number(q.get('h') ?? 1350),
        lang: (q.get('lang') === 'en' ? 'en' : 'mn'),
        kicker: q.get('kicker') ?? '', title: q.get('title') ?? '', sub: q.get('sub') ?? '', meta: q.get('meta') ?? '',
        scene: {
            mode,
            focus: q.get('focus'),
            targets: q.get('targets')?.split(',').filter(Boolean),
            time: q.get('time') ?? undefined,
            ...(q.get('lat') ? { surface: { lat: Number(q.get('lat')), lon: Number(q.get('lon')) } } : {}),
            ...(q.get('fov') ? { fov: Number(q.get('fov')) } : {}),
        },
    };
}

export default function CapturePage() {
    const [p, setP] = useState<Params | null>(null);
    const { active, progress } = useProgress();
    const actions = useAppStore(s => s.actions);

    useEffect(() => {
        const params = readParams();
        setP(params);
        actions.setLang(params.lang);
        actions.applyScene(params.scene, { instant: true, play: false });
    }, [actions]);

    // Tell the renderer when textures are in and a few frames have been drawn
    useEffect(() => {
        if (!p || active || progress < 100) return;
        const id = setTimeout(() => { document.body.dataset.ready = '1'; }, 2500);
        return () => clearTimeout(id);
    }, [p, active, progress]);

    if (!p) return null;
    const portrait = p.h > p.w;

    return (
        <main className="bg-black overflow-hidden relative" style={{ width: p.w, height: p.h, fontFamily: 'Inter, sans-serif' }}>
            <style>{`
                html, body { overflow: hidden; background: #000; }
                /* hide planet labels except in sky views, where they name the dots */
                ${p.scene.mode === 'SKY'
                    ? `.capture-root [class*="tracking-[0.18em]"] { font-size: 22px !important; left: 34px !important; top: -15px !important; }
                       .capture-root [class*="rounded-full border"] { display: none !important; }`
                    : '.capture-root [class*="tracking-[0.18em]"], .capture-root [class*="rounded-full border"] { display:none }'}
            `}</style>
            {/* the 3D view fills the upper part so the subject sits above the caption */}
            <div className="capture-root absolute inset-x-0 top-0" style={{ height: '74%' }}>
                <UniverseCanvas />
            </div>

            {/* top bar */}
            <div className="absolute top-0 inset-x-0 p-12 flex items-start justify-between pointer-events-none"
                style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,0.65), transparent)' }}>
                <div>
                    <p className="font-display text-[30px] font-bold text-white tracking-tight leading-none">
                        ODON ORON <span className="text-blue-400">EYES</span>
                    </p>
                    <p className="font-mono text-[15px] text-white/60 tracking-[0.25em] uppercase mt-2">
                        {p.lang === 'mn' ? 'Бодит тооцоолсон дүрслэл' : 'Computed from real orbits'}
                    </p>
                </div>
                {p.kicker && (
                    <span className="font-mono text-[18px] font-bold text-black bg-white rounded-full px-5 py-2 uppercase tracking-wider">
                        {p.kicker}
                    </span>
                )}
            </div>

            {/* caption */}
            <div className="absolute bottom-0 inset-x-0 px-12 pb-12 pt-48 pointer-events-none"
                style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.92) 35%, rgba(0,0,0,0.55) 70%, transparent)' }}>
                <h1 className={`font-display font-bold text-white leading-[1.05] tracking-tight ${portrait ? 'text-[74px]' : 'text-[60px]'}`}>
                    {p.title}
                </h1>
                {p.sub && <p className="text-[30px] text-white/85 leading-snug mt-5 whitespace-pre-line">{p.sub}</p>}
                {p.meta && (
                    <p className="font-mono text-[22px] text-emerald-300 mt-6 tracking-wide">{p.meta}</p>
                )}
                <div className="mt-8 pt-6 border-t border-white/15 flex items-center justify-between">
                    <p className="font-mono text-[18px] text-white/55 tracking-[0.2em] uppercase">
                        {p.lang === 'mn' ? 'Улаанбаатар · 47.9°N' : 'Ulaanbaatar · 47.9°N'}
                    </p>
                    <p className="text-[19px] font-semibold text-white/80">
                        <span className="text-red-400">▶</span> @TheCosmicStickman
                    </p>
                </div>
            </div>
        </main>
    );
}
