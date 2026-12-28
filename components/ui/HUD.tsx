"use client";

import { useEffect, useState } from 'react';
import { useAppStore, TIME_RATES } from '@/lib/store';
import { SOLAR_SYSTEM_DATA, BODY_ORDER } from '@/lib/data';
import { dateToDays, daysToDate } from '@/lib/kepler';
import { NAMES } from '@/lib/events';
import { t } from '@/lib/i18n';

const fmtKm = (km: number) => {
    if (km >= 1.496e8 * 0.1) return `${(km / 1.495978707e8).toFixed(km > 1.5e9 ? 1 : 3)} AU`;
    if (km >= 1e6) return `${(km / 1e6).toFixed(2)} million km`;
    return `${Math.round(km).toLocaleString('en-US')} km`;
};

/* ---------------- Top: object navigator ---------------- */

function BodyNav() {
    const selected = useAppStore(s => s.selectedObject);
    const select = useAppStore(s => s.actions.selectObject);
    const lang = useAppStore(s => s.lang);
    return (
        <div className="flex items-center gap-1 bg-black/75 border border-white/10 rounded-full p-1 pointer-events-auto">
            {BODY_ORDER.map(id => {
                const b = SOLAR_SYSTEM_DATA[id];
                const active = selected === id;
                return (
                    <button
                        key={id}
                        onClick={() => select(id)}
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[10px] font-bold tracking-[0.08em] uppercase whitespace-nowrap transition-all
                            ${active ? 'bg-white text-black' : 'text-white/60 hover:text-white hover:bg-white/10'}`}
                    >
                        <span className="w-2 h-2 rounded-full" style={{ background: b.color, boxShadow: `0 0 6px ${b.color}` }} />
                        {NAMES[id]?.[lang] ?? b.name}
                    </button>
                );
            })}
        </div>
    );
}

/* ---------------- Bottom: time controller ---------------- */

/** Simulation time for display: 10 updates a second is plenty for a clock */
function useDisplayTime() {
    const [time, setTime] = useState(() => useAppStore.getState().time);
    useEffect(() => {
        const id = setInterval(() => setTime(useAppStore.getState().time), 100);
        return () => clearInterval(id);
    }, []);
    return time;
}

function TimeController() {
    const time = useDisplayTime();
    const rateIndex = useAppStore(s => s.rateIndex);
    const isPlaying = useAppStore(s => s.isPlaying);
    const actions = useAppStore(s => s.actions);
    const [mounted, setMounted] = useState(false);
    useEffect(() => setMounted(true), []);

    const date = daysToDate(time);
    const isLive = isPlaying && rateIndex === 1 && Math.abs(time - dateToDays(Date.now())) < 60 / 86400;
    const rate = TIME_RATES[Math.abs(rateIndex) - 1];

    const dateStr = mounted ? date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: '2-digit' }) : '';
    const timeStr = mounted ? date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '';
    const tz = mounted ? Intl.DateTimeFormat().resolvedOptions().timeZone : '';

    const btn = 'w-10 h-10 rounded-full flex items-center justify-center transition-all text-white/70 hover:text-white hover:bg-white/10';

    return (
        <div className="pointer-events-auto bg-black/75 border border-white/10 rounded-3xl px-6 py-3 flex items-center gap-6 shadow-2xl">
            <div className="flex flex-col items-center min-w-[190px]">
                <p className="text-xl font-bold text-white tabular-nums tracking-wide">{dateStr}</p>
                <p className="text-[11px] text-white/50 tabular-nums tracking-widest">{timeStr} <span className="text-white/30">{tz}</span></p>
            </div>

            <div className="w-px h-10 bg-white/10" />

            <div className="flex items-center gap-1">
                <button className={btn} onClick={actions.slower} title="Slower / reverse">
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M11 18V6l-8.5 6 8.5 6zm.5-6l8.5 6V6l-8.5 6z" /></svg>
                </button>
                <button
                    className="w-12 h-12 rounded-full flex items-center justify-center bg-white text-black hover:scale-105 transition-all"
                    onClick={actions.togglePlay}
                    title={isPlaying ? 'Pause' : 'Play'}
                >
                    {isPlaying
                        ? <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" /></svg>
                        : <svg className="w-5 h-5 ml-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>}
                </button>
                <button className={btn} onClick={actions.faster} title="Faster">
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M4 18l8.5-6L4 6v12zm9-12v12l8.5-6L13 6z" /></svg>
                </button>
            </div>

            <div className="flex flex-col min-w-[120px]">
                <p className="text-[9px] text-white/40 font-bold uppercase tracking-[0.25em]">Rate</p>
                <p className={`text-sm font-bold tabular-nums ${rateIndex < 0 ? 'text-orange-300' : 'text-blue-300'}`}>
                    {!isPlaying ? 'Paused' : `${rateIndex < 0 ? '−' : ''}${rate.label}`}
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
                    className="w-32 accent-blue-400 mt-1"
                />
            </div>

            <button
                onClick={actions.goLive}
                className={`px-3 py-1.5 rounded-full text-[10px] font-black tracking-[0.2em] border transition-all flex items-center gap-2
                    ${isLive ? 'border-green-400/60 text-green-300 bg-green-500/10' : 'border-white/15 text-white/60 hover:text-white hover:border-white/40'}`}
                title="Jump to the current real time"
            >
                <span className={`w-1.5 h-1.5 rounded-full ${isLive ? 'bg-green-400 animate-pulse' : 'bg-white/40'}`} />
                LIVE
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
        `px-3.5 py-1.5 rounded-full text-[10px] font-black tracking-widest whitespace-nowrap transition-all
        ${active ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/40' : 'bg-white/5 text-white/50 hover:bg-white/10 hover:text-white'}`;

    return (
        <div className="absolute inset-0 pointer-events-none z-10 flex flex-col justify-between p-6 font-mono">
            {/* TOP */}
            <div className="flex justify-between items-start gap-4">
                <div className="pointer-events-auto whitespace-nowrap">
                    <p className="text-sm font-black tracking-tighter text-white">ODON ORON <span className="text-blue-400">EYES</span></p>
                    <p className="text-[9px] text-white/40 uppercase tracking-[0.25em]">Real-time</p>
                </div>

                <BodyNav />

                <div className="flex gap-1 bg-black/75 border border-white/10 rounded-full p-1 pointer-events-auto">
                    <button onClick={() => actions.setCameraMode('UNIVERSE')} className={modeBtn(cameraMode === 'UNIVERSE')}>OVERVIEW</button>
                    <button onClick={() => actions.setCameraMode('FOCUS')} className={modeBtn(cameraMode === 'FOCUS')}>FOCUS</button>
                    <button
                        onClick={() => actions.setCameraMode('LANDING')}
                        disabled={selectedObject === 'sun'}
                        className={`${modeBtn(cameraMode === 'LANDING')} disabled:opacity-30`}
                    >
                        CLOSE-UP
                    </button>
                </div>
            </div>

            {/* BOTTOM */}
            <div className="relative flex justify-center items-end">
                {/* Target readout (bottom-left) */}
                <div className="absolute left-0 bottom-0">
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
                            {selectedBody ? t('distSurface', lang) : t('distSun', lang)} · {fmtKm(distanceKm)}
                        </p>
                    )}
                </div>

                <TimeController />
            </div>
        </div>
    );
}
