"use client";

/** Under a planet's name: what circles it right now. Choosing one flies there. */
import { useAppStore } from '@/lib/store';
import type { Lang } from '@/lib/store';
import { hasOrbit, SAT_GROUPS, useOrbit } from '@/lib/orbit';
import { GROUPS } from '@/lib/satellites';
import { MOON_FILE } from '@/lib/moonFiles';
import { NAMES } from '@/lib/events';
import { focusRing } from '@/components/ui/SiteNav';

const T = {
    now: { mn: 'Яг одоо эргэн тойронд нь', en: 'Around it right now' }, loading: { mn: 'Байршлыг нь авч байна…', en: 'Fetching their positions…' },
    failed: { mn: 'Дагуулуудын байршил ирсэнгүй.', en: 'The positions did not arrive.' }, retry: { mn: 'Дахин оролдох', en: 'Try again' }, all: { mn: 'Бүгдийг харах', en: 'Show all' },
    none: { mn: 'Дагуулгүй, одоо тойрч байгаа хөлөг ч алга.', en: 'It has no moons, and no spacecraft circles it at the moment.' },
};
const chip = `h-10 shrink-0 pl-1.5 pr-4 rounded-full border border-white/15 bg-white/[0.04] hover:bg-white/[0.12] hover:border-white/40 text-[15px] text-white/90 flex items-center gap-2.5 transition-colors duration-300 ${focusRing}`;
const ball = (url: string, size: string, bright?: string) => <span className="w-7 h-7 rounded-full shrink-0" style={{ backgroundImage: `radial-gradient(circle at 34% 34%, transparent 35%, rgba(0,0,0,.7) 95%), url(${url})`, backgroundSize: `cover, ${size}`, filter: bright }} />;

export function Around({ id, lang }: { id: string; lang: Lang }) {
    const { movers, failed, group, setGroup, load } = useOrbit(), { setOrbiter, selectObject } = useAppStore(s => s.actions);
    if (id === 'sun') return null;
    if (!hasOrbit(id)) return <p className="mt-6 text-[15px] text-white/65">{T.none[lang]}</p>;
    const earth = id === 'earth', list = group ? movers?.filter(m => m.group === group) : null;
    return (
        <div className="mt-6 md:mt-9 max-w-full">
            <p className="text-[14px] text-white/60 mb-3">{failed ? T.failed[lang] : movers ? T.now[lang] : T.loading[lang]}{failed && <button onClick={() => load(id)} className={`ml-3 underline underline-offset-4 text-white ${focusRing}`}>{T.retry[lang]}</button>}</p>
            <div className="flex md:flex-wrap gap-2 -mx-5 px-5 md:mx-0 md:px-0 overflow-x-auto no-bar">
                {earth && <button onClick={() => selectObject('moon')} className={chip}>{ball('/textures/moon.jpg', '200% 100%')}{NAMES.moon[lang]}</button>}
                {earth ? movers && SAT_GROUPS.map(g => {
                    const n = movers.filter(m => m.group === g); if (!n.length) return null;
                    return <button key={g} aria-pressed={group === g} onClick={() => n.length === 1 ? setOrbiter(n[0].id) : setGroup(group === g ? null : g)} className={`${chip} ${group === g ? '!bg-white !text-black' : ''}`}><span className="w-7 flex justify-center"><span className="w-2.5 h-2.5 rounded-full" style={{ background: GROUPS[g].color }} /></span>{GROUPS[g].name[lang]}{n.length > 1 && <span className="opacity-60 tabular-nums">{n.length}</span>}</button>;
                }) : movers?.map(m => <button key={m.id} onClick={() => setOrbiter(m.id)} className={chip}>{m.group === 'moon' && MOON_FILE[m.id] ? ball(`/textures/moons/${MOON_FILE[m.id]}.webp`, '200% 100%', id === 'mars' ? 'brightness(3)' : undefined) : <span className="w-7 flex justify-center"><span className="w-2.5 h-2.5 rounded-full" style={{ background: GROUPS.craft.color }} /></span>}{m.name[lang]}</button>)}
            </div>
            {list && <ul className="mt-3 max-h-[22dvh] overflow-y-auto border-t border-white/10">{list.map(m => <li key={m.id}><button onClick={() => setOrbiter(m.id)} className={`w-full py-2 text-left text-[15px] text-white/80 hover:text-white ${focusRing}`}>{m.name[lang]}</button></li>)}</ul>}
        </div>
    );
}
