"use client";

import { ArrowUpRight, X } from 'lucide-react';
import { CLUSTER_LY, FIGURES } from '@/lib/mongolSky';
import { focusRing } from '@/components/ui/SiteNav';
import type { Lang } from '@/lib/store';

const T = {
    legend: { mn: 'Домог', en: 'The legend' }, science: { mn: 'Шинжлэх ухаан', en: 'The science' },
    how: { mn: 'Хэр хол вэ', en: 'How far away' }, ly: { mn: 'гэрлийн жил', en: 'light-years' },
    sources: { mn: 'Эх сурвалж', en: 'Sources' }, close: { mn: 'Хаах', en: 'Close' },
} as const;
/** Width of the panel on a wide screen, and its share of the height on a phone */
export const PANEL_W = 440, PANEL_H = 0.5;
export const sheet = 'ui-in absolute z-10 pointer-events-auto inset-x-0 bottom-0 h-[50dvh] md:h-auto md:inset-y-0 md:left-auto md:right-0 md:w-[440px] overflow-y-auto bg-[#05070b]/[.86] backdrop-blur-xl border-t md:border-t-0 md:border-l border-white/10 px-5 md:px-9 pt-5 md:pt-9 pb-8';

/** A Mongolian constellation: its legend, its science, its distances */
export function Story({ f, lang, where, onClose }: { f: typeof FIGURES[number]; lang: Lang; where: string; onClose: () => void }) {
    const far = f.stars.filter(s => s.ly);
    return (
        <article className={sheet}>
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
