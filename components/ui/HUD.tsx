"use client";

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronLeft, FastForward, Pause, Play, Rewind, X } from 'lucide-react';
import { useAppStore, TIME_RATES } from '@/lib/store';
import { BODY_ORDER, SOLAR_SYSTEM_DATA } from '@/lib/data';
import { getPositions } from '@/lib/ephemeris';
import { AU_SCALE, dateToDays, daysToDate, KM_PER_AU } from '@/lib/kepler';
import { NAMES } from '@/lib/events';
import { BODIES, groupDigits, RATE_NAMES } from '@/lib/bodies';
import { WORLDS } from '@/lib/worlds';
import { canLand, SURFACES } from '@/lib/surface';
import { t } from '@/lib/i18n';
import { rememberLang } from '@/lib/lang';
import type { Lang } from '@/lib/store';
import { SkyFeed } from './SkyFeed';
import { Mark } from './Mark';
import { MenuLinks } from './SiteNav';
import { moonsOf } from '@/lib/moonOrbits';
import { smallOf } from '@/lib/texture';
import { SMALL_COUNT } from '@/lib/smallMoons';
import { MOON_FILE } from '@/lib/moonFiles';
import { FACTS, FACT_LABELS, KNOWN_MOONS } from '@/lib/facts';

const focus = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]';
export const primaryBtn = `inline-flex items-center justify-center gap-3 h-14 px-7 rounded-full bg-[var(--accent)] text-[#0c0d10] text-[17px] font-semibold transition-[filter,transform,background-color] duration-300 hover:brightness-110 active:scale-[.98] ${focus}`;
const quiet = `text-[15px] text-white/75 hover:text-white transition-colors duration-300 ${focus}`;

/* ---------------- Time ---------------- */

/** Simulation time for display: a few updates a second is plenty for a clock */
function useDisplayTime() {
    const [time, setTime] = useState<number | null>(null);
    useEffect(() => {
        const tick = () => setTime(useAppStore.getState().time);
        tick();
        const id = setInterval(tick, 200);
        return () => clearInterval(id);
    }, []);
    return time;
}

function Clock({ lang, onOpen }: { lang: Lang; onOpen: () => void }) {
    const time = useDisplayTime();
    const rateIndex = useAppStore(s => s.rateIndex);
    const isPlaying = useAppStore(s => s.isPlaying);
    const actions = useAppStore(s => s.actions);
    const [open, setOpen] = useState(false);
    const box = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!open) return;
        const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
        const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
        window.addEventListener('pointerdown', away); window.addEventListener('keydown', esc);
        return () => { window.removeEventListener('pointerdown', away); window.removeEventListener('keydown', esc); };
    }, [open]);
    if (time === null) return null;

    const d = daysToDate(time), p2 = (n: number) => String(n).padStart(2, '0');
    const live = isPlaying && rateIndex === 1 && Math.abs(time - dateToDays(Date.now())) < 60 / 86400;
    const date = `${d.getFullYear()}.${p2(d.getMonth() + 1)}.${p2(d.getDate())}`;
    const rate = RATE_NAMES[Math.abs(rateIndex) - 1][lang];
    const round = `w-11 h-11 rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 transition-colors ${focus}`;

    return (
        <div ref={box} className="relative">
            <button onClick={() => { if (!open) onOpen(); setOpen(!open); }} aria-expanded={open} aria-label={t('time', lang)} className={`h-11 flex items-center gap-2.5 tabular-nums ${quiet}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${live ? 'bg-[var(--accent)]' : 'bg-white/40'}`} />
                <span className="hidden sm:inline">{date}</span>
                <span>{p2(d.getHours())}:{p2(d.getMinutes())}</span>
            </button>
            {open && (
                <div className="ui-in fixed inset-x-5 top-16 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-3 sm:w-[19rem] rounded-2xl bg-[#0c0e12] border border-white/10 p-5">
                    <p className="font-title font-light text-3xl text-white tabular-nums">{date}</p>
                    <p className="mt-1 text-[15px] text-white/65 tabular-nums">{p2(d.getHours())}:{p2(d.getMinutes())}:{p2(d.getSeconds())}</p>
                    <div className="mt-5 flex items-center justify-center gap-3">
                        <button className={round} onClick={actions.slower} aria-label={t('slower', lang)}><Rewind className="w-5 h-5" /></button>
                        <button className={`w-14 h-14 rounded-full flex items-center justify-center bg-white/10 text-white hover:bg-white/20 transition-colors ${focus}`} onClick={actions.togglePlay} aria-label={t(isPlaying ? 'pause' : 'play', lang)}>
                            {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
                        </button>
                        <button className={round} onClick={actions.faster} aria-label={t('faster', lang)}><FastForward className="w-5 h-5" /></button>
                    </div>
                    <input
                        type="range" min={-TIME_RATES.length} max={TIME_RATES.length} step={1} value={rateIndex} aria-label={t('rate', lang)}
                        onChange={e => { const v = Number(e.target.value); actions.setRateIndex(v === 0 ? (rateIndex > 0 ? -1 : 1) : v); }}
                        className="mt-5 w-full accent-[var(--accent)]"
                    />
                    <p className="mt-1 text-center text-[15px] text-white/80">{!isPlaying ? t('paused', lang) : `${rateIndex < 0 ? `${t('backwards', lang)} · ` : ''}${rate}`}</p>
                    {!live && <button onClick={actions.goLive} className={`mt-4 w-full h-11 rounded-full border border-white/20 text-[15px] text-white hover:bg-white/10 transition-colors ${focus}`}>{t('backLive', lang)}</button>}
                </div>
            )}
        </div>
    );
}

/* ---------------- Planet picker: the worlds in order, on one line ---------------- */

const DISC: Record<string, number> = { sun: 30, mercury: 9, venus: 14, earth: 15, moon: 8, mars: 11, jupiter: 27, saturn: 23, uranus: 19, neptune: 18 };

function Picker({ lang }: { lang: Lang }) {
    const selected = useAppStore(s => s.selectedObject);
    const select = useAppStore(s => s.actions.selectObject);
    const row = useRef<HTMLDivElement>(null);
    useEffect(() => {
        row.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }, [selected]);
    return (
        <nav aria-label={t('solarSystem', lang)} className="pointer-events-auto max-w-full overflow-x-auto no-bar">
            <div ref={row} className="relative flex w-max mx-auto px-3">
                <div className="absolute left-8 right-8 top-[26px] h-px bg-white/15" />
                {BODY_ORDER.map(id => {
                    const on = selected === id, d = DISC[id] ?? 14, src = smallOf(SOLAR_SYSTEM_DATA[id].textureUrl!);
                    return (
                        <button key={id} onClick={() => select(id)} aria-current={on} className={`group relative w-[84px] md:w-[92px] h-[72px] flex flex-col items-center rounded-lg ${focus}`}>
                            <span className="h-[52px] flex items-center justify-center">
                                <span className="relative flex items-center justify-center transition-transform duration-500 ease-out group-hover:scale-125" style={{ transform: on ? 'scale(1.3)' : undefined }}>
                                    <span className="rounded-full bg-[#050608]" style={{ width: d, height: d, backgroundImage: `radial-gradient(circle at 34% 34%, transparent 35%, rgba(0,0,0,${id === 'sun' ? 0 : 0.72}) 95%), url(${src})`, backgroundSize: 'cover, 240% 120%', backgroundPosition: id === 'earth' ? 'center, 22% 40%' : 'center', filter: id === 'sun' ? undefined : 'brightness(1.45)' }} />
                                    {id === 'saturn' && <span className="absolute rounded-[50%] border border-[#e9d3a0]/80" style={{ width: d * 1.9, height: d * 0.5, transform: 'rotate(-16deg)' }} />}
                                </span>
                            </span>
                            <span className={`text-[13px] leading-none whitespace-nowrap transition-colors duration-300 ${on ? 'text-white font-semibold' : 'text-white/60 group-hover:text-white'}`}>{NAMES[id]?.[lang]}</span>
                            {on && <span className="absolute bottom-0 w-5 h-0.5 rounded-full bg-[var(--accent)]" />}
                        </button>
                    );
                })}
            </div>
        </nav>
    );
}

/* ---------------- Details ---------------- */

function useDistances(id: string) {
    const [d, setD] = useState<{ earth: number; sun: number } | null>(null);
    useEffect(() => {
        const tick = () => {
            const P = getPositions(useAppStore.getState().time);
            setD({ earth: P[id].distanceTo(P.earth) / AU_SCALE * KM_PER_AU, sun: P[id].length() / AU_SCALE * KM_PER_AU });
        };
        tick();
        const h = setInterval(tick, 1000);
        return () => clearInterval(h);
    }, [id]);
    return d;
}

function Details({ id, lang }: { id: string; lang: Lang }) {
    const c = BODIES[id], d = useDistances(id), mn = lang === 'mn';
    const no3D = useAppStore(s => s.no3D);
    const actions = useAppStore(s => s.actions);
    const far = (km: number) => km >= 1e6 ? `${(km / 1e6).toFixed(km < 1e8 ? 1 : 0)} ${mn ? 'сая км' : 'million km'}` : `${groupDigits(km)} ${mn ? 'км' : 'km'}`;
    const s = d ? d.earth / 299_792.458 : 0;
    const light = s < 60 ? `${s.toFixed(1)} ${mn ? 'секунд' : 'seconds'}` : s < 3600 ? `${Math.floor(s / 60)} ${mn ? 'мин' : 'min'} ${Math.round(s % 60)} ${mn ? 'сек' : 's'}` : `${Math.floor(s / 3600)} ${mn ? 'цаг' : 'h'} ${Math.round((s % 3600) / 60)} ${mn ? 'мин' : 'min'}`;
    const rows: [string, string][] = [
        [t('diameter', lang), `${groupDigits(c.diameterKm)} ${mn ? 'км' : 'km'}`],
        [t('sfTemp', lang), c.temp[lang]],
        [t('dayLength', lang), c.day[lang]],
        ...(c.year[lang] ? [[t(id === 'moon' ? 'orbit' : 'yearLength', lang), c.year[lang]] as [string, string]] : []),
        ...(d && id !== 'earth' ? [[t('fromEarthNow', lang), far(d.earth)], [t('lightTime', lang), light]] as [string, string][] : []),
        ...(d && id !== 'sun' ? [[t('fromSunNow', lang), far(d.sun)] as [string, string]] : []),
    ];
    return (
        <div className="ui-in">
            <dl className="border-t border-white/15">
                {rows.map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-6 py-2.5 border-b border-white/10 text-[15px]">
                        <dt className="text-white/65">{k}</dt>
                        <dd className="text-white text-right tabular-nums">{v}</dd>
                    </div>
                ))}
            </dl>
            <h2 className="mt-7 mb-2 text-[15px] text-white/65">{t('moreData', lang)}</h2>
            <dl className="border-t border-white/15">
                {FACTS[id].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-6 py-2.5 border-b border-white/10 text-[15px]">
                        <dt className="text-white/65 shrink-0">{FACT_LABELS[k][lang]}</dt>
                        <dd className="text-white text-right tabular-nums">{v[lang]}</dd>
                    </div>
                ))}
            </dl>
            <p className="mt-3 text-[13px] leading-relaxed text-white/60">{t('factSource', lang)}</p>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
                {id in WORLDS && <Link href={`/satellites?at=${id}`} className={`h-9 flex items-center ${quiet}`}>{t('orbiters', lang)}</Link>}
                <button onClick={() => actions.setCameraMode('LANDING')} className={`h-9 ${quiet} ${id === 'sun' || no3D ? 'hidden' : ''}`}>{t('closeUp', lang)}</button>
            </div>
        </div>
    );
}

/** Real motion is far too slow to see on a map this size, so we count it */
function Moving({ id, lang }: { id: string | null; lang: Lang }) {
    const [x, setX] = useState<{ kms: number; km: number } | null>(null), who = id ?? 'earth';
    useEffect(() => {
        const t0 = performance.now(), P = (d: number) => { const p = getPositions(d), v = p[who].clone(); return who === 'moon' ? v.sub(p.earth) : v; };
        const f = () => {
            const s = useAppStore.getState(); if (!s.isPlaying || s.rateIndex !== 1) { setX(null); return; }
            const kms = P(s.time + 0.02).distanceTo(P(s.time - 0.02)) / AU_SCALE * KM_PER_AU / (0.04 * 86400); getPositions(s.time);
            setX({ kms, km: kms * (performance.now() - t0) / 1000 });
        };
        f(); const h = setInterval(f, 100); return () => clearInterval(h);
    }, [who]);
    if (!x || id === 'sun') return null;
    const mn = lang === 'mn', v = x.kms.toFixed(1), n = <span className="text-white tabular-nums">{groupDigits(Math.round(x.km))} {mn ? 'км' : 'km'}</span>;
    return (
        <p className="mt-3 text-[15px] leading-relaxed text-white/70 max-w-[25rem] flex gap-2.5 [@media(max-height:740px)]:hidden">
            <span className="mt-[9px] w-1.5 h-1.5 shrink-0 rounded-full bg-[var(--accent)] motion-safe:animate-pulse" />
            <span>{mn ? <>{id ? (id === 'moon' ? 'Дэлхийг' : 'Нарыг') : 'Дэлхий Нарыг'} секундэд {v} км хурдтай тойрч байна. Чамайг харах хооронд {n} явлаа.</>
                : <>{id ? (id === 'moon' ? 'It circles Earth' : 'It circles the Sun') : 'Earth circles the Sun'} at {v} km every second. Since you began to watch it has gone {n}.</>}</span>
        </p>
    );
}

/* ---------------- Moons of the chosen planet ---------------- */

const moonBtn = `shrink-0 h-11 pl-1.5 pr-4 rounded-full border border-white/20 bg-black/30 flex items-center gap-2.5 text-[15px] text-white/90 hover:bg-white hover:text-black transition-colors ${focus}`;
const Disc = ({ url, bg = 'cover, 200% 100%', lift }: { url: string; bg?: string; lift?: boolean }) => <span className="w-8 h-8 rounded-full shrink-0" style={{ backgroundImage: `radial-gradient(circle at 34% 34%, transparent 35%, rgba(0,0,0,.7) 95%), url(${url})`, backgroundSize: bg, backgroundPosition: 'center', filter: lift ? 'brightness(3.4)' : undefined }} />;

function smallText(id: string, big: number, lang: Lang) {
    const n = SMALL_COUNT[id] + big, all = KNOWN_MOONS[id];
    return lang === 'mn' ? `${n === all ? `Мэдэгдэж байгаа ${all} сар бүгд энд байна.` : `Мэдэгдэж байгаа ${all} сарнаас ${n} нь энд байна.`} Голд нь том сарнууд эгнэн тойрно. Захын жижгүүд нь гаригийн таталцалд баригдсан астероид, сүүлт од байсан гэж үздэг тул тойрог нь тал тал тийшээ хазгай. Улбар шар нь эсрэг чиглэлд явдаг. Цэг дээр очвол нэр, зам нь гарна.`
        : `${n === all ? `All ${all} known moons are here.` : `${n} of the ${all} known moons are here.`} The large moons circle neatly in the middle. The small outer ones are thought to be captured asteroids and comets, so their paths tilt every way. The orange ones go backwards. Point at a dot to see its name and path.`;
}

function MoonRow({ id, lang }: { id: string; lang: Lang }) {
    const list = moonsOf(id), wide = useAppStore(s => s.wide), no3D = useAppStore(s => s.no3D), actions = useAppStore(s => s.actions);
    if (id === 'mercury' || id === 'venus') return <p className="mt-5 text-[15px] text-white/65">{t('noMoons', lang)}</p>;
    if (id !== 'earth' && !list.length) return null;
    return (
        <div className="mt-6 pointer-events-auto max-w-full">
            <div className="flex items-baseline gap-4 md:gap-5 whitespace-nowrap">
                <h2 className="text-[17px] text-white">{t(id === 'earth' ? 'itsMoon' : 'itsMoons', lang)}{KNOWN_MOONS[id] && <span className="text-white/60 tabular-nums"> · {KNOWN_MOONS[id]}</span>}</h2>
                {!!list.length && !no3D && <div className="flex gap-4">
                    <button onClick={() => actions.showMoons(wide === 1 ? 0 : 1)} aria-pressed={wide === 1} className={`h-9 underline underline-offset-[6px] ${wide === 1 ? '!text-white decoration-[var(--accent)] decoration-2' : 'decoration-white/35'} ${quiet}`}>{t(id === 'mars' ? 'seeBoth' : 'seeBig', lang)}</button>
                    {SMALL_COUNT[id] && <button onClick={() => actions.showMoons(wide === 2 ? 0 : 2)} aria-pressed={wide === 2} className={`h-9 underline underline-offset-[6px] ${wide === 2 ? '!text-white decoration-[var(--accent)] decoration-2' : 'decoration-white/35'} ${quiet}`}>{t('seeAll', lang)}</button>}
                </div>}
            </div>
            {wide === 2 ? <p className="mt-2.5 text-[15px] leading-relaxed text-white/80 max-w-[25rem]">{smallText(id, list.length, lang)}</p> : <div className="mt-2.5 -mx-5 px-5 md:mx-0 md:px-0 flex md:flex-wrap [@media(max-height:740px)]:!flex-nowrap gap-2 overflow-x-auto no-bar">
                {id === 'earth' ? <button onClick={() => actions.selectObject('moon')} className={moonBtn}><Disc url={smallOf(SOLAR_SYSTEM_DATA.moon.textureUrl!)} />{NAMES.moon[lang]}</button>
                    : list.map(m => <Link key={m.id} href={`/satellites?at=${id}&id=${m.id}`} className={moonBtn}><Disc url={`/textures/moons/small/${MOON_FILE[m.id]}.webp`} lift={id === 'mars'} />{m.name[lang]}</Link>)}
            </div>}
        </div>
    );
}

/* ---------------- The main screen ---------------- */

export function HUD() {
    const cameraMode = useAppStore(s => s.cameraMode), wide = useAppStore(s => s.wide);
    const id = useAppStore(s => s.selectedObject);
    const skyTargets = useAppStore(s => s.skyTargets);
    const lang = useAppStore(s => s.lang);
    const actions = useAppStore(s => s.actions);
    const [more, setMore] = useState(false);
    const news = useAppStore(s => s.newsOpen), setNews = actions.setNewsOpen;
    useEffect(() => setMore(false), [id]);
    const no3D = useAppStore(s => s.no3D);
    const other = lang === 'mn' ? 'en' : 'mn';

    const sky = cameraMode === 'SKY' && skyTargets;
    const title = sky ? skyTargets.map(x => NAMES[x]?.[lang]).join(', ') : id ? NAMES[id]?.[lang] : t('solarSystem', lang);
    const line = sky ? t('viewFromEarth', lang) : id ? BODIES[id].line[lang] : t(no3D ? 'overviewLineStill' : 'overviewLine', lang);
    // Long names (Тэнгэрийн ван) step down a size so they stay on one or two lines
    const size = (title ?? '').length > 9 ? 'text-[clamp(2.5rem,5vw,4.75rem)]' : 'text-[clamp(3.25rem,7.4vw,7rem)]';

    return (
        <div className="absolute inset-0 pointer-events-none z-10 flex flex-col ui-in">
            {/* Soft darkness behind the words only; the planet stays clear */}
            <div className="absolute inset-0 -z-10 hidden md:block" style={{ background: 'linear-gradient(90deg, rgba(3,4,7,.72), rgba(3,4,7,.3) 34%, transparent 52%)' }} />
            <div className="absolute inset-x-0 bottom-0 h-[62%] md:h-44 -z-10" style={{ background: 'linear-gradient(0deg, rgba(3,4,7,.92), rgba(3,4,7,.6) 45%, transparent)' }} />

            <div className={`md:hidden absolute inset-0 -z-10 bg-[#030407]/80 transition-opacity duration-500 ${more ? 'opacity-100' : 'opacity-0'}`} />
            <div className={`md:hidden absolute inset-x-0 bottom-0 h-[72%] -z-10 transition-opacity duration-700 ${wide ? 'opacity-100' : 'opacity-0'}`} style={{ background: 'linear-gradient(0deg, #030407 84%, transparent)' }} />

            <header className="relative z-10 flex items-center justify-between gap-4 px-5 md:px-12 pt-4 md:pt-7">
                <button onClick={() => actions.selectObject(null)} className={`pointer-events-auto flex items-center gap-3 text-white rounded ${focus}`}>
                    <Mark />
                    <span className="font-title text-[15px] font-medium leading-none hidden min-[430px]:inline">Odon Oron Eyes</span>
                </button>
                <div className="pointer-events-auto flex items-center gap-4 min-[430px]:gap-5 md:gap-8">
                    <MenuLinks lang={lang} here="/?explore" />
                    <Clock lang={lang} onOpen={() => setNews(false)} />
                    <button onClick={() => setNews(!news)} aria-expanded={news} className={`h-11 ${quiet}`}>{t('skyNews', lang)}</button>
                    <button onClick={() => { actions.setLang(other); rememberLang(other); }} className={`h-11 ${quiet}`} aria-label={lang === 'mn' ? 'Switch to English' : 'Монгол хэл рүү шилжих'}>{lang === 'mn' ? 'EN' : 'MN'}</button>
                </div>
            </header>

            <div className="flex-1 min-h-0 flex flex-col justify-end md:justify-center px-5 md:px-12 pb-5 md:pb-0">
                <section key={`${title}-${lang}`} className={`ui-rise max-h-full ${more ? 'pointer-events-auto overflow-y-auto no-bar fade-end pb-10' : ''} ${id || sky ? 'md:max-w-[27rem] lg:max-w-[33rem]' : 'w-max max-w-full'} ${news ? 'hidden lg:block' : ''}`}>
                    {(id || sky) && (
                        <button onClick={() => actions.selectObject(null)} className={`pointer-events-auto -ml-1 mb-2 md:mb-4 h-9 flex items-center gap-1 ${quiet}`}><ChevronLeft className="w-4 h-4" />{t('solarSystem', lang)}</button>
                    )}
                    {id || sky
                        ? <h1 className={`font-title font-extralight text-white leading-[1.04] tracking-[-0.03em] text-balance ${size}`}>{title}</h1>
                        : <h1 className="sunlit">{title.split(' ').map((w, n) => <span key={n} className="block">{w} </span>)}</h1>}
                    <p className="mt-3 md:mt-5 text-[17px] md:text-[19px] leading-relaxed text-white/85 max-w-[25rem]">{line}</p>
                    {!sky && !more && !no3D && <Moving key={id ?? 'all'} id={id} lang={lang} />}
                    {id && !sky && (
                        <div className="pointer-events-auto mt-5 md:mt-8 max-w-[26rem]">
                            <div className="flex flex-wrap items-center gap-x-7 gap-y-3">
                                {canLand(id) && !no3D && <button onClick={() => actions.landOn(id)} className={primaryBtn}>{t(SURFACES[id].kind === 'rock' ? 'landOn' : 'landClouds', lang)}<ArrowRight className="w-5 h-5" /></button>}
                                <button onClick={() => setMore(m => !m)} aria-expanded={more} className={`h-11 ${quiet}`}>{t(more ? 'less' : 'more', lang)}</button>
                            </div>
                            {!more && <MoonRow id={id} lang={lang} />}
                            {more && <div className="mt-5"><Details id={id} lang={lang} /></div>}
                        </div>
                    )}
                </section>
            </div>

            <footer className="pb-3 md:pb-6"><Picker lang={lang} /></footer>

            {news && <SkyFeed onClose={() => setNews(false)} closeIcon={<X className="w-5 h-5" />} />}
        </div>
    );
}
