"use client";

import { CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { ArrowUpRight, X } from 'lucide-react';
import { CLUSTER_LY, FIGURES } from '@/lib/mongolSky';
import { altAz, compass, OBSERVER } from '@/lib/events';
import { dateToDays } from '@/lib/kepler';
import { canDraw3D } from '@/lib/webgl';
import { focusRing, SiteHeader, useLang } from '@/components/ui/SiteNav';
import type { Aim } from './SkyScene';
import type { Lang } from '@/lib/store';
import { altitude, azimuth, equatorial, skyMatrix } from '@/lib/horizon';
import { Vector3 } from 'three';

const SkyScene = dynamic(() => import('./SkyScene'), { ssr: false, loading: () => <div className="absolute inset-0 bg-black" /> });

/** Same numbers as in SkyScene, which loads separately */
const PANEL_W = 460, PANEL_H = 0.52;
const DAY = 86_400_000, OFF = OBSERVER.utcOffsetH * 3_600_000;
const HOURS = 14, START = 18;      // the slider runs from 18:00 to 08:00, Ulaanbaatar time

const T = {
    title: { mn: 'Монгол тэнгэр', en: 'The Mongolian sky' },
    line: { mn: 'Улаанбаатарын дээрх тэнгэр. Оддын монгол нэр дээр дарж домгийг нь уншаарай.', en: 'The sky over Ulaanbaatar. Choose a star name to read its legend.' },
    legend: { mn: 'Домог', en: 'The legend' }, science: { mn: 'Шинжлэх ухаан', en: 'The science' },
    how: { mn: 'Хэр хол вэ', en: 'How far away' }, ly: { mn: 'гэрлийн жил', en: 'light-years' }, about: { mn: 'орчим', en: 'about' },
    sources: { mn: 'Эх сурвалж', en: 'Sources' }, close: { mn: 'Хаах', en: 'Close' }, time: { mn: 'Шөнийн цаг', en: 'Time of night' }, now: { mn: 'Одоо', en: 'Now' },
    no3D: { mn: 'Энэ төхөөрөмж 3D тэнгэрийг харуулах боломжгүй. Домгуудыг доороос уншаарай.', en: 'This device cannot draw the 3D sky. You can still read the legends below.' },
    low: { mn: 'Энэ цагт тэнгэрийн хаяаны доор байна.', en: 'Below the horizon at this hour.' },
    day: { mn: 'Гэгээтэй тул од харагдахгүй.', en: 'Too bright for stars.' },
} as const;

function place(id: string, t: number) {
    const f = FIGURES.find(x => x.id === id)!, c = new Vector3();
    (f.centre ?? f.stars.map((_, i) => i)).forEach(i => c.add(equatorial(f.stars[i].ra, f.stars[i].dec)));
    c.normalize().applyMatrix4(skyMatrix(t));
    return { alt: altitude(c), az: azimuth(c) };
}

export default function SkyPage() {
    const [lang, toggle, ready] = useLang();
    const [selected, setSelected] = useState<string | null>(null);
    const [flat, setFlat] = useState(false);
    const [evening, setEvening] = useState(0);         // ms UTC of 18:00 local
    const [hour, setHour] = useState(3);               // hours after 18:00
    const time = useRef(dateToDays(Date.now()));
    const aim = useRef<Aim>({ az: 170, alt: 24, fov: 72 });
    const goal = useRef<Aim | null>(null);

    const nowHour = useCallback(() => {
        const local = Date.now() + OFF, midnight = Math.floor(local / DAY) * DAY, h = (local - midnight) / 3_600_000;
        const base = h < 8 ? midnight - DAY : midnight;
        return { evening: base + START * 3_600_000 - OFF, hour: h < 8 ? h + 24 - START : h - START };
    }, []);

    // Opens on the sky as it is now; in daytime, on this evening at nine
    useEffect(() => {
        const n = nowHour();
        setEvening(n.evening);
        setHour(n.hour < 0 || altAz('sun', dateToDays(n.evening + n.hour * 3_600_000)).alt > -8 ? 3 : n.hour);
        setFlat(!canDraw3D());
        const f = new URLSearchParams(window.location.search).get('f');
        if (f && FIGURES.some(x => x.id === f)) setTimeout(() => pickRef.current(f), 60);
    }, [nowHour]);

    const t = evening ? dateToDays(evening + hour * 3_600_000) : dateToDays(Date.now());
    time.current = t;

    const pick = useCallback((id: string) => {
        const f = FIGURES.find(x => x.id === id)!;
        // If it is not up yet, move to the darkest hour when it stands highest
        let h = hour;
        if (place(id, dateToDays(evening + h * 3_600_000)).alt < 18 || altAz('sun', dateToDays(evening + h * 3_600_000)).alt > -10) {
            let best = -90;
            for (let x = 0; x <= HOURS; x += 0.25) {
                const tt = dateToDays(evening + x * 3_600_000), a = place(id, tt).alt;
                if (altAz('sun', tt).alt < -10 && a > best) { best = a; h = x; }
            }
            setHour(h);
        }
        const p = place(id, dateToDays(evening + h * 3_600_000));
        // fov is vertical: widen it so the figure also fits across a narrow screen
        const W = window.innerWidth, H = window.innerHeight, phone = W < 768;
        const free = phone ? Math.min(W / H, 1 - PANEL_H - 0.12) : Math.min((W - PANEL_W) / H, 0.72);
        goal.current = { az: p.az, alt: p.alt, fov: Math.min(84, f.fov / free * (phone ? 1.12 : 0.98)) };
        setSelected(id);
    }, [evening, hour]);
    const pickRef = useRef(pick);
    pickRef.current = pick;
    const onPick = useCallback((id: string) => pickRef.current(id), []);

    useEffect(() => {
        const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setSelected(null); };
        window.addEventListener('keydown', esc);
        return () => window.removeEventListener('keydown', esc);
    }, []);

    const f = FIGURES.find(x => x.id === selected);
    const local = evening ? new Date(evening + hour * 3_600_000 + OFF) : null;
    const hm = local ? `${String(local.getUTCHours()).padStart(2, '0')}:${String(local.getUTCMinutes()).padStart(2, '0')}` : '';
    const where = useMemo(() => {
        if (!f || !evening) return '';
        const p = place(f.id, t);
        if (altAz('sun', t).alt > -6) return T.day[lang];
        if (p.alt < 1) return T.low[lang];
        const alt = Math.round(p.alt), dir = compass(p.az)[lang];
        return lang === 'mn' ? `${hm} цагт ${dir} зүгт, тэнгэрийн хаяанаас ${alt}° дээр` : `At ${hm}: ${dir}, ${alt}° above the horizon`;
    }, [f, evening, t, lang, hm]);

    if (!ready) return <main className="w-full h-[100dvh] bg-black" />;
    return (
        <main className="relative w-full h-[100dvh] overflow-hidden bg-black text-white" style={{ '--accent': '#f3c98a' } as CSSProperties}>
            {!flat && <SkyScene time={time} aim={aim} goal={goal} selected={selected} lang={lang} onPick={onPick} />}
            <div className="absolute inset-x-0 top-0 h-32 pointer-events-none" style={{ background: 'linear-gradient(180deg, rgba(3,4,8,.7), transparent)' }} />
            <div className="absolute inset-0 flex flex-col pointer-events-none">
                <SiteHeader lang={lang} toggle={toggle} here="/sky" />
                <div className="flex-1 min-h-0 flex flex-col justify-end md:flex-row md:justify-end md:items-stretch">
                    {f && <Story key={f.id + lang} f={f} lang={lang} where={flat ? '' : where} onClose={() => { setSelected(null); goal.current = null; }} />}
                    {!f && (
                        <div className="ui-in px-5 md:px-12 pb-4 md:self-end md:mr-auto">
                            <h1 className="font-title font-extralight tracking-[-0.03em] leading-[1.04] text-[clamp(2.5rem,5.6vw,5rem)]">{T.title[lang]}</h1>
                            <p className="mt-3 text-[17px] md:text-[19px] leading-relaxed text-white/85 max-w-[30rem]">{flat ? T.no3D[lang] : T.line[lang]}</p>
                        </div>
                    )}
                </div>
                <footer className="pointer-events-auto bg-[#05070b]/90 border-t border-white/10 px-5 md:px-12 py-3 md:py-4 flex flex-col md:flex-row md:items-center gap-3 md:gap-10">
                    <nav className="flex gap-6 overflow-x-auto no-bar" aria-label={T.title[lang]}>
                        {FIGURES.map(x => <button key={x.id} onClick={() => pick(x.id)} aria-pressed={selected === x.id} className={`h-11 shrink-0 text-[16px] border-b-2 transition-colors duration-300 ${focusRing} ${selected === x.id ? 'text-white border-[var(--accent)]' : 'text-white/70 border-transparent hover:text-white'}`}>{x.name[lang]}</button>)}
                    </nav>
                    {!flat && <div className="flex-1 flex items-center gap-4 min-w-0">
                        <input type="range" min={0} max={HOURS} step={1 / 12} value={Math.min(HOURS, Math.max(0, hour))} aria-label={T.time[lang]} aria-valuetext={hm} onChange={e => setHour(Number(e.target.value))} className="flex-1 min-w-0 accent-[var(--accent)]" />
                        <span className="w-12 text-[16px] tabular-nums">{hm}</span>
                        <button onClick={() => { const n = nowHour(); setEvening(n.evening); setHour(n.hour); }} className={`h-11 text-[15px] text-white/75 hover:text-white ${focusRing}`}>{T.now[lang]}</button>
                    </div>}
                </footer>
            </div>
        </main>
    );
}

function Story({ f, lang, where, onClose }: { f: typeof FIGURES[number]; lang: Lang; where: string; onClose: () => void }) {
    const far = f.stars.filter(s => s.ly);
    return (
        <article className="ui-in pointer-events-auto max-h-[62dvh] h-[46dvh] md:h-auto md:max-h-none md:mt-5 md:w-[460px] overflow-y-auto bg-[#05070b]/90 border-t md:border-l border-white/10 md:rounded-tl-2xl px-5 md:px-8 pt-5 md:pt-7 pb-8">
            <div className="flex items-start justify-between gap-6">
                <div>
                    <h1 className="font-title font-light tracking-[-0.02em] text-[clamp(1.9rem,3.4vw,3rem)] leading-tight">{f.name[lang]}</h1>
                    <p className="mt-1 text-[15px] text-white/70">{f.western[lang]}{where && <span className="block">{where}</span>}</p>
                </div>
                <button onClick={onClose} aria-label={T.close[lang]} className={`-mr-2 -mt-1 w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 ${focusRing}`}><X className="w-5 h-5" /></button>
            </div>
            <div className="mt-6 space-y-7">
                <section><h2 className="text-[15px] text-[var(--accent)] mb-2">{T.legend[lang]}</h2><p className="text-[16px] leading-[1.65] text-white/90">{f.legend[lang]}</p></section>
                <section><h2 className="text-[15px] text-[#9cc7ff] mb-2">{T.science[lang]}</h2><p className="text-[16px] leading-[1.65] text-white/90">{f.science[lang]}</p></section>
                <section>
                    <h2 className="text-[15px] text-white/70 mb-2">{T.how[lang]}, {T.ly[lang]}</h2>
                    <dl className="text-[15px]">
                        {CLUSTER_LY[f.id] && <div className="flex justify-between py-1 border-b border-white/10"><dt>{f.name[lang]}</dt><dd className="tabular-nums">{CLUSTER_LY[f.id]}</dd></div>}
                        {far.map(s => <div key={s.name} className="flex justify-between gap-3 py-1 border-b border-white/10"><dt>{s.name}</dt><dd className="tabular-nums text-white/85">{s.about ? '≈ ' : ''}{s.ly}</dd></div>)}
                    </dl>
                    <h2 className="text-[15px] text-white/70 mt-5 mb-1">{T.sources[lang]}</h2>
                    <ul className="space-y-1.5">{f.source.map(s => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer" className="text-[13px] leading-snug text-white/75 hover:text-white underline underline-offset-2 decoration-white/30">{s.title}<ArrowUpRight className="inline w-3.5 h-3.5 ml-0.5" /></a></li>)}</ul>
                </section>
            </div>
        </article>
    );
}
