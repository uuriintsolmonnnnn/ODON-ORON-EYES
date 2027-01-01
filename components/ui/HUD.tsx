"use client";

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, X } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { BODY_ORDER, SOLAR_SYSTEM_DATA } from '@/lib/data';
import { getPositions } from '@/lib/ephemeris';
import { AU_SCALE, KM_PER_AU } from '@/lib/kepler';
import { NAMES } from '@/lib/events';
import { BODIES, groupDigits } from '@/lib/bodies';
import { Around } from '@/components/orbit/Around';
import { Card, FarCard, MinorCard } from '@/components/orbit/Cards';
import { orbitClock, useOrbit } from '@/lib/orbit';
import { WORLDS } from '@/lib/worlds';
import type { Sat } from '@/lib/satellites';
import { canLand, SURFACES } from '@/lib/surface';
import { t } from '@/lib/i18n';
import { rememberLang } from '@/lib/lang';
import type { Lang } from '@/lib/store';
import { SkyFeed } from './SkyFeed';
import { LiveClock } from './LiveClock';
import { Brand, MenuLinks } from './SiteNav';
import { FACTS, FACT_LABELS } from '@/lib/facts';

const focus = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]';
export const primaryBtn = `inline-flex items-center justify-center gap-3 h-14 px-7 rounded-full bg-[var(--accent)] text-[#0c0d10] text-[17px] font-semibold transition-[filter,transform,background-color] duration-300 hover:brightness-110 active:scale-[.98] ${focus}`;
const quiet = `text-[15px] text-white/75 hover:text-white transition-colors duration-300 ${focus}`;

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
                    const on = selected === id, d = DISC[id] ?? 14, src = SOLAR_SYSTEM_DATA[id].textureUrl;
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
                <button onClick={() => actions.setCameraMode('LANDING')} className={`h-9 ${quiet} ${id === 'sun' || no3D ? 'hidden' : ''}`}>{t('closeUp', lang)}</button>
            </div>
        </div>
    );
}

/* ---------------- The main screen ---------------- */

export function HUD() {
    const cameraMode = useAppStore(s => s.cameraMode);
    const id = useAppStore(s => s.selectedObject);
    const skyTargets = useAppStore(s => s.skyTargets);
    const lang = useAppStore(s => s.lang);
    const actions = useAppStore(s => s.actions);
    const [more, setMore] = useState(false);
    const news = useAppStore(s => s.newsOpen), setNews = actions.setNewsOpen;
    useEffect(() => setMore(false), [id]);
    const no3D = useAppStore(s => s.no3D);
    const other = lang === 'mn' ? 'en' : 'mn';

    const orbiter = useAppStore(s => s.orbiter), movers = useOrbit(s => s.movers), minor = useOrbit(s => s.minor), wide = useOrbit(s => s.wide), setDive = useOrbit(s => s.setDive);
    const mover = orbiter ? movers?.find(m => m.id === orbiter) ?? minor.find(m => m.id === orbiter) ?? null : null;
    const landOnMoon = (moon: string) => { setDive(true); setTimeout(() => { actions.landOn(moon, { direct: true }); setDive(false); }, 1350); };

    const sky = cameraMode === 'SKY' && skyTargets;
    const title = sky ? skyTargets.map(x => NAMES[x]?.[lang]).join(', ') : id ? NAMES[id]?.[lang] : t('solarSystem', lang);
    const line = sky ? t('viewFromEarth', lang) : id ? BODIES[id].line[lang] : t(no3D ? 'overviewLineStill' : 'overviewLine', lang);
    // Long names (Тэнгэрийн ван) step down a size so they stay on one or two lines
    const size = (title ?? '').length > 9 ? 'text-[clamp(2.6rem,4.7vw,4.9rem)]' : 'text-[clamp(3.4rem,6.6vw,7rem)]';

    return (
        <div className="absolute inset-0 pointer-events-none z-10 flex flex-col ui-in">
            {/* Soft darkness behind the words only; the planet stays clear */}
            <div className="absolute inset-0 -z-10 hidden md:block" style={{ background: 'linear-gradient(90deg, rgba(3,4,7,.8), rgba(3,4,7,.45) 32%, transparent 54%)' }} />
            {wide && <div className="absolute inset-0 -z-10 hidden md:block" style={{ background: 'linear-gradient(90deg, rgba(3,4,7,.88), rgba(3,4,7,.7) 30%, transparent 50%)' }} />}
            <div className="absolute inset-x-0 bottom-0 h-[62%] md:h-44 -z-10" style={{ background: 'linear-gradient(0deg, rgba(3,4,7,.92), rgba(3,4,7,.6) 45%, transparent)' }} />

            <div className={`md:hidden absolute inset-0 -z-10 bg-[#030407]/80 transition-opacity duration-500 ${more ? 'opacity-100' : 'opacity-0'}`} />

            <header className="relative z-10 flex items-center justify-between gap-4 px-5 md:px-12 pt-4 md:pt-7">
                <button onClick={() => actions.selectObject(null)} className={`pointer-events-auto flex items-center gap-2 md:gap-3 text-white rounded ${focus}`}>
                    <Brand />
                </button>
                <div className="pointer-events-auto flex items-center gap-4 min-[430px]:gap-5 md:gap-8">
                    <MenuLinks lang={lang} here="/?explore" />
                    <button onClick={() => setNews(!news)} aria-expanded={news} className={`h-11 whitespace-nowrap ${quiet}`}><span className="min-[480px]:hidden">{lang === 'mn' ? 'Мэдээ' : 'News'}</span><span className="hidden min-[480px]:inline">{t('skyNews', lang)}</span></button>
                    <button onClick={() => { actions.setLang(other); rememberLang(other); }} className={`h-11 ${quiet}`} aria-label={lang === 'mn' ? 'Switch to English' : 'Монгол хэл рүү шилжих'}>{lang === 'mn' ? 'EN' : 'MN'}</button>
                </div>
            </header>

            <div className="flex-1 min-h-0 flex flex-col justify-end md:justify-center px-5 md:px-12 pb-5 md:pb-0">
                {mover && id && (
                    <section key={mover.id} className="ui-rise pointer-events-auto max-h-full overflow-y-auto no-bar fade-end pb-10 md:w-[25rem] lg:w-[27rem]">
                        {mover.minor ? <MinorCard s={mover} world={WORLDS[id]} lang={lang} clock={orbitClock} onBack={() => actions.setOrbiter(null)} /> : id === 'earth' ? <Card s={mover as Sat} lang={lang} clock={orbitClock} onBack={() => actions.setOrbiter(null)} /> : <FarCard s={mover} world={WORLDS[id]} lang={lang} clock={orbitClock} onBack={() => actions.setOrbiter(null)} onLand={landOnMoon} />}
                    </section>
                )}
                {!mover && <section key={`${title}-${lang}`} className={`ui-rise max-h-full ${more ? 'pointer-events-auto overflow-y-auto no-bar fade-end pb-10' : ''} ${id || sky ? 'md:max-w-[27rem] lg:max-w-[33rem]' : 'w-max max-w-full'} ${news ? 'hidden lg:block' : ''}`}>
                    {(id || sky) && (
                        <button onClick={() => actions.selectObject(null)} className={`pointer-events-auto -ml-1 mb-2 md:mb-4 h-9 flex items-center gap-1 ${quiet}`}><ChevronLeft className="w-4 h-4" />{t('solarSystem', lang)}</button>
                    )}
                    {id || sky
                        ? <h1 className={`carved ${size}`}>{title}</h1>
                        : <h1 className="sunlit">{title.split(' ').map((w, n) => <span key={n} className="block">{w} </span>)}</h1>}
                    {!wide && <p className="mt-3 md:mt-5 text-[17px] md:text-[19px] leading-relaxed text-white/85 max-w-[25rem]">{line}</p>}
                    {id && !sky && (
                        <div className="pointer-events-auto mt-5 md:mt-8 max-w-[26rem]">
                            <div className={`flex-wrap items-center gap-x-7 gap-y-3 ${wide ? 'hidden' : 'flex'}`}>
                                {canLand(id) && !no3D && <button onClick={() => actions.landOn(id)} className={primaryBtn}>{t(SURFACES[id].kind === 'rock' ? 'landOn' : 'landClouds', lang)}<ArrowRight className="w-5 h-5" /></button>}
                                <button onClick={() => setMore(m => !m)} aria-expanded={more} className={`h-11 ${quiet}`}>{t(more ? 'less' : 'more', lang)}</button>
                            </div>
                            {more ? <div className="mt-5"><Details id={id} lang={lang} /></div> : !no3D && <Around id={id} lang={lang} />}
                        </div>
                    )}
                </section>}
            </div>

            <footer className="pb-3 md:pb-6 md:flex md:items-end md:gap-8 md:pr-12">
                <div className="min-w-0 md:flex-1 flex justify-center"><Picker lang={lang} /></div>
                <div className={`max-md:mt-1 shrink-0 max-md:flex max-md:justify-center ${news ? 'hidden' : ''} ${more ? 'max-md:hidden' : ''}`}><LiveClock lang={lang} onOpen={() => setNews(false)} /></div>
            </footer>

            {news && <SkyFeed onClose={() => setNews(false)} closeIcon={<X className="w-5 h-5" />} />}
        </div>
    );
}
