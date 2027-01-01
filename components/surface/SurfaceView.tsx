"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { frameBounds } from '@/lib/quality';
import { ACESFilmicToneMapping, AgXToneMapping, PCFSoftShadowMap, SRGBColorSpace } from 'three';
import { ArrowBigDown, ArrowBigUp, ChevronDown, ChevronUp, Cloud, CloudFog, CloudHail, CloudLightning, CloudRain, Droplets, FastForward, Flame, Gem, Moon, MoveUp, Rocket, RotateCcw, ShieldCheck, ShieldOff, Snowflake, Sun, ThermometerSnowflake, Volume2, VolumeX, Wind, X } from 'lucide-react';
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
import { body, SurfaceScene } from './SurfaceScene';
import type { NightState } from './NightSky';
import { Act, actLabel, nightText, WONDERS } from '@/lib/wonders';
import { clarity, figureAt, localSky, sunAlt } from '@/lib/localSky';
import { FIGURES } from '@/lib/mongolSky';
import { azEl } from '@/lib/surface';
import { PANEL_H, PANEL_W, sheet, Story } from '@/components/sky/Story';
import { behindCurtain } from '@/lib/boot';
import { Brand, focusRing } from '@/components/ui/SiteNav';
import { firstWeather, Weather, WEATHER } from '@/lib/weather';
import type { LandingStart } from '@/lib/store';

const DAY_MS = 86_400_000, UB = 8 * 3_600_000, HOURS = 14;
/** 18:00 in Mongolia this evening, and the hour to open on: now if it is dark, otherwise nine o'clock */
function tonight() {
    const local = Date.now() + UB, midnight = Math.floor(local / DAY_MS) * DAY_MS, h = (local - midnight) / 3_600_000;
    const evening = (h < 8 ? midnight - DAY_MS : midnight) + 18 * 3_600_000 - UB, now = h < 8 ? h + 6 : h - 18;
    return { evening, hour: now < 0 || sunAlt(now, evening) > -10 ? 3 : now };
}

const KEYS: Record<string, [('forward' | 'strafe'), number]> = {
    KeyW: ['forward', 1], ArrowUp: ['forward', 1], KeyS: ['forward', -1], ArrowDown: ['forward', -1],
    KeyA: ['strafe', -1], ArrowLeft: ['strafe', -1], KeyD: ['strafe', 1], ArrowRight: ['strafe', 1],
};

const ICON: Record<Weather['icon'], typeof Sun> = { sun: Sun, rain: CloudRain, snow: Snowflake, fog: CloudFog, bolt: CloudLightning, wind: Wind, hot: Flame, cold: ThermometerSnowflake, hail: CloudHail, gem: Gem, drop: Droplets, cloud: Cloud, fall: ArrowBigDown };

/** Full-screen first-person view from the ground (or cloud tops) of a world */
export default function SurfaceView({ id, withTrip, start }: { id: string; withTrip: boolean; /** a link can open at night, on a legend, or deep below the clouds */ start?: LandingStart }) {
    const site = SURFACES[id] ?? MOON_SITES[id];
    const lang = useAppStore(s => s.lang);
    const takeOff = useAppStore(s => s.actions.takeOff), selectObject = useAppStore(s => s.actions.selectObject);
    const rock = site.kind === 'rock';
    const ctl = useRef<TripControls>({ forward: 0, strafe: 0, run: false, jump: false, dx: 0, dy: 0, drop: { current: 0 }, sunShow: { current: 0 } }).current;
    const [sharp, setSharp] = useState(1.4); // pixel density, adapted to the device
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
    const [stage, setStage] = useState<'trip' | 'place' | 'deep'>(start?.deep ? 'deep' : withTrip ? 'trip' : 'place');
    const [deepFrom, setDeepFrom] = useState(start?.deep ? 0.45 : 0);
    // night, the hour of the night, and the legend being read
    const [eve] = useState(tonight), clear = clarity(id) > 0;
    const [night, setNight] = useState(!!start?.night), [hour, setHour] = useState(id === 'earth' ? eve.hour : 7), [figure, setFigure] = useState<string | null>(null), [only, setOnly] = useState(false);
    // the weather, and whether its card is open
    const kinds = WEATHER[id] ?? [], [wx, setWx] = useState<string | null>(() => firstWeather(id)), [info, setInfo] = useState(id === 'venus');
    const sky0 = kinds.find(w => w.id === wx) ?? null, fx = (rock ? sky0?.fx ?? null : wx === 'fall' ? null : sky0?.fx ?? null);
    const labels = useRef<HTMLDivElement | null>(null), nightAt = useRef(0);
    const [hatch, setHatch] = useState(false);
    const cockpit = useRef<CockpitHandle>(null);
    const said = useRef('');
    const say = (s: string) => { if (said.current !== s) { said.current = s; setCaption(s); } };
    const go = (next: 'trip' | 'place' | 'deep', from = 0) => {
        setBlack(true); setOnly(false); setFigure(null); setDeepFrom(from);
        setTimeout(() => { said.current = ''; setCaption(''); setHatch(false); setOver(null); setBare(false); setLanded(false); fallText.current = null; if (next !== 'place') setNight(false); setStage(next); setRun(n => n + 1); }, 520);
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

    /* ---- Day and night ---- */
    const hereAim = { az: site.view.az, alt: site.view.pitch };
    const lookUp = (h: number) => {
        if (!clear) { ctl.aim = { az: site.view.az, alt: id === 'saturn' ? 22 : 10 }; return; }
        if (id !== 'earth') { ctl.aim = { az: site.view.az, alt: 24, fov: 70 }; return; }
        const m = localSky(id, h, eve.evening), best = ['maral', 'burkhan', 'michid', 'gadas'].map(f => figureAt(f, m)).filter(p => p.alt > 14)[0];
        ctl.aim = best ? { az: best.az, alt: Math.min(36, Math.max(13, best.alt * 0.62)), fov: 70 } : { az: site.view.az, alt: 24, fov: 70 };
    };
    const turnTo = (v: boolean, aim?: { az: number; alt: number; fov?: number }) => {
        if (stage === 'deep') { setInfo(false); setWx('fall'); setNight(v); go('place'); if (v) setTimeout(() => lookUp(hour), 700); return; }
        setFigure(null); setOnly(false); setBare(false);
        const then = () => { if (aim) ctl.aim = aim; else if (v) lookUp(hour); else ctl.aim = hereAim; };
        if (v) { setInfo(false); if (WEATHER[id]?.some(w => w.fx)) setWx(firstWeather(id)); }
        if (v === night) { then(); return; }
        nightAt.current = clock.current;
        if (rock) { setNight(v); then(); return; }
        setBlack(true);                                        // above the clouds: start again, hovering or falling
        setTimeout(() => { setNight(v); setLanded(false); setOver(null); fallText.current = null; setRun(n => n + 1); then(); }, 480);
    };
    /** choose the weather */
    const choose = (w: Weather) => {
        setFigure(null); setOnly(false); setBare(false);
        if (typeof w.go === 'object') { if (stage !== 'deep') go('deep', w.go.deep); return; }
        if (stage === 'deep') { setWx(w.id); setInfo(w.id !== 'fall'); setNight(false); go('place'); if (w.aim) setTimeout(() => { ctl.aim = w.aim!; }, 700); return; }
        setInfo(w.id !== 'fall'); const was = wx; setWx(w.id); nightAt.current = clock.current;
        if (w.go) { const v = w.go === 'night'; if (v !== night) setNight(v); ctl.aim = v ? { az: site.view.az, alt: 12 } : hereAim; return; }
        const look = () => { if (w.aim) ctl.aim = w.aim; else if (rock && !ctl.forward) ctl.aim = { az: site.view.az, alt: 5 }; };
        // between falling and hovering the scene starts again
        if (!rock && (night || was === 'fall' || w.id === 'fall')) { setBlack(true); setTimeout(() => { setNight(false); setLanded(false); setOver(null); fallText.current = null; setRun(n => n + 1); look(); }, 480); return; }
        setNight(false); look();
    };
    const pick = (f: string) => {
        const F = FIGURES.find(x => x.id === f)!, earth = id === 'earth', at = (h: number) => figureAt(f, localSky(id, h, eve.evening)).alt, dark = (h: number) => !earth || sunAlt(h, eve.evening) < -10;
        let h = hour;
        if (at(h) < 16 || !dark(h)) { let best = -90; for (let x = earth ? 0 : 1; x <= (earth ? HOURS : 13); x += 0.25) if (dark(x) && at(x) > best) { best = at(x); h = x; } setHour(h); }
        const p = figureAt(f, localSky(id, h, eve.evening)), W = window.innerWidth, H = window.innerHeight, phone = W < 768;
        const free = phone ? Math.min(W / H, 1 - PANEL_H - 0.14) : Math.min((W - PANEL_W) / H, 0.74), fov = Math.min(78, F.fov / free), half = Math.tan(fov * Math.PI / 360) * W / H;
        if (p.alt > 2) ctl.aim = phone ? { az: p.az, alt: p.alt - PANEL_H / 2 * fov * 0.9, fov } : { az: p.az + Math.atan(PANEL_W / W * half) * 180 / Math.PI / Math.max(0.35, Math.cos(p.alt * Math.PI / 180)), alt: p.alt, fov };
        setOnly(false); setFigure(f);
    };
    const pickRef = useRef(pick); pickRef.current = pick;
    const onPick = useCallback((f: string) => pickRef.current(f), []);
    const sky: NightState = { hour, evening: eve.evening, selected: figure, onPick, host: labels, lang };
    const act = (a: Act) => {
        const wide = window.innerWidth >= 768; if (!wide) setOnly(false);
        // with the panel open, put the sight in the middle of what is left of the window
        const beside = (q: { az: number; alt: number; fov?: number }) => !wide ? q : { ...q, az: q.az + Math.atan(PANEL_W / window.innerWidth * Math.tan((q.fov ?? 62) * Math.PI / 360) * window.innerWidth / window.innerHeight) * 180 / Math.PI };
        if (a.kind !== 'deep' && a.kind !== 'night' && stage === 'deep') { go('place'); setWx(kinds.find(w => w.fx)?.id ?? 'fall'); if (a.kind === 'look') setTimeout(() => { ctl.aim = beside(a); }, 700); return; }
        if (a.kind === 'deep') go('deep', a.from);
        else if (a.kind === 'night') turnTo(true, id === 'mars' ? { az: site.sun.az, alt: 7 } : id === 'jupiter' ? { az: site.view.az, alt: -6 } : undefined);
        else if (a.kind === 'day') { turnTo(false, beside(a)); setOnly(wide); }
        else if (a.kind === 'look') { if (stage === 'place') ctl.aim = beside(a); }
        else if (a.kind === 'sun') { const q = beside({ az: site.sun.az + 4, alt: 21 }); if (night) { turnTo(false, q); setOnly(wide); } else ctl.aim = q; ctl.sunShow.current++; }
        else { const [x, , z] = azEl(site.view.az - 9, 0), dx = x * 3.4 - body.x, dz = z * 3.4 - body.z; ctl.aim = beside({ az: Math.atan2(dx, -dz) * 180 / Math.PI, alt: -Math.atan2(0.75, Math.hypot(dx, dz)) * 180 / Math.PI, fov: 42 }); ctl.drop.current++; }
    };
    // opened by a link: wait until the visitor stands there, then show what was asked for
    const opened = useRef(false);
    useEffect(() => { if (!landed || opened.current) return; opened.current = true; if (start?.figure) pickRef.current(start.figure); else if (start?.night) lookUp(hour); }, [landed]);   // eslint-disable-line react-hooks/exhaustive-deps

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
    useEffect(() => { if (landed && stage === 'place') sound.current?.weather(night ? null : fx?.sound ?? null); }, [landed, stage, night, fx]);
    const onFlash = useCallback(() => sound.current?.thunder(), []);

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
            if (infoRef.current) text = '';
            else if (night) text = time - nightAt.current < 15 ? nightText(id)[lang] : '';
            else if (!bare && !rock && time > 14) text = fallText.current ?? '';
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
    }, [landed, bare, over, run, lang, exp, rock, night, id]);

    const infoRef = useRef(info); infoRef.current = info;
    const again = () => {
        if (stage === 'deep') { go('place'); return; }
        setBlack(true);
        setTimeout(() => {
            setBare(false); setOver(null); fallText.current = null;
            if (rock) setBlack(false); else { setLanded(false); setRun(n => n + 1); }
        }, 450);
    };

    /** the name of the site leads back to the solar system */
    const home = () => behindCurtain(() => selectObject(null));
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
            if (e.code === 'Escape') { if (panel.current) { panel.current = false; setFigure(null); setOnly(false); } else leave(); return; }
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

    const panel = useRef(false); panel.current = !!figure || only;
    ctl.leap = () => { if (stage === 'trip' && hatch) go('place'); };
    const drag = useRef<{ id: number; x: number; y: number } | null>(null);
    const g = site.gravity / 9.81;
    const jumpH = (JUMP_SPEED * JUMP_SPEED) / (2 * site.gravity);
    const sunSize = 1 / site.au;
    const clockH = Math.round((18 + hour) * 60) % 1440, hm = `${String(Math.floor(clockH / 60)).padStart(2, '0')}:${String(clockH % 60).padStart(2, '0')}`;
    const num = (v: number) => v >= 10 ? v.toFixed(0) : v >= 0.1 ? v.toFixed(1) : v.toFixed(2);
    const stats: [string, string][] = [
        [t('sfTemp', lang), site.temp[lang]],
        [t('sfAir', lang), site.air[lang]],
        [t('sfWeight', lang), 50 * g < 0.95 ? `${Math.round(50000 * g)} ${lang === 'mn' ? 'грамм мэт' : 'grams'}` : `${50 * g < 10 ? (50 * g).toFixed(1) : Math.round(50 * g)} ${lang === 'mn' ? 'кг мэт' : 'kg'}`],
        [t('sfSun', lang), !site.sun.visible ? t('sfHidden', lang) : site.au === 1 ? t('sfSame', lang) : `× ${num(sunSize)}`],
    ];
    const card = info && sky0 && landed && stage === 'place' && !over && !bare && !figure && !only;
    const core = DEEP[id] && deepAt(DEEP[id], 1);
    const coreText = !core ? '' : lang === 'mn'
        ? `Энд ойролцоогоор ${Math.round(core.c / 1000)} мянган °C халуун, даралт нь Дэлхийн агаарынхаас ${Math.round(core.bar / 1e6)} сая дахин их. Чамаас юу ч үлдэхгүй ч чи хаана ч “газардаагүй”. Хий аажмаар шингэн, шингэн нь аажмаар цөм болдог.`
        : `It is about ${Math.round(core.c / 1000)},000 °C here, with around ${Math.round(core.bar / 1e6)} million times Earth’s air pressure. Nothing of you would be left, and yet you never “landed”. Gas slowly became liquid, and liquid slowly became core.`;
    const pill = 'pointer-events-auto h-12 px-5 rounded-full flex items-center justify-center gap-2 text-[15px] font-medium transition-colors select-none touch-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]';

    // the same controls on the ground, above the clouds and during the dive into the planet
    const chips = kinds.length > 0 && (
                                <div role="group" aria-label={t('weather', lang)} className="pointer-events-auto max-w-full flex gap-1.5 overflow-x-auto no-bar p-1 rounded-full bg-black/65 border border-white/20">
                                    {kinds.map(w => { const I = ICON[w.icon], on = stage === 'deep' ? typeof w.go === 'object' : w.go === 'night' ? night : w.go === 'day' ? !night : !night && wx === w.id; return (
                                        <button key={w.id} aria-pressed={on} onClick={e => { choose(w); e.currentTarget.blur(); }} className={`h-10 shrink-0 px-4 rounded-full flex items-center gap-2 text-[15px] transition-colors duration-300 ${focusRing} ${on ? 'bg-white text-black' : 'text-white/85 hover:text-white hover:bg-white/10'}`}><I className="w-4 h-4" />{w.name[lang]}</button>); })}
                                </div>
                            );
    const main = <>
                                <div role="group" aria-label={t('dayNight', lang)} className="pointer-events-auto h-12 p-1 rounded-full bg-black/65 border border-white/20 flex">
                                    {([false, true] as const).map(v => <button key={String(v)} aria-pressed={(night && stage !== 'deep') === v} onClick={e => { turnTo(v); e.currentTarget.blur(); }} className={`h-full px-4 rounded-full flex items-center gap-2 text-[15px] font-medium transition-colors duration-500 ${focusRing} ${(night && stage !== 'deep') === v ? (v ? 'bg-[#26345c] text-white' : 'bg-[#ffe9bf] text-[#20180a]') : 'text-white/75 hover:text-white'}`}>{v ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}{t(v ? 'night' : 'day', lang)}</button>)}
                                </div>
                                <button onClick={e => { setFigure(null); setOnly(o => !o); e.currentTarget.blur(); }} aria-expanded={only} className={`${pill} bg-[var(--accent)] text-[#0c0d10] hover:brightness-110`}>{t('onlyHere', lang)}</button>
    </>;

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
                onWheel={e => { if (stage === 'place' && landed) ctl.zoom = (ctl.zoom || 1) * Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.0018); }}
            >
                <Canvas
                    shadows={{ type: PCFSoftShadowMap }}
                    dpr={[Math.min(1, sharp), sharp]}
                    camera={{ fov: 62, near: 0.08, far: 26000, position: [0, 900, 0] }}
                    gl={{ antialias: true, toneMapping: rock ? AgXToneMapping : ACESFilmicToneMapping, toneMappingExposure: rock ? 1.25 : 0.95, outputColorSpace: SRGBColorSpace }}
                >
                    <PerformanceMonitor bounds={frameBounds} onDecline={() => setSharp(s => Math.max(0.8, s - 0.2))} />
                    {stage === 'trip' ? <Journey key={run} site={site} ctl={ctl} />
                        : stage === 'deep' ? <DeepDive key={run} site={site} ctl={ctl} from={deepFrom} />
                        : <SurfaceScene key={run} site={site} ctl={ctl} instant={instant} showCraft={landed} night={night} sky={sky} fx={night ? null : fx} onFlash={onFlash} />}
                </Canvas>
            </div>
            <div ref={labels} className={`absolute inset-0 overflow-hidden pointer-events-none transition-opacity duration-700 ${night && landed ? '' : 'opacity-0'}`} />

            {stage === 'trip' && <Cockpit ref={cockpit} trip={TRIPS[id]} lang={lang} ground={rock} />}

            {/* Your eyes and helmet */}
            {((landed && helmet && !night) || (stage === 'deep' && !over)) && (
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
                                ? `Чи ${FALL_END} барын даралттай гүнд хүрлээ. Энэ нь усанд ${(FALL_END - 1) * 10} метр шумбасантай адил. Бархасбадьд унасан Галилео датчик ч ойролцоогоор ийм даралтад чимээгүй болсон. Доор нь газар байхгүй, хий улам шахагдаж шингэн болно.`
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

            <div className={`absolute inset-0 pointer-events-none flex flex-col justify-between p-4 md:px-12 md:pt-7 md:pb-6 transition-[padding] duration-500 ${figure || only ? 'md:pr-[464px]' : ''}`}>
                <button onClick={home} aria-label={`Odon Oron Eyes, ${t('solarSystem', lang)}`} title={t('solarSystem', lang)} className={`pointer-events-auto self-start flex items-center gap-2 md:gap-3 mb-3 md:mb-4 rounded ${focusRing}`} style={{ filter: 'drop-shadow(0 1px 8px rgba(0,0,0,.65))' }}><Brand /></button>
                <div className={`flex justify-between items-start gap-3 ${card ? 'md:mb-auto' : 'mb-auto'}`}>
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
                    <div className="shrink-0 md:absolute md:right-12 md:top-6">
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
                        {!rock && (stage === 'deep' || (landed && wx === 'fall')) && !over && !night && (
                            <dl className="absolute right-4 top-[12.5rem] md:right-0 md:top-[3.75rem] rounded-2xl bg-black/75 border border-white/10 px-4 py-3 text-[14px] space-y-1 w-52 tabular-nums">
                                {([['sfDepth', dRef], ['sfSpeed', vRef], ['sfPressure', pRef], ['sfTemp', tRef]] as const).filter(([k]) => stage !== 'deep' || k !== 'sfSpeed').map(([k, r]) => (
                                    <div key={k} className="flex justify-between gap-3"><dt className="text-white/60">{t(k, lang)}</dt><dd ref={r} className="text-white " /></div>
                                ))}
                                <p className="pt-1 text-[12px] text-white/50">{stage === 'deep' ? t('jyApprox', lang) : `${t('sfFaster', lang)} × ${rate}`}</p>
                            </dl>
                        )}
                    </div>
                </div>

                {card && sky0 && (
                    <section key={sky0.id} className={`ui-in pointer-events-auto md:absolute md:right-12 md:top-[5.25rem] md:w-[21rem] max-md:mt-3 max-md:mb-auto rounded-2xl bg-black/80 border border-white/10 p-4 md:p-5`} aria-live="polite">
                        <div className="flex items-start justify-between gap-3">
                            <h2 className="font-title font-light text-[20px] md:text-[24px] leading-tight text-[var(--accent)]">{sky0.name[lang]}</h2>
                            <button onClick={() => setInfo(false)} aria-label={t('close', lang)} className={`-mr-2 -mt-2 w-10 h-10 shrink-0 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 ${focusRing}`}><X className="w-4 h-4" /></button>
                        </div>
                        {sky0.rows.length > 0 && <dl className="mt-2 md:mt-3 space-y-1 text-[14px]">{sky0.rows.map(([k, v]) => <div key={k.en} className="flex justify-between gap-4"><dt className="text-white/60">{k[lang]}</dt><dd className="text-white text-right tabular-nums">{v[lang]}</dd></div>)}</dl>}
                        <p className="mt-3 text-[14px] md:text-[15px] leading-relaxed text-white/90">{sky0.text[lang]}</p>
                        {sky0.source && <a href={sky0.url} target="_blank" rel="noreferrer" className={`mt-3 inline-block text-[13px] text-white/60 hover:text-white underline underline-offset-4 decoration-white/25 ${focusRing}`}>{sky0.source}</a>}
                    </section>
                )}

                <div className={`flex flex-col items-center gap-3 ${figure || only ? 'max-md:hidden' : ''}`}>
                    {stage === 'trip' ? (
                        <div className="flex flex-col items-center gap-3 mb-28 md:mb-24">
                            <p role="status" className={`max-w-xl px-5 py-2.5 rounded-3xl bg-black/80 text-white text-[15px] md:text-base leading-snug text-center ${caption ? '' : 'invisible'}`}>{caption || '\u00a0'}</p>
                            {hatch
                                ? <button onClick={() => go('place')} className={`${pill} h-14 px-8 text-base bg-[var(--accent)] text-[#0c0d10] hover:brightness-110`}><ArrowBigDown className="w-6 h-6" /> {t('jyJump', lang)}</button>
                                : <button onClick={() => go('place')} className={`${pill} bg-black/75 text-white border border-white/20 hover:bg-black`}><FastForward className="w-4 h-4" /> {t('jySkip', lang)}</button>}
                        </div>
                    ) : stage === 'deep' ? (
                        <>
                            <p role="status" className={`max-w-xl px-5 py-2.5 rounded-3xl bg-black/75 text-white text-[15px] leading-snug text-center ${caption ? '' : 'invisible'}`}>{caption || '\u00a0'}</p>
                            {chips}
                            <div className="flex flex-wrap justify-center gap-2">{main}</div>
                        </>
                    ) : !landed ? (
                        <p className="px-5 py-2.5 rounded-full bg-black/65 text-white text-sm  tabular-nums">
                            {t('sfDescending', lang)} <span ref={altRef} className="font-bold" />
                        </p>
                    ) : (
                        <>
                            {bare && !over && <p className="px-3 py-1 rounded-full bg-red-600 text-white text-xs font-bold tabular-nums">{t('sfNoSuit', lang)}, <span ref={barRef}>0.0</span> {lang === 'mn' ? 'с' : 's'}</p>}
                            <p role="status" className={`max-w-xl px-5 py-2.5 rounded-3xl bg-black/75 text-white text-[15px] leading-snug text-center ${caption || flying || jumped !== null ? '' : 'invisible'}`}>
                                {flying ? (lang === 'mn' ? `Чи ${num(jumpOf(site).h)} метр хүртэл хөөрнө. ${spell(jumpOf(site).sec).mn} үргэлжлэх тул × ${flying} хурдасгаж үзүүлж байна.` : `You rise to ${num(jumpOf(site).h)} metres. It takes ${spell(jumpOf(site).sec).en}, so it is shown × ${flying} faster.`)
                                    : jumped !== null
                                    ? `${t('sfJumped', lang)} ${jumped < 10 ? jumped.toFixed(2) : Math.round(jumped)} ${lang === 'mn' ? 'м. Дэлхий дээр бол' : 'm. On Earth it would be'} ${((JUMP_SPEED ** 2) / (2 * 9.81)).toFixed(2)} ${lang === 'mn' ? 'м' : 'm'}`
                                    : caption || '\u00a0'}
                            </p>
                            {night && id === 'earth' && !figure && (
                                <div className="pointer-events-auto flex flex-col md:flex-row md:items-center gap-x-8 gap-y-1 max-w-full rounded-[1.75rem] bg-black/75 border border-white/10 px-6 py-2">
                                    <nav className="flex gap-5 overflow-x-auto no-bar" aria-label={t('mnSky', lang)}>{FIGURES.map(f => <button key={f.id} onClick={() => pick(f.id)} className={`h-10 shrink-0 text-[15px] text-[#ffe3b8] hover:text-white transition-colors ${focusRing}`}>{f.name[lang]}</button>)}</nav>
                                    <label className="flex items-center gap-3 h-9 text-[14px] text-white/75 tabular-nums">
                                        {id === 'earth' ? hm : t('dusk', lang)}
                                        <input type="range" min={id === 'earth' ? 0 : 1} max={id === 'earth' ? HOURS : 13} step={1 / 12} value={hour} onChange={e => setHour(Number(e.target.value))} aria-label={t('nightHour', lang)} className="flex-1 md:w-44 accent-[#f3c98a]" />
                                        {id !== 'earth' && t('dawn', lang)}
                                    </label>
                                </div>
                            )}
                            {chips}
                            <div className="flex flex-wrap justify-center gap-2">
                                {main}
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
                                        className={`${pill} bg-black/65 text-white border border-white/20 hover:bg-white/15`}
                                        onClick={e => { ctl.jump = true; e.currentTarget.blur(); }}
                                    >
                                        <ArrowBigUp className="w-5 h-5" /> {t('sfJump', lang)}
                                    </button>
                                </>}
                                {exp.bare && !night && (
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

            {stage === 'place' && landed && figure && <Story f={FIGURES.find(x => x.id === figure)!} lang={lang} where={night && id !== 'earth' ? t('sameStars', lang) : `${hm}`} onClose={() => { setFigure(null); lookUp(hour); }} />}
            {((stage === 'place' && landed) || stage === 'deep') && only && !over && (
                <aside className={sheet} aria-label={t('onlyHere', lang)}>
                    <div className="flex items-start justify-between gap-6">
                        <h2 className="font-title font-light tracking-[-0.02em] text-[clamp(1.8rem,3vw,2.6rem)] leading-tight text-white">{t('onlyHere', lang)}</h2>
                        <button onClick={() => setOnly(false)} aria-label={t('close', lang)} className={`-mr-2 w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 ${focusRing}`}><X className="w-5 h-5" /></button>
                    </div>
                    <ul className="mt-4">
                        {(WONDERS[id] ?? []).map(w => (
                            <li key={w.title.en} className="py-6 border-b border-white/10 last:border-0">
                                <h3 className="text-[20px] leading-snug text-[var(--accent)]">{w.title[lang]}</h3>
                                <p className="mt-2 text-[16px] leading-[1.65] text-white/90">{w.text[lang]}</p>
                                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
                                    {w.act && <button onClick={() => act(w.act!)} className={`h-11 px-5 rounded-full border border-[var(--accent)] text-[15px] text-white hover:bg-[var(--accent)] hover:text-[#0c0d10] transition-colors duration-300 ${focusRing}`}>{actLabel(w)[lang]}</button>}
                                    {w.source && <a href={w.url} target="_blank" rel="noreferrer" className={`text-[13px] text-white/60 hover:text-white underline underline-offset-4 decoration-white/25 ${focusRing}`}>{w.source}</a>}
                                </div>
                            </li>
                        ))}
                    </ul>
                </aside>
            )}
        </div>
    );
}
