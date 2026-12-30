"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { ACESFilmicToneMapping, AgXToneMapping, PCFSoftShadowMap, SRGBColorSpace } from 'three';
import { ArrowBigDown, ArrowBigUp, ChevronDown, ChevronUp, FastForward, MoveUp, Rocket, RotateCcw, ShieldCheck, ShieldOff, Volume2, VolumeX } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { EXPERIENCE, fallMoment, FALL_END, makeFall } from '@/lib/experience';
import { JUMP_SPEED, SURFACES } from '@/lib/surface';
import { NAMES } from '@/lib/events';
import { jumpOf, MOON_EXPERIENCE, MOON_NAMES, MOON_SITES, spell } from '@/lib/moonSites';
import { t } from '@/lib/i18n';
import { DEEP, deepAt, TRIPS, tripText, TRIP_S } from '@/lib/journey';
import { Cockpit, CockpitHandle } from './Cockpit';
import { DeepDive, Journey, TripControls } from './Journey';
import { Soundscape } from './sound';
import { SurfaceScene } from './SurfaceScene';

const KEYS: Record<string, [('forward' | 'strafe'), number]> = {
    KeyW: ['forward', 1], ArrowUp: ['forward', 1], KeyS: ['forward', -1], ArrowDown: ['forward', -1],
    KeyA: ['strafe', -1], ArrowLeft: ['strafe', -1], KeyD: ['strafe', 1], ArrowRight: ['strafe', 1],
};

/** Full-screen first-person view from the ground (or cloud tops) of a world */
export default function SurfaceView({ id, withTrip, onLeave }: { id: string; withTrip: boolean; /** moons are visited from the satellites page */ onLeave?: () => void }) {
    const site = SURFACES[id] ?? MOON_SITES[id];
    const lang = useAppStore(s => s.lang);
    const back = useAppStore(s => s.actions.takeOff), takeOff = onLeave ?? back;
    const rock = site.kind === 'rock';
    const ctl = useRef<TripControls>({ forward: 0, strafe: 0, run: false, jump: false, dx: 0, dy: 0 }).current;
    const [sharp, setSharp] = useState(1.25); // pixel density, adapted to the device
    const altRef = useRef<HTMLSpanElement>(null);
    const [landed, setLanded] = useState(false);
    const [black, setBlack] = useState(true);
    const [jumped, setJumped] = useState<number | null>(null);
    const [flying, setFlying] = useState(0);        // a long jump under way: how much it is sped up
    const [open, setOpen] = useState(false);
    const exp = EXPERIENCE[id] ?? MOON_EXPERIENCE[id];
    const [bare, setBare] = useState(false);
    const [caption, setCaption] = useState('');
    const [over, setOver] = useState<'bare' | 'fall' | 'core' | null>(null);
    const [run, setRun] = useState(0);              // remounts the scene to fall again
    const [muted, setMuted] = useState(false);
    // 'trip' = in the ship, 'place' = on the ground or falling, 'deep' = far below the clouds
    const [stage, setStage] = useState<'trip' | 'place' | 'deep'>(withTrip ? 'trip' : 'place');
    const [hatch, setHatch] = useState(false);
    const cockpit = useRef<CockpitHandle>(null);
    const said = useRef('');
    const say = (s: string) => { if (said.current !== s) { said.current = s; setCaption(s); } };
    const go = (next: 'trip' | 'place' | 'deep') => {
        setBlack(true);
        setTimeout(() => { said.current = ''; setCaption(''); setHatch(false); setOver(null); setBare(false); setLanded(false); fallText.current = null; setStage(next); setRun(n => n + 1); }, 520);
    };
    const sound = useRef<Soundscape | null>(null);
    const clock = useRef(0);                        // seconds since stepping out / taking the suit off
    const fogLight = useRef(1);
    const fallText = useRef<string | null>(null);
    const fogRef = useRef<HTMLDivElement>(null), tunnelRef = useRef<HTMLDivElement>(null), tintRef = useRef<HTMLDivElement>(null), barRef = useRef<HTMLSpanElement>(null);
    const dRef = useRef<HTMLElement>(null), pRef = useRef<HTMLElement>(null), tRef = useRef<HTMLElement>(null), vRef = useRef<HTMLElement>(null);
    const [rate] = useState(() => rock ? 1 : makeFall(id, site.gravity).rate);
    const helmet = id !== 'earth' && !bare;
    const [instant] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    ctl.onAltitude = (m) => {
        if (altRef.current) altRef.current.textContent = `${m < 10 ? m.toFixed(1) : Math.round(m)} ${rock ? (lang === 'mn' ? 'м' : 'm') : (lang === 'mn' ? 'км' : 'km')}`;
    };
    ctl.onReady = () => { setBlack(false); if (!rock && stage === 'place') setLanded(true); sound.current?.ship(stage === 'place' ? null : 0); };
    const lastRumble = useRef(0);
    ctl.onTrip = (q, time, shake) => {
        cockpit.current?.update(q, shake);
        say(tripText(TRIPS[id], time, q.alt)[lang]);
        if (!rock && time > TRIP_S - 1) setHatch(true);
        if (Math.abs(time - lastRumble.current) > 0.15) { lastRumble.current = time; sound.current?.ship(TRIPS[id].air ? q.heat : q.alt < TRIPS[id].top ? 0.3 : 0); }
    };
    ctl.onTripEnd = () => go('place');
    ctl.onDeep = (q, k) => {
        const mn = lang === 'mn', n3 = (v: number) => Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0'), r2 = (v: number) => { const p = Math.pow(10, Math.floor(Math.log10(Math.max(1, v))) - 1); return Math.round(v / p) * p; };
        if (dRef.current) dRef.current.textContent = `${n3(r2(q.km))} ${mn ? 'км' : 'km'}`;
        if (pRef.current) pRef.current.textContent = q.bar >= 1e6 ? `${(q.bar / 1e6).toFixed(1)} ${mn ? 'сая бар' : 'M bar'}` : `${n3(r2(q.bar))} ${mn ? 'бар' : 'bar'}`;
        if (tRef.current) tRef.current.textContent = `${n3(q.c > 100 ? r2(q.c) : q.c)} °C`;
        let text = ''; for (const x of DEEP[id].texts) if (k >= x.at) text = x.text[lang];
        say(text);
        if (Math.abs(k - lastRumble.current) > 0.01) { lastRumble.current = k; sound.current?.ship(0.25 + k * 0.5); }
    };
    ctl.onDeepEnd = () => { setCaption(''); setOver('core'); };
    ctl.onStep = (v) => sound.current?.step(v);
    ctl.onFall = (q) => {
        const mn = lang === 'mn';
        if (dRef.current) dRef.current.textContent = `${(q.depth / 1000).toFixed(q.depth < 1e5 ? 1 : 0)} ${mn ? 'км' : 'km'}`;
        if (pRef.current) pRef.current.textContent = `${q.p.toFixed(1)} ${mn ? 'бар' : 'bar'}`;
        if (tRef.current) tRef.current.textContent = `${Math.round(q.temp - 273.15)} °C`.replace('-', '−');
        if (vRef.current) vRef.current.textContent = `${Math.round(q.v * 3.6)} ${mn ? 'км/ц' : 'km/h'}`;
        fallText.current = fallMoment(id, q)?.[lang] ?? null;
        fogLight.current = Math.exp(-q.p / 7);
        sound.current?.fall(q.p / 5);
    };
    ctl.onFallEnd = () => setOver(o => o ?? 'fall');
    ctl.onStepOut = () => {
        setBlack(true); // brief blackout: from the cabin to the ground
        setTimeout(() => { setLanded(true); setBlack(false); }, 650);
    };
    ctl.onLift = setFlying;
    ctl.onJump = (m) => { setFlying(0); setJumped(m); jumpUntil.current = performance.now() + 6000; };
    const jumpUntil = useRef(0);

    // Sound starts with the landing; browsers may need one tap first
    useEffect(() => {
        try { sound.current = new Soundscape(exp.sound); } catch { return; }
        const wake = () => sound.current?.resume();
        wake();
        window.addEventListener('pointerdown', wake); window.addEventListener('keydown', wake);
        return () => { window.removeEventListener('pointerdown', wake); window.removeEventListener('keydown', wake); sound.current?.close(); sound.current = null; };
    }, [exp]);
    useEffect(() => { sound.current?.setSuit(helmet); }, [helmet]);

    // One slow loop drives breathing, the messages and what your body goes through
    useEffect(() => {
        if (!landed || over) return;
        clock.current = 0;
        let last = performance.now(), breath = 0, inhale = false, beat = 0, raf = 0;
        const loop = (now: number) => {
            raf = requestAnimationFrame(loop);
            const dt = Math.min(0.5, (now - last) / 1000); last = now; // real seconds, also on slow devices
            const time = clock.current += dt;
            const list = bare && exp.bare ? exp.bare.moments : exp.suit;
            let text = list[0].text[lang];
            for (const m of list) if (time >= m.t) text = m.text[lang];
            if (!bare && !rock && time > 14) text = fallText.current ?? '';
            setCaption(text);
            if (now > jumpUntil.current) setJumped(null);

            if (!bare) { // breathing fogs the visor
                breath -= dt;
                if (breath <= 0) { inhale = !inhale; breath = inhale ? 1.5 : 2.1; sound.current?.breathe(inhale, breath); }
                if (fogRef.current) fogRef.current.style.opacity = String((inhale ? 0.05 : 0.32) * fogLight.current);
                return;
            }
            const k = Math.min(1, time / exp.bare!.out);
            beat -= dt;
            if (beat <= 0) { beat = 0.75 - 0.3 * Math.sin(k * Math.PI); sound.current?.heartbeat(0.5 + k * 0.5); }
            if (barRef.current) barRef.current.textContent = time.toFixed(1);
            if (tunnelRef.current) { // vision narrows from the edges, then goes dark
                const v = Math.max(0, (k - 0.35) / 0.65), open = 100 * (1 - Math.pow(v, 1.6));
                tunnelRef.current.style.background = `radial-gradient(ellipse at center, transparent ${Math.max(0, open * 0.75 - 6)}%, rgba(0,0,0,${Math.min(1, 0.35 + v)}) ${open + 4}%)`;
                tunnelRef.current.style.opacity = String(Math.min(1, v * 3));
            }
            if (tintRef.current) tintRef.current.style.opacity = String(Math.min(1, k * 1.6));
            if (k >= 1) { setCaption(''); setOver('bare'); }
        };
        raf = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(raf);
    }, [landed, bare, over, run, lang, exp, rock]);

    const again = () => {
        if (stage === 'deep') { go('place'); return; }
        setBlack(true);
        setTimeout(() => {
            setBare(false); setOver(null); fallText.current = null;
            if (rock) setBlack(false); else { setLanded(false); setRun(n => n + 1); }
        }, 450);
    };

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
            if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) { ctl.jump = true; ctl.leap?.(); } return; }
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

    ctl.leap = () => { if (stage === 'trip' && hatch) go('place'); };
    const drag = useRef<{ id: number; x: number; y: number } | null>(null);
    const g = site.gravity / 9.81;
    const jumpH = (JUMP_SPEED * JUMP_SPEED) / (2 * site.gravity);
    const sunSize = 1 / site.au;
    const num = (v: number) => v >= 10 ? v.toFixed(0) : v >= 0.1 ? v.toFixed(1) : v.toFixed(2);
    const stats: [string, string][] = [
        [t('sfTemp', lang), site.temp[lang]],
        [t('sfAir', lang), site.air[lang]],
        [t('sfWeight', lang), 50 * g < 0.95 ? `${Math.round(50000 * g)} ${lang === 'mn' ? 'грамм мэт' : 'grams'}` : `${50 * g < 10 ? (50 * g).toFixed(1) : Math.round(50 * g)} ${lang === 'mn' ? 'кг мэт' : 'kg'}`],
        [t('sfSun', lang), !site.sun.visible ? t('sfHidden', lang) : site.au === 1 ? t('sfSame', lang) : `× ${num(sunSize)}`],
    ];
    const core = DEEP[id] && deepAt(DEEP[id], 1);
    const coreText = !core ? '' : lang === 'mn'
        ? `Энд ойролцоогоор ${Math.round(core.c / 1000)} мянган °C халуун, даралт нь Дэлхийн агаарынхаас ${Math.round(core.bar / 1e6)} сая дахин их. Чамаас юу ч үлдэхгүй ч чи хаана ч “газардаагүй”. Хий аажмаар шингэн, шингэн нь аажмаар цөм болдог.`
        : `It is about ${Math.round(core.c / 1000)},000 °C here, with around ${Math.round(core.bar / 1e6)} million times Earth’s air pressure. Nothing of you would be left, and yet you never “landed”. Gas slowly became liquid, and liquid slowly became core.`;
    const pill = 'pointer-events-auto h-12 px-5 rounded-full flex items-center justify-center gap-2 text-[15px] font-medium transition-colors select-none touch-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]';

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
                    gl={{ antialias: true, toneMapping: rock ? AgXToneMapping : ACESFilmicToneMapping, toneMappingExposure: rock ? 1.25 : 0.95, outputColorSpace: SRGBColorSpace }}
                >
                    <PerformanceMonitor bounds={() => [45, 58]} flipflops={2}
                        onDecline={() => setSharp(s => Math.max(0.6, s - 0.2))}
                        onIncline={() => setSharp(s => Math.min(1.5, s + 0.25))}
                        onFallback={() => setSharp(s => Math.min(0.9, s))} />
                    {stage === 'trip' ? <Journey key={run} site={site} ctl={ctl} />
                        : stage === 'deep' ? <DeepDive key={run} site={site} ctl={ctl} />
                        : <SurfaceScene key={run} site={site} ctl={ctl} instant={instant} showCraft={landed} />}
                </Canvas>
            </div>

            {stage === 'trip' && <Cockpit ref={cockpit} trip={TRIPS[id]} lang={lang} ground={rock} />}

            {/* Your eyes and helmet */}
            {((landed && helmet) || (stage === 'deep' && !over)) && (
                <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden>
                    <div ref={fogRef} className="absolute inset-0 transition-opacity duration-[1400ms] ease-in-out" style={{ opacity: 0.05, background: 'radial-gradient(ellipse 46% 34% at 50% 104%, rgba(225,238,245,.75), rgba(225,238,245,.22) 55%, transparent 78%)' }} />
                    <div className="absolute" style={{ inset: '-9% -7%', borderRadius: '46% / 40%', boxShadow: '0 0 0 60vmax #07090c, inset 0 0 70px 26px rgba(4,6,9,.85), inset 0 0 0 3px rgba(190,205,220,.14)' }} />
                    <div className="absolute" style={{ left: '9%', top: '5%', width: '30%', height: '20%', borderRadius: '50%', transform: 'rotate(-16deg)', background: 'linear-gradient(170deg, rgba(255,255,255,.075), transparent 60%)' }} />
                </div>
            )}
            {bare && exp.bare && <>
                <div ref={tintRef} aria-hidden className="absolute inset-0 pointer-events-none" style={{
                    opacity: 0, background: exp.bare.effect === 'heat'
                        ? 'radial-gradient(ellipse at center, rgba(255,150,40,.35), rgba(255,240,210,.95))'
                        : exp.bare.effect === 'noair'
                            ? 'radial-gradient(ellipse at center, transparent 35%, rgba(215,238,250,.62) 100%)'
                            : 'radial-gradient(ellipse at center, transparent 30%, rgba(90,30,30,.5) 100%)',
                }} />
                <div ref={tunnelRef} aria-hidden className="absolute inset-0 pointer-events-none" style={{ opacity: 0 }} />
            </>}
            {over && (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-black p-6 animate-in fade-in duration-700">
                    <div className="max-w-md text-center">
                        <h2 className="font-title text-[34px] leading-tight font-light text-white text-balance">{over === 'bare' ? exp.bare!.title[lang] : t(over === 'core' ? 'jyCoreTitle' : 'sfFallTitle', lang)}</h2>
                        <p className="mt-4 text-base leading-relaxed text-white/85">
                            {over === 'bare' ? exp.bare!.end[lang] : over === 'core' ? coreText : lang === 'mn'
                                ? `Чи ${FALL_END} барын даралтад хүрлээ. Энэ нь усанд ${(FALL_END - 1) * 10} метр шумбасантай адил. Бархасбадьд унасан Галилео датчик ч ойролцоогоор ийм даралтад чимээгүй болсон. Доор нь газар байхгүй, хий улам шахагдаж шингэн болно.`
                                : `You reached ${FALL_END} bar, like diving ${(FALL_END - 1) * 10} metres under water. The Galileo probe went silent in Jupiter at about this pressure. There is still no ground below. The gas is simply squeezed until it becomes a liquid.`}
                        </p>
                        <p className="mt-3 text-xs text-white/55">{t(over === 'core' ? 'jyModel' : 'sfSim', lang)}</p>
                        <div className="mt-6 flex flex-wrap justify-center gap-2">
                            <button onClick={again} className={`${pill} bg-[var(--accent)] text-[#0c0d10] hover:brightness-110`}><RotateCcw className="w-4 h-4" /> {t(over === 'bare' ? 'sfAgain' : 'sfFallAgain', lang)}</button>
                            {over === 'fall' && DEEP[id] && <button onClick={() => go('deep')} className={`${pill} bg-[var(--accent)] text-[#0c0d10] hover:brightness-110`}><ArrowBigDown className="w-5 h-5" /> {t('jyDeeper', lang)}</button>}
                            {over !== 'bare' && <button onClick={() => go('trip')} className={`${pill} bg-white/10 text-white border border-white/25 hover:bg-white/20`}><Rocket className="w-4 h-4" /> {t('jyAgain', lang)}</button>}
                            <button onClick={leave} className={`${pill} bg-black/60 text-white border border-white/25 hover:bg-white/15`}><Rocket className="w-4 h-4" /> {t('sfTakeOff', lang)}</button>
                        </div>
                    </div>
                </div>
            )}

            <div className={`absolute inset-0 z-20 bg-black pointer-events-none transition-opacity duration-500 ${black ? 'opacity-100' : 'opacity-0'}`} />

            <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-4 md:p-6">
                <div className="flex justify-between items-start gap-3">
                    <div className="min-w-0 max-w-[21rem] rounded-2xl bg-black/75 border border-white/10 p-4 pointer-events-auto">
                        <button className="w-full flex items-start justify-between gap-3 text-left" onClick={() => setOpen(o => !o)} aria-expanded={open}>
                            <span>
                                <span className="block font-title text-lg md:text-[26px] leading-tight font-light text-white">{(NAMES[id] ?? MOON_NAMES[id])[lang]}</span>
                                <span className="block text-sm text-white/75 mt-0.5">{stage === 'trip' ? TRIPS[id].time[lang] : stage === 'deep' ? t('jyModel', lang) : site.place[lang]}</span>
                            </span>
                            {stage !== 'place' ? null : open ? <ChevronUp className="w-5 h-5 text-white/60 mt-1" /> : <ChevronDown className="w-5 h-5 text-white/60 mt-1" />}
                        </button>
                        {open && stage === 'place' && (
                            <>
                                <dl className="mt-3 pt-3 border-t border-white/10 space-y-1.5 text-[14px]">
                                    {stats.map(([k, v]) => (
                                        <div key={k} className="flex justify-between gap-4">
                                            <dt className="text-white/60 shrink-0">{k}</dt>
                                            <dd className="text-white text-right">{v}</dd>
                                        </div>
                                    ))}
                                </dl>
                                <p className="mt-3 text-[14px] leading-relaxed text-white/85">{site.fact[lang]}</p>
                                <p className="mt-2 text-[12px] text-white/50">{t(rock ? 'sfModelRock' : 'sfModelCloud', lang)}</p>
                            </>
                        )}
                    </div>
                    <div className="shrink-0">
                        <div className="flex gap-2">
                            <button
                                onClick={() => { const v = !muted; setMuted(v); sound.current?.setMuted(v); }}
                                aria-label={t(muted ? 'sfSoundOn' : 'sfSoundOff', lang)} title={t(muted ? 'sfSoundOn' : 'sfSoundOff', lang)}
                                className={`${pill} !px-3.5 bg-black/75 text-white border border-white/20 hover:bg-black`}
                            >
                                {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                            </button>
                            <button onClick={leave} className={`${pill} shrink-0 bg-black/60 text-white border border-white/25 hover:bg-white/15`}>
                                <Rocket className="w-4 h-4" /> {t('sfTakeOff', lang)}
                            </button>
                        </div>
                        {!rock && (landed || stage === 'deep') && !over && (
                            <dl className="absolute right-4 top-32 md:right-6 md:top-[5.25rem] rounded-2xl bg-black/75 border border-white/10 px-4 py-3 text-[14px] space-y-1 w-52 tabular-nums">
                                {([['sfDepth', dRef], ['sfSpeed', vRef], ['sfPressure', pRef], ['sfTemp', tRef]] as const).filter(([k]) => stage !== 'deep' || k !== 'sfSpeed').map(([k, r]) => (
                                    <div key={k} className="flex justify-between gap-3"><dt className="text-white/60">{t(k, lang)}</dt><dd ref={r} className="text-white " /></div>
                                ))}
                                <p className="pt-1 text-[12px] text-white/50">{stage === 'deep' ? t('jyApprox', lang) : `${t('sfFaster', lang)} × ${rate}`}</p>
                            </dl>
                        )}
                    </div>
                </div>

                <div className="flex flex-col items-center gap-3">
                    {stage === 'trip' ? (
                        <div className="flex flex-col items-center gap-3 mb-28 md:mb-24">
                            <p role="status" className={`max-w-xl px-5 py-2.5 rounded-3xl bg-black/80 text-white text-[15px] md:text-base leading-snug text-center ${caption ? '' : 'invisible'}`}>{caption || '\u00a0'}</p>
                            {hatch
                                ? <button onClick={() => go('place')} className={`${pill} h-14 px-8 text-base bg-[var(--accent)] text-[#0c0d10] hover:brightness-110`}><ArrowBigDown className="w-6 h-6" /> {t('jyJump', lang)}</button>
                                : <button onClick={() => go('place')} className={`${pill} bg-black/75 text-white border border-white/20 hover:bg-black`}><FastForward className="w-4 h-4" /> {t('jySkip', lang)}</button>}
                        </div>
                    ) : stage === 'deep' ? (
                        <p role="status" className={`max-w-xl mb-6 px-5 py-2.5 rounded-3xl bg-black/75 text-white text-[15px] leading-snug text-center ${caption ? '' : 'invisible'}`}>{caption || '\u00a0'}</p>
                    ) : !landed ? (
                        <p className="px-5 py-2.5 rounded-full bg-black/65 text-white text-sm  tabular-nums">
                            {t('sfDescending', lang)} <span ref={altRef} className="font-bold" />
                        </p>
                    ) : (
                        <>
                            {bare && !over && <p className="px-3 py-1 rounded-full bg-red-600 text-white text-xs font-bold tabular-nums">{t('sfNoSuit', lang)} · <span ref={barRef}>0.0</span> {lang === 'mn' ? 'с' : 's'}</p>}
                            <p role="status" className={`max-w-xl px-5 py-2.5 rounded-3xl bg-black/75 text-white text-[15px] leading-snug text-center ${caption || flying || jumped !== null ? '' : 'invisible'}`}>
                                {flying ? (lang === 'mn' ? `Чи ${num(jumpOf(site).h)} метр хүртэл хөөрнө. ${spell(jumpOf(site).sec).mn} үргэлжлэх тул × ${flying} хурдасгаж үзүүлж байна.` : `You rise to ${num(jumpOf(site).h)} metres. It takes ${spell(jumpOf(site).sec).en}, so it is shown × ${flying} faster.`)
                                    : jumped !== null
                                    ? `${t('sfJumped', lang)} ${jumped < 10 ? jumped.toFixed(2) : Math.round(jumped)} ${lang === 'mn' ? 'м' : 'm'} · ${NAMES.earth[lang]}: ${((JUMP_SPEED ** 2) / (2 * 9.81)).toFixed(2)} ${lang === 'mn' ? 'м' : 'm'}`
                                    : caption || '\u00a0'}
                            </p>
                            <div className="flex flex-wrap justify-center gap-2">
                                {rock && <>
                                    <button
                                        className={`${pill} bg-black/65 text-white border border-white/20 hover:bg-white/15`}
                                        onPointerDown={() => { ctl.forward = 1; }} onPointerUp={() => { ctl.forward = 0; }}
                                        onPointerLeave={() => { ctl.forward = 0; }} onPointerCancel={() => { ctl.forward = 0; }}
                                        onContextMenu={e => e.preventDefault()}
                                    >
                                        <MoveUp className="w-4 h-4" /> {t('sfWalk', lang)}
                                    </button>
                                    <button
                                        className={`${pill} bg-[var(--accent)] text-[#0c0d10] hover:brightness-110`}
                                        onClick={e => { ctl.jump = true; e.currentTarget.blur(); }}
                                    >
                                        <ArrowBigUp className="w-5 h-5" /> {t('sfJump', lang)}
                                    </button>
                                </>}
                                {exp.bare && (
                                    <button
                                        className={`${pill} bg-black/75 text-white border border-white/20 hover:bg-black`}
                                        onClick={e => { setBare(b => !b); e.currentTarget.blur(); }}
                                    >
                                        {bare ? <ShieldCheck className="w-4 h-4" /> : <ShieldOff className="w-4 h-4" />} {t(bare ? 'sfSuitOn' : 'sfBare', lang)}
                                    </button>
                                )}
                            </div>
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
