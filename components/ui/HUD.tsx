"use client";

import { useEffect, useState } from 'react';
import { useAppStore, TIME_RATES } from '@/lib/store';
import { SOLAR_SYSTEM_DATA, BODY_ORDER } from '@/lib/data';
import { dateToDays, daysToDate } from '@/lib/kepler';
import { NAMES } from '@/lib/events';
import { t } from '@/lib/i18n';
import { termShort } from '@/lib/glossary';
import type { Lang } from '@/lib/store';
import { LangSwitch } from './LangSwitch';

const fmtKm = (km: number, lang: Lang) => {
    if (km >= 1.496e8 * 0.1) return `${(km / 1.495978707e8).toFixed(km > 1.5e9 ? 1 : 3)} ${termShort('astronomical-unit', lang)}`;
    if (km >= 1e6) return `${(km / 1e6).toFixed(2)} ${t('millionKm', lang)}`;
    return `${Math.round(km).toLocaleString('en-US')} ${lang === 'mn' ? 'км' : 'km'}`;
};

const MN_MONTH = (m: number) => `${m + 1}-р сарын`;

/* ---------------- Top: object navigator ---------------- */

function BodyNav() {
    const selected = useAppStore(s => s.selectedObject);
    const select = useAppStore(s => s.actions.selectObject);
    const lang = useAppStore(s => s.lang);
    return (
        <div className="no-scrollbar order-last lg:order-none w-full lg:w-auto min-w-0 overflow-x-auto flex items-center gap-0.5 min-[1440px]:gap-1 bg-black/55 backdrop-blur-xl border border-white/10 rounded-full p-1 pointer-events-auto">
            {BODY_ORDER.map(id => {
                const b = SOLAR_SYSTEM_DATA[id];
                const active = selected === id;
                return (
                    <button
                        key={id}
                        onClick={() => select(id)}
                        className={`shrink-0 flex items-center gap-1.5 px-2 min-[1440px]:px-2.5 py-1.5 rounded-full text-[10px] font-bold tracking-[0.04em] min-[1440px]:tracking-[0.08em] uppercase whitespace-nowrap transition-all
                            ${active ? 'bg-white text-black' : 'text-white/60 hover:text-white hover:bg-white/10'}`}
                    >
                        <span className="hidden min-[1440px]:block w-2 h-2 rounded-full" style={{ background: b.color, boxShadow: `0 0 6px ${b.color}` }} />
                        {NAMES[id]?.[lang] ?? b.name}
                    </button>
                );
            })}
        </div>
    );
}

/* ---------------- Bottom: time controller ---------------- */

function TimeController() {
    const time = useAppStore(s => s.time);
    const rateIndex = useAppStore(s => s.rateIndex);
    const isPlaying = useAppStore(s => s.isPlaying);
    const actions = useAppStore(s => s.actions);
    const lang = useAppStore(s => s.lang);
    const [mounted, setMounted] = useState(false);
    useEffect(() => setMounted(true), []);

    const date = daysToDate(time);
    const isLive = isPlaying && rateIndex === 1 && Math.abs(time - dateToDays(Date.now())) < 60 / 86400;
    const rate = TIME_RATES[Math.abs(rateIndex) - 1];

    const dateStr = !mounted ? '' : lang === 'mn'
        ? `${date.getFullYear()} оны ${MN_MONTH(date.getMonth())} ${date.getDate()}`
        : date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: '2-digit' });
    const timeStr = mounted ? date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '';
    const tz = mounted ? Intl.DateTimeFormat().resolvedOptions().timeZone : '';

    const btn = 'w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center transition-all text-white/70 hover:text-white hover:bg-white/10';

    return (
        <div className="pointer-events-auto bg-black/55 backdrop-blur-2xl border border-white/10 rounded-3xl px-3 sm:px-6 py-2 sm:py-3 flex items-center gap-2 sm:gap-6 shadow-2xl">
            <div className="flex flex-col items-center sm:min-w-[190px]">
                <p className="text-[11px] sm:text-xl font-bold text-white tabular-nums sm:tracking-wide text-center max-w-[76px] sm:max-w-none sm:whitespace-nowrap">{dateStr}</p>
                <p className="text-[10px] sm:text-[11px] text-white/50 tabular-nums tracking-widest">{timeStr} <span className="hidden sm:inline text-white/30">{tz}</span></p>
            </div>

            <div className="hidden sm:block w-px h-10 bg-white/10" />

            <div className="flex items-center gap-1">
                <button className={btn} onClick={actions.slower} title={t('slower', lang)}>
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M11 18V6l-8.5 6 8.5 6zm.5-6l8.5 6V6l-8.5 6z" /></svg>
                </button>
                <button
                    className="w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center bg-white text-black hover:scale-105 transition-all"
                    onClick={actions.togglePlay}
                    title={isPlaying ? t('pause', lang) : t('play', lang)}
                >
                    {isPlaying
                        ? <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" /></svg>
                        : <svg className="w-5 h-5 ml-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>}
                </button>
                <button className={btn} onClick={actions.faster} title={t('faster', lang)}>
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M4 18l8.5-6L4 6v12zm9-12v12l8.5-6L13 6z" /></svg>
                </button>
            </div>

            <div className="flex flex-col sm:min-w-[120px]">
                <p className="text-[9px] text-white/40 font-bold uppercase tracking-[0.25em]">{t('rate', lang)}</p>
                <p className={`text-[10px] sm:text-sm font-bold tabular-nums whitespace-nowrap ${rateIndex < 0 ? 'text-orange-300' : 'text-blue-300'}`}>
                    {!isPlaying ? t('paused', lang) : `${rateIndex < 0 ? '−' : ''}${lang === 'mn' ? rate.mn : rate.label}`}
                </p>
                <input
                    type="range"
                    min={-TIME_RATES.length}
                    max={TIME_RATES.length}
                    step={1}
                    value={rateIndex}
                    onChange={e => {
                        const v = Number(e.target.value);
                        actions.setRateIndex(v === 0 ? (rateIndex > 0 ? -1 : 1) : v);
                    }}
                    className="w-16 sm:w-32 accent-blue-400 mt-1"
                />
            </div>

            <button
                onClick={actions.goLive}
                className={`px-2 sm:px-3 py-1.5 rounded-full text-[9px] sm:text-[10px] font-black tracking-normal sm:tracking-[0.2em] border transition-all flex items-center gap-1 sm:gap-2
                    ${isLive ? 'border-green-400/60 text-green-300 bg-green-500/10' : 'border-white/15 text-white/60 hover:text-white hover:border-white/40'}`}
                title={t('liveTitle', lang)}
            >
                <span className={`w-1.5 h-1.5 rounded-full ${isLive ? 'bg-green-400 animate-pulse' : 'bg-white/40'}`} />
                {t('live', lang).toUpperCase()}
            </button>
        </div>
    );
}

/* ---------------- HUD root ---------------- */

export function HUD() {
    const cameraMode = useAppStore(s => s.cameraMode);
    const selectedObject = useAppStore(s => s.selectedObject);
    const distanceKm = useAppStore(s => s.cameraDistanceKm);
    const skyTargets = useAppStore(s => s.skyTargets);
    const lang = useAppStore(s => s.lang);
    const actions = useAppStore(s => s.actions);

    const selectedBody = selectedObject ? SOLAR_SYSTEM_DATA[selectedObject] : null;
    const modeBtn = (active: boolean) =>
        `px-2 sm:px-3.5 py-1.5 rounded-full text-[9px] sm:text-[10px] font-black tracking-normal sm:tracking-widest whitespace-nowrap transition-all
        ${active ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/40' : 'bg-white/5 text-white/50 hover:bg-white/10 hover:text-white'}`;

    return (
        <div className="absolute inset-0 pointer-events-none z-10 flex flex-col justify-between p-3 lg:p-6 font-mono">
            {/* TOP */}
            <div className="flex flex-wrap lg:flex-nowrap justify-between items-start gap-x-2 gap-y-2 lg:gap-4">
                <div className="shrink-0 pointer-events-auto whitespace-nowrap">
                    <p className="text-sm font-black tracking-tighter text-white">ODON ORON <span className="text-blue-400">EYES</span></p>
                    <p className="text-[9px] text-white/40 uppercase tracking-[0.25em]">{t('realTime', lang)}</p>
                    <div className="mt-2 flex items-center gap-2">
                        <LangSwitch size="sm" />
                        <a href="/today" className="text-[10px] text-white/50 hover:text-white underline-offset-2 hover:underline">{t('nasaTodayShort', lang)}</a>
                        <a href="/glossary" className="text-[10px] text-white/50 hover:text-white underline-offset-2 hover:underline">{t('glossary', lang)}</a>
                    </div>
                </div>

                <BodyNav />

                <div className="shrink-0 ml-auto lg:ml-0 flex gap-1 bg-black/55 backdrop-blur-xl border border-white/10 rounded-full p-1 pointer-events-auto">
                    <button onClick={() => actions.setCameraMode('UNIVERSE')} className={modeBtn(cameraMode === 'UNIVERSE')}>{t('overview', lang).toUpperCase()}</button>
                    <button onClick={() => actions.setCameraMode('FOCUS')} className={modeBtn(cameraMode === 'FOCUS')}>{t('focus', lang).toUpperCase()}</button>
                    <button
                        onClick={() => actions.setCameraMode('LANDING')}
                        disabled={selectedObject === 'sun'}
                        className={`${modeBtn(cameraMode === 'LANDING')} disabled:opacity-30`}
                    >
                        {t('closeUp', lang).toUpperCase()}
                    </button>
                </div>
            </div>

            {/* BOTTOM */}
            <div className="relative flex justify-center items-end">
                {/* Target readout (bottom-left) */}
                <div className={`absolute left-0 bottom-24 min-[1440px]:bottom-0 ${selectedBody ? 'max-[1439px]:hidden' : ''}`}>
                    <div className="flex items-center gap-2 mb-1">
                        <div className={`w-1.5 h-1.5 rounded-full ${selectedBody ? 'bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.8)]' : 'bg-white/40'}`} />
                        <p className="text-[10px] text-blue-300/80 font-bold tracking-[0.3em] uppercase">
                            {cameraMode === 'SKY' ? t('viewFromEarth', lang) : selectedBody ? t('tracking', lang) : t('viewing', lang)}
                        </p>
                    </div>
                    <h3 className="font-display text-2xl font-bold tracking-tight text-white uppercase">
                        {cameraMode === 'SKY' && skyTargets
                            ? skyTargets.map(id => NAMES[id]?.[lang]).join(' · ')
                            : selectedBody ? NAMES[selectedBody.id]?.[lang] ?? selectedBody.name : t('solarSystem', lang)}
                    </h3>
                    {cameraMode !== 'SKY' && (
                        <p className="text-[10px] text-white/50 tracking-[0.2em] uppercase tabular-nums">
                            {selectedBody ? t('distSurface', lang) : t('distSun', lang)} · {fmtKm(distanceKm, lang)}
                        </p>
                    )}
                </div>

                <TimeController />
            </div>
        </div>
    );
}
