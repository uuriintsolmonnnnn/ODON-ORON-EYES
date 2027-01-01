"use client";

import { useEffect, useState } from 'react';
import { ArrowDown, ChevronLeft } from 'lucide-react';
import { Vector3 } from 'three';
import { GROUPS, look, Mover, Now, nowAt, Pass, passes, Sat } from '@/lib/satellites';
import { earthKm, track, World } from '@/lib/worlds';
import { SOLAR_SYSTEM_DATA } from '@/lib/data';
import { compass, NAMES, OBSERVER } from '@/lib/events';
import { fmtLocalDate } from '@/lib/i18n';
import { groupDigits } from '@/lib/bodies';
import { focusRing } from '@/components/ui/SiteNav';
import { kindOf, NASA } from '@/lib/craft';
import { MOON_FILE } from '@/lib/moonFiles';
import type { Lang } from '@/lib/store';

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
    moons: { mn: 'Дагуулууд', en: 'Moons' }, crafts: { mn: 'Сансрын хөлгүүд', en: 'Spacecraft' }, step: { mn: 'Буух', en: 'Land' },
    onMoon: { mn: 'Саран дээр буух', en: 'Land on the Moon' },
    onPlanet: { mn: 'Энэ гариг дээр буух', en: 'Land on this planet' }, onClouds: { mn: 'Энэ гаригийн үүл рүү унах', en: 'Fall into its clouds' },
    ub: { mn: 'Улаанбаатар', en: 'Ulaanbaatar' }, rate: { mn: 'Хугацааны хурд', en: 'Speed of time' }, now: { mn: 'Бодит цаг', en: 'Real time' },
} as const;
const hm = (d: Date) => { const l = new Date(d.getTime() + OBSERVER.utcOffsetH * 3_600_000); return `${String(l.getUTCHours()).padStart(2, '0')}:${String(l.getUTCMinutes()).padStart(2, '0')}`; };

/** A moon or a spacecraft of another planet */
export function FarCard({ s, world, lang, clock, onBack, onLand }: { s: Mover; world: World; lang: Lang; clock: { current: number }; onBack: () => void; onLand?: (moon: string) => void }) {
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
        <article className="ui-in text-white">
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

export function Card({ s, lang, clock, onBack }: { s: Sat; lang: Lang; clock: { current: number }; onBack: () => void }) {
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
        <article className="ui-in text-white">
            <button onClick={onBack} className={`-ml-1 mb-3 h-9 flex items-center gap-1 text-[15px] text-white/75 hover:text-white ${focusRing}`}><ChevronLeft className="w-4 h-4" />{NAMES.earth[lang]}</button>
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
