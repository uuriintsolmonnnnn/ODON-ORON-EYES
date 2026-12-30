"use client";

import { CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { ArrowDown, ChevronLeft } from 'lucide-react';
import { buildMovers, buildSats, GroupId, GROUPS, look, Mover, Now, nowAt, Pass, passes, Sat } from '@/lib/satellites';
import { earthKm, track, World, WORLD_ORDER, WORLDS } from '@/lib/worlds';
import { SOLAR_SYSTEM_DATA } from '@/lib/data';
import { Vector3 } from 'three';
import { compass, NAMES, OBSERVER } from '@/lib/events';
import { fmtLocalDate } from '@/lib/i18n';
import { groupDigits } from '@/lib/bodies';
import { canDraw3D } from '@/lib/webgl';
import { focusRing, SiteHeader, useLang } from '@/components/ui/SiteNav';
import { Catch3D } from '@/components/ui/Catch3D';
import { kindOf, NASA } from '@/lib/craft';
import { moonParent } from '@/lib/moonSites';
import { SURFACES } from '@/lib/surface';
import Link from 'next/link';
import { KNOWN_MOONS } from '@/lib/facts';
import { startStates } from '@/lib/moonOrbits';
import { MOON_FILE } from '@/lib/moonFiles';
import { Lang, useAppStore } from '@/lib/store';

const Globe = dynamic(() => import('./Globe'), { ssr: false, loading: () => <div className="absolute inset-0 bg-black" /> });
const SurfaceView = dynamic(() => import('@/components/surface/SurfaceView'), { ssr: false, loading: () => <div className="absolute inset-0 z-40 bg-black" /> });

const T = {
    title: { mn: 'Хиймэл дагуул', en: 'Satellites' },
    line: { mn: 'Эдгээр дагуул яг одоо энд нисэж байна. Нэгийг нь сонгоход Улаанбаатар дээгүүр хэзээ өнгөрөхийг тооцно.', en: 'These satellites are here right now. Choose one to find out when it passes over Ulaanbaatar.' },
    loading: { mn: 'Тойрог замын мэдээллийг авч байна', en: 'Fetching the latest orbits' },
    failed: { mn: 'Тойрог замын мэдээлэл одоогоор ирсэнгүй. Хэдэн минутын дараа дахин оролдоорой.', en: 'The orbit data did not arrive. Please try again in a few minutes.' },
    retry: { mn: 'Дахин оролдох', en: 'Try again' },
    alt: { mn: 'Өндөр', en: 'Height' }, speed: { mn: 'Хурд', en: 'Speed' }, lap: { mn: 'Дэлхийг нэг тойрох', en: 'One lap of Earth' }, over: { mn: 'Доор нь', en: 'Above' },
    next: { mn: 'Улаанбаатар дээгүүр дараагийн удаа', en: 'Next passes over Ulaanbaatar' },
    seen: { mn: 'Нүдээр харагдах боломжтой', en: 'You could see it by eye' }, unseen: { mn: 'Нүдээр харагдахгүй', en: 'Not visible by eye' },
    none: { mn: 'Ойрын гурван хоногт Улаанбаатараас харагдах зайд ирэхгүй.', en: 'It does not rise over Ulaanbaatar in the next three days.' },
    here: { mn: 'Яг одоо Улаанбаатарын тэнгэрт байна', en: 'In the sky over Ulaanbaatar right now' },
    all: { mn: 'Бүх дагуул', en: 'All satellites' }, source: { mn: 'Эх сурвалж: CelesTrak. Байршлыг SGP4 загвараар тооцсон.', en: 'Source: CelesTrak. Positions computed with the SGP4 model.' },
    sourceJpl: { mn: 'Эх сурвалж: NASA/JPL Horizons. Сүүлийн мэдээллээс цааших хөдөлгөөнийг тооцоолж үзүүлнэ.', en: 'Source: NASA/JPL Horizons. Motion beyond the latest data is computed from it.' },
    away: { mn: 'Гадаргаас', en: 'Above the surface' }, size: { mn: 'Диаметр', en: 'Diameter' }, lapOf: { mn: 'Нэг тойрох хугацаа', en: 'One lap' }, signal: { mn: 'Дохио нь Дэлхийд ирэх', en: 'Its signal reaches Earth in' },
    worlds: { mn: 'Гариг сонгох', en: 'Choose a world' }, back: { mn: 'Бүгд', en: 'All' },
    land: { mn: 'Гадаргуу дээр нь буух', en: 'Land on it' },
    big: { mn: 'Хөлгийг харагдуулахын тулд маш их томруулсан.', en: 'The spacecraft is drawn far larger than life so that you can see it.' },
    generic: { mn: 'Энэ дагуулын яг хэлбэр биш, ийм төрлийн дагуулын ерөнхий дүрслэл.', en: 'This is a typical satellite of its kind, not an exact likeness.' },
    model: { mn: '3D загвар: NASA.', en: '3D model: NASA.' },
    trueSize: { mn: 'Хэмжээ, байрлал, гаригтаа харсан тал нь бодит.', en: 'Its size, place and the side that faces the planet are true.' },
    blank: { mn: 'Толигор саарал хэсгийг нь хараахан нэг ч хөлөг зурагласангүй.', en: 'No spacecraft has photographed the smooth grey part yet.' },
    moons: { mn: 'Сарнууд', en: 'Moons' }, bigMoons: { mn: 'Том сарнууд', en: 'Large moons' }, crafts: { mn: 'Хиймэл дагуулууд', en: 'Spacecraft' }, step: { mn: 'Буух', en: 'Land' },
    onMoon: { mn: 'Саран дээр буух', en: 'Land on the Moon' },
    onPlanet: { mn: 'Энэ гариг дээр буух', en: 'Land on this planet' }, onClouds: { mn: 'Энэ гаригийн үүл рүү унах', en: 'Fall into its clouds' },
    ub: { mn: 'Улаанбаатар', en: 'Ulaanbaatar' }, rate: { mn: 'Хугацааны хурд', en: 'Speed of time' }, now: { mn: 'Бодит цаг', en: 'Real time' },
} as const;
const ORDER: GroupId[] = ['station', 'telescope', 'bright', 'gps'];

const hm = (d: Date) => { const l = new Date(d.getTime() + OBSERVER.utcOffsetH * 3_600_000); return `${String(l.getUTCHours()).padStart(2, '0')}:${String(l.getUTCMinutes()).padStart(2, '0')}`; };

export default function SatellitePage() {
    const [lang, toggle, ready] = useLang();
    const [at, setAt] = useState<string | null>(null);         // which world we are at
    const [sats, setSats] = useState<Mover[] | null>(null);
    const world: World | null = at && at !== 'earth' ? WORLDS[at] : null;
    const [failed, setFailed] = useState(false);
    const [id, setId] = useState<string | null>(null);
    const [open, setOpen] = useState<GroupId | null>(null);
    const [flat, setFlat] = useState(false);
    const [rate, setRate] = useState(1);
    const [dive, setDive] = useState(false);                    // coming in to land
    const [ground, setGround] = useState<string | null>(null);  // standing on this moon
    const setStoreLang = useAppStore(s => s.actions.setLang);
    useEffect(() => { setStoreLang(lang); }, [lang, setStoreLang]);
    const clock = useRef(Date.now()), rateRef = useRef(1);
    rateRef.current = rate;

    const turn = useRef(0);
    const load = useCallback((where: string) => {
        const mine = ++turn.current, w = WORLDS[where];
        setFailed(false); setSats(null); setOpen(null);
        fetch(w ? `/api/orbits?at=${where}` : '/api/satellites').then(r => { if (!r.ok) throw new Error(); return r.json(); }).then(d => {
            const s: Mover[] = w ? buildMovers(w, d.states) : buildSats(d.sats);
            if (mine !== turn.current) return;                 // the visitor has moved on
            if (!s.length) throw new Error();
            setSats(s);
        }).catch(() => {
            if (mine !== turn.current) return;
            // the moons can still be shown from their last known orbits
            const s = w ? buildMovers(w, startStates()) : [];
            if (s.length) setSats(s); else setFailed(true);
        });
    }, []);
    const go = useCallback((where: string, pick: string | null = null) => { setAt(where); setId(pick); clock.current = Date.now(); setRate(1); load(where); }, [load]);
    useEffect(() => {
        setFlat(!canDraw3D());
        const q = new URLSearchParams(window.location.search), land = q.get('land'), where = moonParent(land) ?? q.get('at') ?? '';
        go(WORLDS[where] ? where : 'earth', moonParent(land) ? Object.keys(MOON_FILE).find(k => MOON_FILE[k] === land) ?? null : q.get('id'));
        if (moonParent(land) && canDraw3D()) setGround(land);
    }, [go]);

    useEffect(() => {
        let h = 0, last = performance.now();
        const tick = (n: number) => { clock.current += (n - last) * rateRef.current; last = n; h = requestAnimationFrame(tick); };
        h = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(h);
    }, []);

    useEffect(() => {
        if (!at) return;
        window.history.replaceState(null, '', ground ? `/satellites?land=${ground}` : `/satellites?at=${at}${id ? `&id=${id}` : ''}`);
    }, [at, id, ground]);
    const landOn = useCallback((moon: string) => { setDive(true); setTimeout(() => { setGround(moon); setDive(false); }, 1500); }, []);
    const none = useMemo(() => new Set<string>(), []);
    const hidden = useMemo(() => open ? new Set<string>(ORDER.filter(g => g !== open)) : none, [open, none]);
    const sat = sats?.find(s => s.id === id) ?? null;
    if (!ready || !at) return <main className="w-full h-[100dvh] bg-black" />;
    return (
        <main className="relative w-full h-[100dvh] overflow-hidden bg-black text-white" style={{ '--accent': sat ? GROUPS[sat.group].color : '#9cc7ff' } as CSSProperties}>
            {!flat && !ground && <Globe key={at} world={world} sats={sats ?? EMPTY} clock={clock} selected={sat} onPick={setId} lang={lang} ub={world ? '' : T.ub[lang]} hidden={hidden} dive={dive} />}
            <div className={`absolute inset-0 z-30 bg-black pointer-events-none transition-opacity ease-in ${dive || ground ? 'opacity-100 duration-[1400ms]' : 'opacity-0 duration-700'}`} />
            {ground && <Catch3D onFail={() => setGround(null)}><SurfaceView id={ground} withTrip={false} onLeave={() => setGround(null)} /></Catch3D>}
            <div className="absolute inset-0 flex flex-col pointer-events-none">
                <SiteHeader lang={lang} toggle={toggle} here="/satellites" />
                <div className="flex-1 min-h-0 flex flex-col justify-end md:flex-row md:justify-end md:pt-5">
                    <section className="pointer-events-auto h-[42dvh] md:h-auto md:w-[400px] overflow-y-auto bg-[#05070b]/90 border-t md:border-l border-white/10 md:rounded-tl-2xl px-5 md:px-8 pt-5 md:pt-7 pb-8">
                        {sat ? (world ? <FarCard key={sat.id} s={sat} world={world} lang={lang} clock={clock} onBack={() => setId(null)} onLand={flat ? undefined : landOn} /> : <Card key={sat.id} s={sat as Sat} lang={lang} clock={clock} onBack={() => setId(null)} />) : (
                            <div className="ui-in">
                                <h1 className="font-title font-extralight tracking-[-0.03em] leading-[1.06] text-[clamp(2.2rem,3.6vw,3.2rem)]">{world ? NAMES[world.id][lang] : T.title[lang]}</h1>
                                <p className="mt-3 text-[16px] leading-relaxed text-white/85">{world ? world.line[lang] : T.line[lang]}</p>
                                {failed ? <div className="mt-6"><p className="text-[16px] leading-relaxed text-white/85">{T.failed[lang]}</p><button onClick={() => load(at)} className={`mt-4 h-11 px-6 rounded-full border border-white/25 text-[15px] hover:bg-white/10 ${focusRing}`}>{T.retry[lang]}</button></div>
                                    : !sats ? <p className="mt-6 text-[15px] text-white/65">{T.loading[lang]}…</p>
                                        : world ? (['moon', 'craft'] as const).map(g => { const list = sats.filter(s => s.group === g); return !list.length ? null : (
                                            <div key={g} className="mt-7">
                                                <div className="pb-2 flex items-baseline justify-between gap-4"><h2 className="text-[17px]">{T[g === 'moon' ? (world.id === 'mars' ? 'moons' : 'bigMoons') : 'crafts'][lang]}</h2>{g === 'moon' && KNOWN_MOONS[world.id] > list.length && !flat && <Link href={`/?planet=${world.id}&moons=all`} className={`text-[14px] text-white/75 hover:text-white underline underline-offset-[5px] decoration-white/35 ${focusRing}`}>{lang === 'mn' ? `Бүх ${KNOWN_MOONS[world.id]} сар` : `All ${KNOWN_MOONS[world.id]} moons`}</Link>}</div>
                                                <ul className="border-t border-white/15">{list.map(s => (
                                                    <li key={s.id} className="flex items-center border-b border-white/10">
                                                        <button onClick={() => setId(s.id)} className={`flex-1 min-w-0 h-[52px] flex items-center gap-3 text-left text-[16px] text-white/90 hover:text-white ${focusRing}`}>
                                                            {g === 'moon' ? <span className="w-6 h-6 rounded-full shrink-0" style={{ backgroundImage: `radial-gradient(circle at 34% 34%, transparent 35%, rgba(0,0,0,.7) 95%), url(/textures/moons/small/${MOON_FILE[s.id]}.webp)`, backgroundSize: 'cover, 200% 100%', filter: world.id === 'mars' ? 'brightness(3.4)' : undefined }} /> : <span className="w-6 flex justify-center shrink-0"><span className="w-2.5 h-2.5 rounded-full" style={{ background: GROUPS.craft.color }} /></span>}
                                                            {s.name[lang]}
                                                        </button>
                                                        {g === 'moon' && !flat && MOON_FILE[s.id] && <button onClick={() => { setId(s.id); setGround(MOON_FILE[s.id]); }} aria-label={`${s.name[lang]}: ${T.land[lang]}`} className={`h-9 px-4 rounded-full border border-white/25 text-[14px] text-white/90 hover:bg-white hover:text-black transition-colors ${focusRing}`}>{T.step[lang]}</button>}
                                                    </li>))}</ul>
                                            </div>); })
                                        : <ul className="mt-6 border-t border-white/15">{ORDER.map(g => {
                                            const list = sats.filter(s => s.group === g);
                                            if (!list.length) return null;
                                            return (
                                                <li key={g} className="border-b border-white/10">
                                                    <button onClick={() => setOpen(open === g ? null : g)} aria-expanded={open === g} className={`w-full h-12 flex items-center gap-3 text-left text-[16px] ${focusRing}`}>
                                                        <span className="w-2.5 h-2.5 rounded-full" style={{ background: GROUPS[g].color }} /><span className="flex-1">{GROUPS[g].name[lang]}</span><span className="text-white/65 tabular-nums">{list.length}</span>
                                                    </button>
                                                    {open === g && <ul className="pb-3">{list.map(s => <li key={s.id}><button onClick={() => setId(s.id)} className={`w-full py-2 pl-[22px] text-left text-[15px] text-white/80 hover:text-white ${focusRing}`}>{s.name[lang]}</button></li>)}</ul>}
                                                </li>
                                            );
                                        })}</ul>}
                                {world && !flat && <Link href={`/?land=${world.id}`} className={`mt-6 h-11 inline-flex items-center gap-2 text-[15px] text-white/85 hover:text-white underline underline-offset-[6px] decoration-white/35 ${focusRing}`}>{T[world.id === 'moon' ? 'onMoon' : SURFACES[world.id].kind === 'rock' ? 'onPlanet' : 'onClouds'][lang]}</Link>}
                                <p className="mt-5 text-[13px] leading-relaxed text-white/60">{(world ? T.sourceJpl : T.source)[lang]}</p>
                            </div>
                        )}
                    </section>
                </div>
                <footer className="relative pointer-events-auto bg-[#05070b]/90 border-t border-white/10 px-5 md:px-12 py-2.5 md:py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-1 md:gap-10">
                    <nav className="flex gap-6 overflow-x-auto no-bar" aria-label={T.worlds[lang]}>
                        {WORLD_ORDER.map(w => <button key={w} onClick={() => go(w)} aria-pressed={at === w} className={`h-11 shrink-0 text-[16px] border-b-2 transition-colors duration-300 ${focusRing} ${at === w ? 'text-white border-[var(--accent)]' : 'text-white/70 border-transparent hover:text-white'}`}>{NAMES[w][lang]}</button>)}
                    </nav>
                    {!flat && <div className="flex gap-1.5 shrink-0" role="group" aria-label={T.rate[lang]}>
                        {(world ? [1, 600, 6000] : [1, 60, 600]).map(r => <button key={r} aria-pressed={rate === r} onClick={() => { if (r === 1) clock.current = Date.now(); setRate(r); }} className={`h-10 px-4 rounded-full text-[15px] tabular-nums transition-colors ${focusRing} ${rate === r ? 'bg-white text-black' : 'text-white/80 hover:text-white'}`}>{r === 1 ? T.now[lang] : `× ${r}`}</button>)}
                    </div>}
                </footer>
            </div>
        </main>
    );
}
const EMPTY: Mover[] = [];

/** A moon or a spacecraft of another planet */
function FarCard({ s, world, lang, clock, onBack, onLand }: { s: Mover; world: World; lang: Lang; clock: { current: number }; onBack: () => void; onLand?: (moon: string) => void }) {
    const [n, setN] = useState<{ km: number; kms: number; light: number } | null>(null), mn = lang === 'mn';
    useEffect(() => {
        const v = new Vector3(), f = () => { const w = new Date(clock.current), r = track(s.states!, world, w, v); setN({ km: r.km - SOLAR_SYSTEM_DATA[world.id].radiusKm, kms: r.kms, light: earthKm(world.id, w) / 299_792.458 }); };
        f(); const h = setInterval(f, 500);
        return () => clearInterval(h);
    }, [s, world, clock]);
    const p = s.periodMin, lap = !Number.isFinite(p) ? '…' : p < 180 ? `${Math.round(p)} ${mn ? 'минут' : 'minutes'}` : p < 2880 ? `${(p / 60).toFixed(1)} ${mn ? 'цаг' : 'hours'}` : `${(p / 1440).toFixed(1)} ${mn ? 'хоног' : 'days'}`;
    const L = n?.light ?? 0, light = L < 60 ? `${L.toFixed(1)} ${mn ? 'секунд' : 'seconds'}` : L < 3600 ? `${Math.round(L / 60)} ${mn ? 'минут' : 'minutes'}` : `${Math.floor(L / 3600)} ${mn ? 'цаг' : 'h'} ${Math.round(L % 3600 / 60)} ${mn ? 'минут' : 'min'}`;
    const rows: [string, string][] = n ? [
        ...(s.size ? [[T.size[lang], `${groupDigits(s.size)} ${mn ? 'км' : 'km'}`] as [string, string]] : []),
        [T.away[lang], `${groupDigits(n.km)} ${mn ? 'км' : 'km'}`], [T.speed[lang], `${groupDigits(Math.round(n.kms * 360) * 10)} ${mn ? 'км/цаг' : 'km/h'}`], [T.lapOf[lang], lap],
        ...(s.group === 'craft' ? [[T.signal[lang], light] as [string, string]] : [])] : [];
    return (
        <article className="ui-in">
            <button onClick={onBack} className={`-ml-1 mb-3 h-9 flex items-center gap-1 text-[15px] text-white/75 hover:text-white ${focusRing}`}><ChevronLeft className="w-4 h-4" />{NAMES[world.id][lang]}</button>
            <h1 className="font-title font-light tracking-[-0.02em] leading-tight text-[clamp(1.7rem,2.6vw,2.3rem)] break-words">{s.name[lang]}</h1>
            <p className="mt-1 text-[15px]" style={{ color: GROUPS[s.group].color }}>{GROUPS[s.group].name[lang]}</p>
            <p className="mt-4 text-[16px] leading-relaxed text-white/85">{s.about[lang]}</p>
            {onLand && MOON_FILE[s.id] && <button onClick={() => onLand(MOON_FILE[s.id])} className={`mt-5 h-12 px-7 rounded-full bg-white text-black text-[16px] font-medium flex items-center gap-2 hover:bg-white/85 transition-colors ${focusRing}`}>{T.land[lang]}<ArrowDown className="w-5 h-5" /></button>}
            <dl className="mt-5 border-t border-white/15">{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-5 py-2.5 border-b border-white/10 text-[15px]"><dt className="text-white/65">{k}</dt><dd className="text-right tabular-nums">{v}</dd></div>)}</dl>
            <p className="mt-5 text-[13px] leading-relaxed text-white/60">{s.group === 'moon' ? `${T.trueSize[lang]} ${world.id === 'uranus' || world.id === 'neptune' ? `${T.blank[lang]} ` : ''}` : `${T.big[lang]} ${NASA[kindOf(s)] ? `${T.model[lang]} ` : ''}`}{T.sourceJpl[lang]}</p>
        </article>
    );
}

function Card({ s, lang, clock, onBack }: { s: Sat; lang: Lang; clock: { current: number }; onBack: () => void }) {
    const [n, setN] = useState<Now | null>(null), [list, setList] = useState<Pass[] | null>(null), [up, setUp] = useState(false);
    useEffect(() => {
        const f = () => { const w = new Date(clock.current); setN(nowAt(s, w)); setUp((look(s, w)?.alt ?? -1) > 0); };
        f(); const h = setInterval(f, 500);
        const k = setTimeout(() => setList(passes(s, new Date())), 60);
        return () => { clearInterval(h); clearTimeout(k); };
    }, [s, clock]);
    const mn = lang === 'mn', min = Math.round(s.periodMin);
    const lap = min < 180 ? `${min} ${mn ? 'минут' : 'minutes'}` : s.periodMin < 2880 ? `${(s.periodMin / 60).toFixed(1)} ${mn ? 'цаг' : 'hours'}` : `${(s.periodMin / 1440).toFixed(1)} ${mn ? 'хоног' : 'days'}`;
    const ns = n ? (mn ? (n.lat >= 0 ? 'хойд' : 'өмнөд') : n.lat >= 0 ? 'N' : 'S') : '', ew = n ? (mn ? (n.lon >= 0 ? 'зүүн' : 'баруун') : n.lon >= 0 ? 'E' : 'W') : '';
    const rows: [string, string][] = n ? [
        [T.alt[lang], `${groupDigits(n.altKm)} ${mn ? 'км' : 'km'}`], [T.speed[lang], `${groupDigits(Math.round(n.kmh / 10) * 10)} ${mn ? 'км/цаг' : 'km/h'}`], [T.lap[lang], lap],
        [T.over[lang], mn ? `${ns} ${Math.abs(n.lat).toFixed(1)}°, ${ew} ${Math.abs(n.lon).toFixed(1)}°` : `${Math.abs(n.lat).toFixed(1)}° ${ns}, ${Math.abs(n.lon).toFixed(1)}° ${ew}`]] : [];
    return (
        <article className="ui-in">
            <button onClick={onBack} className={`-ml-1 mb-3 h-9 flex items-center gap-1 text-[15px] text-white/75 hover:text-white ${focusRing}`}><ChevronLeft className="w-4 h-4" />{T.all[lang]}</button>
            <h1 className="font-title font-light tracking-[-0.02em] leading-tight text-[clamp(1.7rem,2.6vw,2.3rem)] break-words">{s.name[lang]}</h1>
            <p className="mt-1 text-[15px]" style={{ color: GROUPS[s.group].color }}>{GROUPS[s.group].name[lang]}</p>
            <p className="mt-4 text-[16px] leading-relaxed text-white/85">{s.about[lang]}</p>
            {up && <p className="mt-4 text-[16px] text-[var(--accent)]">{T.here[lang]}</p>}
            <dl className="mt-5 border-t border-white/15">{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-5 py-2.5 border-b border-white/10 text-[15px]"><dt className="text-white/65">{k}</dt><dd className="text-right tabular-nums">{v}</dd></div>)}</dl>
            <h2 className="mt-7 text-[17px]">{T.next[lang]}</h2>
            {list === null ? <p className="mt-2 text-white/65">…</p> : !list.length ? <p className="mt-2 text-[15px] leading-relaxed text-white/75">{T.none[lang]}</p> : (
                <ul className="mt-2">{list.map(p => (
                    <li key={p.start.getTime()} className="py-3 border-b border-white/10">
                        <p className="text-[15px] tabular-nums">{fmtLocalDate(p.start.toISOString(), lang)} · {hm(p.start)}–{hm(p.end)}</p>
                        <p className="text-[14px] text-white/70">{mn ? `${compass(p.fromAz).mn} зүгээс ${compass(p.toAz).mn} зүг рүү, хамгийн өндөр ${Math.round(p.maxAlt)}°` : `From ${compass(p.fromAz).en} to ${compass(p.toAz).en}, up to ${Math.round(p.maxAlt)}° high`}</p>
                        {(s.group === 'station' || s.group === 'bright' || s.id === '20580') && <p className={`text-[14px] ${p.visible ? 'text-[var(--accent)]' : 'text-white/55'}`}>{T[p.visible ? 'seen' : 'unseen'][lang]}</p>}
                    </li>))}</ul>)}
            <p className="mt-5 text-[13px] leading-relaxed text-white/60">{T.big[lang]} {kindOf(s) === 'sat' || kindOf(s) === 'onewing' ? `${T.generic[lang]} ` : NASA[kindOf(s)] ? `${T.model[lang]} ` : ''}{T.source[lang]}</p>
        </article>
    );
}
