"use client";

import { ReactNode, useEffect, useMemo, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { findEvents, tonight, NAMES, SkyEvent } from '@/lib/events';
import { sceneForEvent } from '@/lib/scenes';
import { POSTS, STICKMAN_CHANNEL } from '@/lib/posts';
import { fmtLocalDate, t } from '@/lib/i18n';
import { SOLAR_SYSTEM_DATA } from '@/lib/data';

type Tab = 'upcoming' | 'stories' | 'tonight';

/** Drop duplicates (e.g. a full Moon that is also listed as an eclipse candidate) and keep the notable ones */
function curate(events: SkyEvent[]) {
    const eclipseDays = new Set(events.filter(e => e.type === 'eclipse').map(e => e.utc.slice(0, 10)));
    return events.filter(e => {
        if ((e.type === 'moon-phase' || e.type === 'supermoon') && eclipseDays.has(e.utc.slice(0, 10))) return false;
        return e.score >= 4;
    });
}

function Dot({ id }: { id: string }) {
    const c = SOLAR_SYSTEM_DATA[id]?.color ?? '#fff';
    return <span className="inline-block w-2 h-2 rounded-full" style={{ background: c }} />;
}

export function SkyFeed({ onClose, closeIcon }: { onClose: () => void; closeIcon: ReactNode }) {
    const lang = useAppStore(s => s.lang);
    const activeStory = useAppStore(s => s.activeStory);
    const actions = useAppStore(s => s.actions);
    const [tab, setTab] = useState<Tab>('upcoming');
    const [events, setEvents] = useState<SkyEvent[] | null>(null);
    const [now, setNow] = useState<number | null>(null);

    // Computed on the client (needs the current date); ~60 days ahead
    useEffect(() => {
        const n = Date.now();
        setNow(n);
        const id = setTimeout(() => setEvents(curate(findEvents(n - 12 * 3_600_000, n + 60 * 86_400_000))), 50);
        return () => clearTimeout(id);
    }, []);

    const tonightList = useMemo(() => (now ? tonight(now) : []), [now]);

    const tabBtn = (k: Tab, label: string) => (
        <button
            key={k}
            onClick={() => setTab(k)}
            aria-pressed={tab === k}
            className={`h-11 border-b-2 -mb-px text-[15px] transition-colors duration-300 ${tab === k ? 'border-[var(--accent)] text-white' : 'border-transparent text-white/60 hover:text-white'}`}
        >
            {label}
        </button>
    );

    return (
        <aside className="ui-in absolute inset-0 md:inset-auto md:right-6 md:top-24 md:bottom-32 md:w-[380px] z-20 flex flex-col">
            <div className="pointer-events-auto flex flex-col min-h-0 flex-1 bg-[#0c0e12]/95 md:border border-white/10 md:rounded-2xl overflow-hidden">
                <div className="px-6 pt-5 flex items-start justify-between">
                    <div>
                        <h2 className="font-title font-light text-[28px] leading-tight text-white">{t('skyNews', lang)}</h2>
                        <p className="mt-1 text-[14px] text-white/60">{t('from', lang)}</p>
                    </div>
                    <button onClick={onClose} aria-label={t('close', lang)} className="-mr-2 w-11 h-11 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 transition-colors">{closeIcon}</button>
                </div>
                <div className="mx-6 mt-3 mb-3 flex gap-6 border-b border-white/10">
                    {tabBtn('upcoming', t('upcoming', lang))}
                    {tabBtn('stories', t('stories', lang))}
                    {tabBtn('tonight', t('tonight', lang))}
                </div>

                {/* Body */}
                <div className="flex-1 min-h-0 overflow-y-auto px-3 pb-3 space-y-1">
                    {tab === 'upcoming' && (events === null
                        ? <p className="text-xs text-white/40 px-2 py-6 text-center">…</p>
                        : events.map(ev => {
                            const active = activeStory === ev.id;
                            return (
                                <button
                                    key={ev.id}
                                    onClick={() => actions.applyScene(sceneForEvent(ev), { storyId: ev.id })}
                                    className={`w-full text-left p-3 rounded-xl border transition-colors
                                        ${active ? 'bg-white/10 border-white/20' : 'border-transparent hover:bg-white/[0.06]'}`}
                                >
                                    <div className="flex items-center justify-between gap-2 mb-1">
                                        <span className="text-[13px] text-[var(--accent)]">{fmtLocalDate(ev.utc, lang)}</span>
                                        <span className="flex gap-1">{ev.bodies.filter(b => b !== 'earth').slice(0, 3).map(b => <Dot key={b} id={b} />)}</span>
                                    </div>
                                    <p className="text-[16px] font-medium text-white leading-snug">
                                        {ev.title[lang]}
                                        {ev.verify && <span className="ml-1 text-[13px] font-normal text-white/60">({t('verify', lang)})</span>}
                                    </p>
                                    <p className="text-[14px] text-white/70 leading-relaxed mt-1 line-clamp-3">{ev.summary[lang]}</p>
                                    {ev.visibility && (
                                        <p className="text-[14px] text-white/85 mt-1.5 tabular-nums">
                                            {ev.visibility.localTime} · {ev.visibility.direction[lang]} · {ev.visibility.altitudeDeg}°
                                        </p>
                                    )}
                                </button>
                            );
                        }))}

                    {tab === 'stories' && (POSTS.length === 0
                        ? <p className="text-xs text-white/40 px-2 py-6 text-center">{t('noStories', lang)}</p>
                        : POSTS.map(p => (
                            <button key={p.id}
                                onClick={() => actions.applyScene(p.scene, { storyId: p.id })}
                                className={`w-full text-left rounded-2xl border overflow-hidden transition-all
                                    ${activeStory === p.id ? 'border-white/30' : 'border-white/5 hover:border-white/20'}`}>
                                {p.image?.[lang] && (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img src={p.image[lang]} alt="" className="w-full aspect-[4/5] object-cover" />
                                )}
                                <div className="p-3 bg-white/[0.03]">
                                    <p className="text-[13px] text-[var(--accent)]">{fmtLocalDate(p.publishedAt, lang)}</p>
                                    <p className="text-[16px] font-medium text-white leading-snug mt-0.5">{p.title[lang]}</p>
                                    <p className="text-[14px] text-white/70 leading-relaxed mt-1 whitespace-pre-line line-clamp-4">{p.body[lang]}</p>
                                    {p.video && (
                                        <a href={p.video.url} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()}
                                            className="inline-flex items-center gap-1.5 mt-2 text-[14px] text-white underline underline-offset-4">
                                            ▶ {p.video.title}
                                        </a>
                                    )}
                                </div>
                            </button>
                        )))}

                    {tab === 'tonight' && (tonightList.length === 0
                        ? <p className="text-xs text-white/40 px-2 py-6 text-center">{t('nothingTonight', lang)}</p>
                        : tonightList.map(({ id, vis }) => (
                            <button key={id}
                                onClick={() => actions.applyScene({ mode: 'SKY', targets: [id] }, { storyId: `tonight-${id}`, play: true })}
                                className="w-full flex items-center gap-3 p-3 rounded-2xl hover:bg-white/[0.06] text-left">
                                <Dot id={id} />
                                <div className="flex-1">
                                    <p className="text-[16px] font-medium text-white">{NAMES[id][lang]}</p>
                                    <p className="text-[14px] text-white/70">{vis.when[lang]} · {vis.direction[lang]}</p>
                                </div>
                                <div className="text-right tabular-nums">
                                    <p className="text-[15px] text-white">{vis.localTime}</p>
                                    <p className="text-[13px] text-white/60">{vis.altitudeDeg}°</p>
                                </div>
                            </button>
                        )))}
                </div>

                <a href={STICKMAN_CHANNEL} target="_blank" rel="noreferrer" className="mx-6 py-4 border-t border-white/10 flex items-center justify-between gap-4 text-white/80 hover:text-white transition-colors">
                    <span>
                        <span className="block text-[15px] font-medium text-white">The Cosmic Stickman</span>
                        <span className="block text-[14px] text-white/65">{t('watchVideos', lang)}</span>
                    </span>
                    <ArrowUpRight className="w-5 h-5 shrink-0" />
                </a>
            </div>
        </aside>
    );
}
