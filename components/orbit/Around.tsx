"use client";

/** Under a planet's name: what circles it right now. Choosing one flies there. */
import { useState } from 'react';
import { Search } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import type { Lang } from '@/lib/store';
import { hasOrbit, SAT_GROUPS, useOrbit } from '@/lib/orbit';
import { GROUPS, Mover } from '@/lib/satellites';
import { MOON_FILE } from '@/lib/moonFiles';
import { NAMES } from '@/lib/events';
import { groupDigits } from '@/lib/bodies';
import { focusRing } from '@/components/ui/SiteNav';

const T = {
    loading: { mn: 'Байршлыг нь авч байна…', en: 'Fetching their positions…' },
    failed: { mn: 'Байршлын мэдээлэл ирсэнгүй.', en: 'The positions did not arrive.' }, retry: { mn: 'Дахин оролдох', en: 'Try again' },
    none: { mn: 'Энэ гаригт сар байхгүй. Одоогоор тойрч байгаа хөлөг ч алга.', en: 'It has no moons, and no spacecraft circles it at the moment.' },
    moons: { mn: 'Сарны зам', en: 'Paths of moons' }, craft: { mn: 'Хөлгийн зам', en: 'Paths of spacecraft' },
    find: { mn: 'Нэрээр хайх', en: 'Find by name' }, nothing: { mn: 'Ийм нэртэй сар алга.', en: 'No moon by that name.' },
};
const chip = `h-10 shrink-0 pl-1.5 pr-4 rounded-full border border-white/15 bg-white/[0.04] hover:bg-white/[0.12] hover:border-white/40 text-[15px] text-white/90 flex items-center gap-2.5 transition-colors duration-300 ${focusRing}`;
const ball = (url: string, size: string, bright?: string) => <span className="w-7 h-7 rounded-full shrink-0" style={{ backgroundImage: `radial-gradient(circle at 34% 34%, transparent 35%, rgba(0,0,0,.7) 95%), url(${url})`, backgroundSize: `cover, ${size}`, filter: bright }} />;
const dot = (c: string) => <span className="w-7 flex justify-center"><span className="w-2.5 h-2.5 rounded-full" style={{ background: c }} /></span>;

export function Around({ id, lang }: { id: string; lang: Lang }) {
    const { movers, failed, group, setGroup, load, minor, wide, setWide } = useOrbit(), { setOrbiter, selectObject } = useAppStore(s => s.actions), [find, setFind] = useState('');
    if (id === 'sun') return null;
    if (!hasOrbit(id)) return <p className="mt-6 text-[15px] text-white/65">{T.none[lang]}</p>;
    const earth = id === 'earth', list = group ? movers?.filter(m => m.group === group) : null, large = movers?.filter(m => m.group === 'moon') ?? [], crafts = earth || movers?.some(m => m.group === 'craft'), total = large.length + minor.length;
    const word = find.trim().toLowerCase(), all: Mover[] = wide ? [...large, ...minor].filter(m => !word || m.name.mn.toLowerCase().includes(word) || m.name.en.toLowerCase().includes(word)) : [];
    return (
        <div className="mt-6 md:mt-8 max-w-full">
            <div className="mb-3 min-h-5 text-[14px] text-white/65 flex flex-wrap items-center gap-x-5 gap-y-1">
                {failed ? <span>{T.failed[lang]}<button onClick={() => load(id)} className={`ml-3 underline underline-offset-4 text-white ${focusRing}`}>{T.retry[lang]}</button></span> : !movers ? T.loading[lang] : <>
                    {(earth || large.length > 0) && <span className="flex items-center gap-2"><span className="w-5 h-[2px] rounded bg-[#8fb4ff]" />{T.moons[lang]}</span>}
                    {crafts && <span className="flex items-center gap-2"><span className="w-5 h-[2px] rounded bg-[#ffa163]" />{T.craft[lang]}</span>}
                </>}
            </div>
            {!wide && <div className="flex md:flex-wrap gap-2 -mx-5 px-5 md:mx-0 md:px-0 overflow-x-auto no-bar">
                {earth && <button onClick={() => selectObject('moon')} className={chip}>{ball('/textures/moon.jpg', '200% 100%')}{NAMES.moon[lang]}</button>}
                {earth ? movers && SAT_GROUPS.map(g => {
                    const n = movers.filter(m => m.group === g); if (!n.length) return null;
                    return <button key={g} aria-pressed={group === g} onClick={() => n.length === 1 ? setOrbiter(n[0].id) : setGroup(group === g ? null : g)} className={`${chip} ${group === g ? '!bg-white !text-black' : ''}`}>{dot(GROUPS[g].color)}{GROUPS[g].name[lang]}{n.length > 1 && <span className="opacity-60 tabular-nums">{n.length}</span>}</button>;
                }) : movers?.map(m => <button key={m.id} onClick={() => setOrbiter(m.id)} className={chip}>{m.group === 'moon' && MOON_FILE[m.id] ? ball(`/textures/moons/${MOON_FILE[m.id]}.webp`, '200% 100%', id === 'mars' ? 'brightness(3)' : undefined) : dot(GROUPS.craft.color)}{m.name[lang]}</button>)}
            </div>}
            {!earth && minor.length > 0 && <button onClick={() => { setWide(!wide); setFind(''); }} aria-expanded={wide} className={`${chip} ${wide ? '' : 'mt-2'} !border-[#8fb4ff]/60 !pl-4`}>{wide ? (lang === 'mn' ? 'Ойртох' : 'Move closer') : lang === 'mn' ? `Бүх ${total} сарыг харах` : `See all ${total} moons`}</button>}
            {wide && (
                <div className="mt-4">
                    <label className="flex items-center gap-3 h-11 border-b border-white/25 focus-within:border-white transition-colors"><Search className="w-4 h-4 text-white/60" /><input value={find} onChange={e => setFind(e.target.value)} placeholder={T.find[lang]} aria-label={T.find[lang]} className="flex-1 min-w-0 bg-transparent text-[16px] text-white placeholder:text-white/45 outline-none" /><span className="text-[14px] text-white/55 tabular-nums">{all.length}</span></label>
                    {all.length ? <ul className="max-h-[17dvh] md:max-h-[34dvh] overflow-y-auto">{all.map(m => <li key={m.id}><button onClick={() => setOrbiter(m.id)} className={`w-full py-2 pr-2 flex justify-between gap-4 text-left text-[15px] text-white/85 hover:text-white ${focusRing}`}><span>{m.name[lang]}</span><span className="text-white/50 tabular-nums">{!m.minor || m.minor.known ? `${groupDigits(m.size!)} ${lang === 'mn' ? 'км' : 'km'}` : ''}</span></button></li>)}</ul> : <p className="py-3 text-[15px] text-white/65">{T.nothing[lang]}</p>}
                    {id === 'saturn' && !word && !minor.some(m => m.name.en === 'S/2009 S 1') && <p className="pt-3 text-[13px] leading-relaxed text-white/55">{lang === 'mn' ? 'Мэдэгдсэн 293 сарны нэг S/2009 S 1-ийн тойрог замыг NASA/JPL нийтлээгүй тул энд алга.' : 'One of the 293 known moons, S/2009 S 1, is missing here because NASA/JPL has not published its orbit.'}</p>}
                </div>
            )}
            {list && <ul className="mt-3 max-h-[22dvh] overflow-y-auto border-t border-white/10">{list.map(m => <li key={m.id}><button onClick={() => setOrbiter(m.id)} className={`w-full py-2 text-left text-[15px] text-white/80 hover:text-white ${focusRing}`}>{m.name[lang]}</button></li>)}</ul>}
        </div>
    );
}
