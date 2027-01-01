"use client";

/** The date and time shown on the site, in the lower right corner, and the controls to speed time up */
import { useEffect, useRef, useState } from 'react';
import { FastForward, Pause, Play, Rewind } from 'lucide-react';
import { TIME_RATES, useAppStore } from '@/lib/store';
import type { Lang } from '@/lib/store';
import { dateToDays, daysToDate } from '@/lib/kepler';
import { RATE_NAMES } from '@/lib/bodies';
import { t } from '@/lib/i18n';
import { focusRing } from './SiteNav';

const p2 = (n: number) => String(n).padStart(2, '0');
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const fullDate = (d: Date, lang: Lang) => lang === 'mn' ? `${d.getFullYear()} оны ${d.getMonth() + 1} сарын ${d.getDate()}` : `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;

/** a few updates a second is plenty for a clock */
function useDisplayTime() {
    const [time, setTime] = useState<number | null>(null);
    useEffect(() => {
        const tick = () => setTime(useAppStore.getState().time);
        tick();
        const id = setInterval(tick, 250);
        return () => clearInterval(id);
    }, []);
    return time;
}

export function LiveClock({ lang, plain, onOpen }: { lang: Lang; /** only show the time */ plain?: boolean; onOpen?: () => void }) {
    const time = useDisplayTime(), rateIndex = useAppStore(s => s.rateIndex), isPlaying = useAppStore(s => s.isPlaying), actions = useAppStore(s => s.actions);
    const [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!open) return;
        const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
        const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
        window.addEventListener('pointerdown', away); window.addEventListener('keydown', esc);
        return () => { window.removeEventListener('pointerdown', away); window.removeEventListener('keydown', esc); };
    }, [open]);
    if (time === null) return null;
    const d = daysToDate(time), live = isPlaying && rateIndex === 1 && Math.abs(time - dateToDays(Date.now())) < 60 / 86400;
    const rate = `${rateIndex < 0 ? `${t('backwards', lang)}, ` : ''}${RATE_NAMES[Math.abs(rateIndex) - 1][lang]}`;
    const round = `w-11 h-11 rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 transition-colors ${focusRing}`;
    const dot = <span className={`w-1.5 h-1.5 shrink-0 rounded-full ${live ? 'bg-[#7fe3a4] live-dot' : 'bg-white/40'}`} />, hm = `${p2(d.getHours())}:${p2(d.getMinutes())}`, note = live ? t('live', lang) : !isPlaying ? t('paused', lang) : rate;
    // the opening screen: one quiet line along the bottom edge
    if (plain) return <div className="flex items-center justify-between gap-4 pt-3 border-t border-white/15 text-[13px] md:text-[15px] text-white/75"><span className="flex items-center gap-2.5">{dot}<span className="hidden md:inline">{t('liveLine', lang)}</span><span className="md:hidden">{t('live', lang)}</span></span><span className="text-white tabular-nums whitespace-nowrap">{fullDate(d, lang)}, {hm}</span></div>;
    const face = <>
        <span className="hidden md:block brand text-[40px] leading-[.9] tabular-nums">{hm}</span>
        <span className="hidden md:block mt-2 text-[14px] leading-tight text-white/85 tabular-nums whitespace-nowrap">{fullDate(d, lang)}</span>
        <span className="hidden md:flex mt-1.5 items-center justify-end gap-2 text-[13px] leading-tight text-white/60 whitespace-nowrap">{dot}{note}</span>
        <span className="md:hidden flex items-center justify-center gap-2 text-[13px] text-white/80 tabular-nums">{dot}{fullDate(d, lang)}, {hm}{live ? '' : `, ${note}`}</span>
    </>;
    return (
        <div ref={box} className="relative pointer-events-auto">
            <button onClick={() => { if (!open) onOpen?.(); setOpen(!open); }} aria-expanded={open} aria-label={`${t('time', lang)}, ${fullDate(d, lang)}`} className={`block text-right rounded ${focusRing}`}>{face}</button>
            {open && (
                <div className="ui-in fixed inset-x-5 bottom-28 md:absolute md:inset-x-auto md:right-0 md:bottom-full md:mb-5 md:w-[19rem] z-30 rounded-2xl bg-[#0c0e12] border border-white/10 p-5">
                    <p className="font-title font-light text-[22px] leading-tight text-white tabular-nums">{fullDate(d, lang)}</p>
                    <p className="mt-1 text-[15px] text-white/65 tabular-nums">{p2(d.getHours())}:{p2(d.getMinutes())}:{p2(d.getSeconds())}</p>
                    <div className="mt-5 flex items-center justify-center gap-3">
                        <button className={round} onClick={actions.slower} aria-label={t('slower', lang)}><Rewind className="w-5 h-5" /></button>
                        <button className={`w-14 h-14 rounded-full flex items-center justify-center bg-white/10 text-white hover:bg-white/20 transition-colors ${focusRing}`} onClick={actions.togglePlay} aria-label={t(isPlaying ? 'pause' : 'play', lang)}>{isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}</button>
                        <button className={round} onClick={actions.faster} aria-label={t('faster', lang)}><FastForward className="w-5 h-5" /></button>
                    </div>
                    <input type="range" min={-TIME_RATES.length} max={TIME_RATES.length} step={1} value={rateIndex} aria-label={t('rate', lang)} onChange={e => { const v = Number(e.target.value); actions.setRateIndex(v === 0 ? (rateIndex > 0 ? -1 : 1) : v); }} className="mt-5 w-full accent-[var(--accent)]" />
                    <p className="mt-1 text-center text-[15px] text-white/80">{!isPlaying ? t('paused', lang) : rate}</p>
                    {!live && <button onClick={actions.goLive} className={`mt-4 w-full h-11 rounded-full border border-white/20 text-[15px] text-white hover:bg-white/10 transition-colors ${focusRing}`}>{t('backLive', lang)}</button>}
                </div>
            )}
        </div>
    );
}
