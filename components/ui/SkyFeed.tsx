"use client";

import { useEffect, useMemo, useState } from 'react';
import { useAppStore } from '@/lib/store';
import { findEvents, tonight, NAMES, SkyEvent } from '@/lib/events';
import { sceneForEvent } from '@/lib/scenes';
import { POSTS, STICKMAN_CHANNEL } from '@/lib/posts';
import { fmtLocalDate, t } from '@/lib/i18n';
import { SOLAR_SYSTEM_DATA } from '@/lib/data';
import { LangSwitch } from './LangSwitch';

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
    return <span className="inline-block w-2 h-2 rounded-full" style={{ background: c, boxShadow: `0 0 6px ${c}` }} />;
}

export function SkyFeed() {
    const lang = useAppStore(s => s.lang);
    const activeStory = useAppStore(s => s.activeStory);
    const actions = useAppStore(s => s.actions);
    const [open, setOpen] = useState(true);
    const [tab, setTab] = useState<Tab>('upcoming');
    const [events, setEvents] = useState<SkyEvent[] | null>(null);
    const [now, setNow] = useState<number | null>(null);

    // Small screens start with the panel closed so the 3D view stays visible,
    // and close it again when a body is picked (its info panel needs the room)
    const selectedObject = useAppStore(s => s.selectedObject);
    useEffect(() => {
        if (window.innerWidth < 1024) setOpen(false);
    }, [selectedObject]);

    // Computed on the client (needs the current date); ~60 days ahead
    useEffect(() => {
        const n = Date.now();
        setNow(n);
        const id = setTimeout(() => setEvents(curate(findEvents(n - 12 * 3_600_000, n + 60 * 86_400_000))), 50);
        return () => clearTimeout(id);
    }, []);

    const tonightList = useMemo(() => (now ? tonight(now) : []), [now]);

    if (!open) {
        return (
            <button
                onClick={() => setOpen(true)}
                className="absolute right-3 lg:right-6 top-44 lg:top-24 z-20 pointer-events-auto px-4 py-2 rounded-full bg-black/60 backdrop-blur-xl border border-white/15 text-[10px] font-bold tracking-[0.2em] uppercase text-white/80 hover:text-white"
            >
                ✦ {t('skyNews', lang)}
            </button>
        );
    }

    const tabBtn = (k: Tab, label: string) => (
        <button
            key={k}
            onClick={() => setTab(k)}
            className={`flex-1 py-1.5 rounded-full text-[10px] font-bold tracking-[0.15em] uppercase transition-all
                ${tab === k ? 'bg-white text-black' : 'text-white/50 hover:text-white'}`}
        >
            {label}
        </button>
    );

    return (
        <div className="absolute right-3 lg:right-6 top-44 lg:top-24 bottom-24 sm:bottom-32 w-[340px] max-w-[calc(100vw-1.5rem)] z-20 pointer-events-none flex flex-col">
            <div className="pointer-events-auto flex flex-col min-h-0 bg-black/55 backdrop-blur-2xl border border-white/10 rounded-3xl overflow-hidden shadow-2xl">
                {/* Header */}
                <div className="px-5 pt-4 pb-3 flex items-center justify-between">
                    <div>
                        <p className="font-display text-[15px] font-bold text-white tracking-tight">{t('skyNews', lang)}</p>
                        <p className="text-[10px] text-white/40 uppercase tracking-[0.2em]">{t('from', lang)} · 47.9°N</p>
                    </div>
                    <div className="flex items-center gap-1">
                        <LangSwitch size="sm" />
                        <button onClick={() => setOpen(false)} className="w-7 h-7 rounded-full text-white/40 hover:text-white hover:bg-white/10">✕</button>
                    </div>
                </div>

                <div className="mx-4 mb-3 flex gap-1 p-1 rounded-full bg-white/5">
                    {tabBtn('upcoming', t('upcoming', lang))}
                    {tabBtn('stories', t('stories', lang))}
                    {tabBtn('tonight', t('tonight', lang))}
                </div>

                {/* Body */}
                <div className="flex-1 min-h-0 overflow-y-auto px-3 pb-3 space-y-2">
                    {tab === 'upcoming' && (events === null
                        ? <p className="text-xs text-white/40 px-2 py-6 text-center">…</p>
                        : events.map(ev => {
                            const active = activeStory === ev.id;
                            return (
                                <button
                                    key={ev.id}
                                    onClick={() => actions.applyScene(sceneForEvent(ev), { storyId: ev.id })}
                                    className={`w-full text-left p-3 rounded-2xl border transition-all
                                        ${active ? 'bg-blue-500/15 border-blue-400/40' : 'bg-white/[0.03] border-white/5 hover:bg-white/[0.07] hover:border-white/15'}`}
                                >
                                    <div className="flex items-center justify-between gap-2 mb-1">
                                        <span className="text-[10px] font-mono text-blue-300/90 uppercase tracking-wider">{fmtLocalDate(ev.utc, lang)}</span>
                                        <span className="flex gap-1">{ev.bodies.filter(b => b !== 'earth').slice(0, 3).map(b => <Dot key={b} id={b} />)}</span>
                                    </div>
                                    <p className="text-[13px] font-semibold text-white leading-snug">
                                        {ev.title[lang]}
                                        {ev.verify && <span className="ml-1 text-[9px] font-normal text-amber-300/80">({t('verify', lang)})</span>}
                                    </p>
                                    <p className="text-[11px] text-white/55 leading-relaxed mt-1 line-clamp-3">{ev.summary[lang]}</p>
                                    {ev.visibility && (
                                        <p className="text-[10px] font-mono text-emerald-300/80 mt-1.5">
                                            👁 {ev.visibility.localTime} · {ev.visibility.direction[lang]} · {ev.visibility.altitudeDeg}°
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
                                    ${activeStory === p.id ? 'border-blue-400/40' : 'border-white/5 hover:border-white/20'}`}>
                                {p.image?.[lang] && (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img src={p.image[lang]} alt="" className="w-full aspect-[4/5] object-cover" />
                                )}
                                <div className="p-3 bg-white/[0.03]">
                                    <p className="text-[10px] font-mono text-blue-300/90 uppercase">{fmtLocalDate(p.publishedAt, lang)}</p>
                                    <p className="text-[13px] font-semibold text-white leading-snug mt-0.5">{p.title[lang]}</p>
                                    <p className="text-[11px] text-white/55 leading-relaxed mt-1 whitespace-pre-line line-clamp-4">{p.body[lang]}</p>
                                    {p.video && (
                                        <a href={p.video.url} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()}
                                            className="inline-flex items-center gap-1.5 mt-2 text-[10px] font-bold text-red-300 hover:text-red-200">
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
                                className="w-full flex items-center gap-3 p-3 rounded-2xl bg-white/[0.03] border border-white/5 hover:bg-white/[0.07] text-left">
                                <Dot id={id} />
                                <div className="flex-1">
                                    <p className="text-[13px] font-semibold text-white">{NAMES[id][lang]}</p>
                                    <p className="text-[11px] text-white/55">{vis.when[lang]} · {vis.direction[lang]}</p>
                                </div>
                                <div className="text-right font-mono">
                                    <p className="text-[12px] text-white">{vis.localTime}</p>
                                    <p className="text-[10px] text-white/40">{vis.altitudeDeg}°</p>
                                </div>
                            </button>
                        )))}
                </div>

                {/* NASA picture of the day (cached static data, /today) */}
                <a href="/today"
                    className="m-3 mb-2 p-3 rounded-2xl bg-gradient-to-r from-blue-600/25 to-cyan-500/15 border border-white/10 flex items-center gap-3 hover:from-blue-600/35 transition-all">
                    <span className="w-9 h-9 rounded-full bg-white/90 flex items-center justify-center text-black text-lg">🔭</span>
                    <div className="flex-1">
                        <p className="text-[12px] font-bold text-white">{t('nasaTodayShort', lang)}</p>
                        <p className="text-[10px] text-white/60">NASA APOD · Mars →</p>
                    </div>
                </a>

                {/* Cosmic Stickman CTA */}
                <a href={STICKMAN_CHANNEL} target="_blank" rel="noreferrer"
                    className="m-3 mt-0 p-3 rounded-2xl bg-gradient-to-r from-red-600/25 to-purple-600/20 border border-white/10 flex items-center gap-3 hover:from-red-600/35 transition-all">
                    <span className="w-9 h-9 rounded-full bg-white flex items-center justify-center text-black text-lg">🕴</span>
                    <div className="flex-1">
                        <p className="text-[12px] font-bold text-white">The Cosmic Stickman</p>
                        <p className="text-[10px] text-white/60">{t('watchVideos', lang)} →</p>
                    </div>
                    <span className="text-red-400 text-xl">▶</span>
                </a>
            </div>
        </div>
    );
}
