"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { ACESFilmicToneMapping, PCFSoftShadowMap, SRGBColorSpace } from 'three';
import { ChevronDown, ChevronUp, MoveUp, Rocket, ArrowBigUp } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { JUMP_SPEED, SURFACES } from '@/lib/surface';
import { NAMES } from '@/lib/events';
import { t } from '@/lib/i18n';
import { SurfaceControls, SurfaceScene } from './SurfaceScene';

const KEYS: Record<string, [('forward' | 'strafe'), number]> = {
    KeyW: ['forward', 1], ArrowUp: ['forward', 1], KeyS: ['forward', -1], ArrowDown: ['forward', -1],
    KeyA: ['strafe', -1], ArrowLeft: ['strafe', -1], KeyD: ['strafe', 1], ArrowRight: ['strafe', 1],
};

/** Full-screen first-person view from the ground (or cloud tops) of a world */
export default function SurfaceView({ id }: { id: string }) {
    const site = SURFACES[id];
    const lang = useAppStore(s => s.lang);
    const takeOff = useAppStore(s => s.actions.takeOff);
    const rock = site.kind === 'rock';
    const ctl = useRef<SurfaceControls>({ forward: 0, strafe: 0, run: false, jump: false, dx: 0, dy: 0 }).current;
    const [sharp, setSharp] = useState(1.25); // pixel density, adapted to the device
    const altRef = useRef<HTMLSpanElement>(null);
    const [landed, setLanded] = useState(false);
    const [black, setBlack] = useState(true);
    const [jumped, setJumped] = useState<number | null>(null);
    const [open, setOpen] = useState(() => typeof window === 'undefined' || window.innerWidth >= 768);
    const [instant] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    ctl.onAltitude = (m) => {
        if (altRef.current) altRef.current.textContent = `${m < 10 ? m.toFixed(1) : Math.round(m)} ${rock ? (lang === 'mn' ? 'м' : 'm') : (lang === 'mn' ? 'км' : 'km')}`;
    };
    ctl.onReady = () => setBlack(false);
    ctl.onStepOut = () => {
        if (!rock) { setLanded(true); return; }
        setBlack(true); // brief blackout: from the cabin to the ground
        setTimeout(() => { setLanded(true); setBlack(false); }, 650);
    };
    ctl.onJump = (m) => setJumped(m);

    const leave = useCallback(() => {
        setBlack(true);
        setTimeout(takeOff, 500);
    }, [takeOff]);

    useEffect(() => {
        const held = new Set<string>();
        const sync = () => {
            ctl.forward = 0; ctl.strafe = 0;
            held.forEach(k => { const m = KEYS[k]; if (m) ctl[m[0]] += m[1]; });
            ctl.run = held.has('ShiftLeft') || held.has('ShiftRight');
        };
        const down = (e: KeyboardEvent) => {
            if (e.code === 'Escape') { leave(); return; }
            if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) ctl.jump = true; return; }
            if (KEYS[e.code]) e.preventDefault();
            held.add(e.code); sync();
        };
        const up = (e: KeyboardEvent) => { held.delete(e.code); sync(); };
        const blur = () => { held.clear(); sync(); };
        window.addEventListener('keydown', down);
        window.addEventListener('keyup', up);
        window.addEventListener('blur', blur);
        return () => {
            window.removeEventListener('keydown', down);
            window.removeEventListener('keyup', up);
            window.removeEventListener('blur', blur);
        };
    }, [ctl, leave]);

    const drag = useRef<{ id: number; x: number; y: number } | null>(null);
    const g = site.gravity / 9.81;
    const jumpH = (JUMP_SPEED * JUMP_SPEED) / (2 * site.gravity);
    const sunSize = 1 / site.au;
    const num = (v: number) => v >= 10 ? v.toFixed(0) : v >= 0.1 ? v.toFixed(1) : v.toFixed(2);
    const stats: [string, string][] = [
        [t('sfTemp', lang), site.temp[lang]],
        [t('sfAir', lang), site.air[lang]],
        [t('sfWeight', lang), `${Math.round(50 * g)} ${lang === 'mn' ? 'кг мэт' : 'kg'}`],
        [t('sfSun', lang), id === 'venus' ? t('sfHidden', lang) : site.au === 1 ? t('sfSame', lang) : `× ${num(sunSize)}`],
    ];
    const pill = 'pointer-events-auto h-12 px-5 rounded-full flex items-center justify-center gap-2 text-sm font-bold transition-colors select-none touch-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-300';

    return (
        <div className="absolute inset-0 z-40 bg-black">
            <div
                className="absolute inset-0 cursor-grab active:cursor-grabbing touch-none"
                onPointerDown={e => { drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }}
                onPointerMove={e => {
                    const d = drag.current;
                    if (!d || d.id !== e.pointerId) return;
                    ctl.dx -= (e.clientX - d.x) * 0.0032; ctl.dy -= (e.clientY - d.y) * 0.0032;
                    d.x = e.clientX; d.y = e.clientY;
                }}
                onPointerUp={() => { drag.current = null; }}
                onPointerCancel={() => { drag.current = null; }}
            >
                <Canvas
                    shadows={{ type: PCFSoftShadowMap }}
                    dpr={[Math.min(1, sharp), sharp]}
                    camera={{ fov: 62, near: 0.08, far: 26000, position: [0, 900, 0] }}
                    gl={{ antialias: true, toneMapping: ACESFilmicToneMapping, toneMappingExposure: 1, outputColorSpace: SRGBColorSpace }}
                >
                    <PerformanceMonitor bounds={() => [45, 58]} flipflops={2}
                        onDecline={() => setSharp(s => Math.max(0.6, s - 0.2))}
                        onIncline={() => setSharp(s => Math.min(1.5, s + 0.25))}
                        onFallback={() => setSharp(s => Math.min(0.9, s))} />
                    <SurfaceScene site={site} ctl={ctl} instant={instant} showCraft={landed} />
                </Canvas>
            </div>

            <div className={`absolute inset-0 bg-black pointer-events-none transition-opacity duration-500 ${black ? 'opacity-100' : 'opacity-0'}`} />

            <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-4 md:p-6">
                <div className="flex justify-between items-start gap-3">
                    <div className="max-w-[21rem] rounded-2xl bg-black/75 border border-white/10 p-4 pointer-events-auto">
                        <button className="w-full flex items-start justify-between gap-3 text-left" onClick={() => setOpen(o => !o)} aria-expanded={open}>
                            <span>
                                <span className="block font-display text-xl font-bold text-white">{NAMES[id][lang]}</span>
                                <span className="block text-sm text-white/75 mt-0.5">{site.place[lang]}</span>
                            </span>
                            {open ? <ChevronUp className="w-5 h-5 text-white/60 mt-1" /> : <ChevronDown className="w-5 h-5 text-white/60 mt-1" />}
                        </button>
                        {open && (
                            <>
                                <dl className="mt-3 pt-3 border-t border-white/10 space-y-1.5 text-[13px]">
                                    {stats.map(([k, v]) => (
                                        <div key={k} className="flex justify-between gap-4">
                                            <dt className="text-white/60 shrink-0">{k}</dt>
                                            <dd className="text-white text-right">{v}</dd>
                                        </div>
                                    ))}
                                </dl>
                                <p className="mt-3 text-[13px] leading-relaxed text-white/85">{site.fact[lang]}</p>
                                <p className="mt-2 text-[11px] text-white/50">{t(rock ? 'sfModelRock' : 'sfModelCloud', lang)}</p>
                            </>
                        )}
                    </div>
                    <button onClick={leave} className={`${pill} shrink-0 bg-white text-black hover:bg-blue-100`}>
                        <Rocket className="w-4 h-4" /> {t('sfTakeOff', lang)}
                    </button>
                </div>

                <div className="flex flex-col items-center gap-3">
                    {!landed ? (
                        <p className="px-5 py-2.5 rounded-full bg-black/65 text-white text-sm font-mono tabular-nums">
                            {t(rock ? 'sfDescending' : 'sfSinking', lang)} <span ref={altRef} className="font-bold" />
                        </p>
                    ) : (
                        <>
                            <p role="status" className="px-4 py-2 rounded-full bg-black/65 text-white text-sm text-center">
                                {jumped !== null
                                    ? `${t('sfJumped', lang)} ${jumped.toFixed(2)} ${lang === 'mn' ? 'м' : 'm'} · ${NAMES.earth[lang]}: ${((JUMP_SPEED ** 2) / (2 * 9.81)).toFixed(2)} ${lang === 'mn' ? 'м' : 'm'}`
                                    : site.look[lang]}
                            </p>
                            {rock && (
                                <div className="flex gap-2">
                                    <button
                                        className={`${pill} bg-black/65 text-white border border-white/20 hover:bg-white/15`}
                                        onPointerDown={() => { ctl.forward = 1; }} onPointerUp={() => { ctl.forward = 0; }}
                                        onPointerLeave={() => { ctl.forward = 0; }} onPointerCancel={() => { ctl.forward = 0; }}
                                        onContextMenu={e => e.preventDefault()}
                                    >
                                        <MoveUp className="w-4 h-4" /> {t('sfWalk', lang)}
                                    </button>
                                    <button
                                        className={`${pill} bg-blue-600 text-white hover:bg-blue-500`}
                                        onClick={e => { ctl.jump = true; e.currentTarget.blur(); }}
                                    >
                                        <ArrowBigUp className="w-5 h-5" /> {t('sfJump', lang)}
                                    </button>
                                </div>
                            )}
                            <p className="hidden md:block text-xs text-white/80" style={{ textShadow: '0 0 6px #000, 0 0 2px #000' }}>
                                {t(rock ? 'sfHintRock' : 'sfHintCloud', lang)}
                            </p>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
