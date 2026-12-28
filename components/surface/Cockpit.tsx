"use client";

import { forwardRef, useImperativeHandle, useRef } from 'react';
import { Trip, TripPoint } from '@/lib/journey';
import { t } from '@/lib/i18n';
import type { Lang } from '@/lib/store';

export interface CockpitHandle { update: (q: TripPoint, shake: [number, number]) => void }

const fmt = (v: number) => Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');

/** The inside of the ship: window frame, instruments, and a map of the air you are falling through */
export const Cockpit = forwardRef<CockpitHandle, { trip: Trip; lang: Lang; ground: boolean }>(function Cockpit({ trip, lang, ground }, ref) {
    const frame = useRef<HTMLDivElement>(null), alt = useRef<HTMLElement>(null), vel = useRef<HTMLElement>(null), g = useRef<HTMLElement>(null);
    const heat = useRef<HTMLDivElement>(null), glow = useRef<HTMLDivElement>(null), dot = useRef<HTMLDivElement>(null), gauge = useRef<HTMLDivElement>(null);
    const rows = useRef<(HTMLElement | null)[]>([]);
    const layers = trip.air?.layers;
    // Every layer gets the same height on the map, so the thin lower ones stay readable
    const y = (km: number) => {
        if (!layers) return 0;
        const i = Math.max(0, layers.findIndex((l, n) => km <= l.top && km >= (layers[n + 1]?.top ?? 0)));
        const top = layers[i].top, bottom = layers[i + 1]?.top ?? 0;
        return 100 / layers.length * (i + Math.min(1, Math.max(0, (top - km) / (top - bottom))));
    };

    useImperativeHandle(ref, () => ({
        update(q, [sx, sy]) {
            const mn = lang === 'mn', km = mn ? 'км' : 'km';
            if (alt.current) alt.current.textContent = q.alt > 1e6 ? `${(q.alt / 1e6).toFixed(2)} ${mn ? 'сая км' : 'M km'}` : `${q.alt < 20 ? q.alt.toFixed(1) : fmt(q.alt)} ${km}`;
            if (vel.current) vel.current.textContent = q.v >= 1 ? `${q.v.toFixed(1)} ${mn ? 'км/с' : 'km/s'}` : `${fmt(q.v * 3600)} ${mn ? 'км/ц' : 'km/h'}`;
            if (g.current) { g.current.textContent = `${q.g < 10 ? q.g.toFixed(1) : Math.round(q.g)} g`; g.current.style.color = q.g > 9 ? '#ff6b5e' : ''; }
            if (heat.current) heat.current.style.transform = `scaleX(${q.heat.toFixed(3)})`;
            if (glow.current) glow.current.style.opacity = String(q.heat * 0.85);
            if (frame.current) frame.current.style.transform = `translate3d(${(sx * 420).toFixed(1)}px, ${(sy * 420).toFixed(1)}px, 0) scale(1.14)`;
            if (gauge.current) gauge.current.style.opacity = q.layer >= 0 ? '1' : '0';
            if (dot.current) dot.current.style.top = `${y(q.alt)}%`;
            rows.current.forEach((r, i) => { if (r) r.style.opacity = i === q.layer ? '1' : '0.5'; });
        },
    }));

    return (
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
            <div ref={frame} className="absolute inset-0 will-change-transform" style={{ transform: 'scale(1.14)' }} aria-hidden>
                <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 w-full h-full">
                    <defs>
                        <linearGradient id="ck-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1b2027" /><stop offset=".5" stopColor="#0e1115" /><stop offset="1" stopColor="#171b21" /></linearGradient>
                        <linearGradient id="ck-strut" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#0a0c0f" /><stop offset=".45" stopColor="#343c47" /><stop offset="1" stopColor="#0c0e12" /></linearGradient>
                        <linearGradient id="ck-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".07" /><stop offset=".35" stopColor="#fff" stopOpacity="0" /></linearGradient>
                    </defs>
                    <path fill="url(#ck-glass)" d="M210 96H1390L1530 560L1360 712H240L70 560Z" />
                    <path fill="url(#ck-body)" fillRule="evenodd" d="M-200-200H1800V1100H-200Z M236 96Q212 96 204 120L76 540Q70 562 88 578L226 700Q240 712 260 712H1340Q1360 712 1374 700L1512 578Q1530 562 1524 540L1396 120Q1388 96 1364 96Z" />
                    <path fill="none" stroke="#4b5563" strokeWidth="5" strokeOpacity=".75" d="M236 96Q212 96 204 120L76 540Q70 562 88 578L226 700Q240 712 260 712H1340Q1360 712 1374 700L1512 578Q1530 562 1524 540L1396 120Q1388 96 1364 96Z" />
                    <path fill="none" stroke="#05070a" strokeWidth="12" d="M232 108Q220 110 215 126L89 541Q84 559 98 571L234 690Q244 699 260 699H1340Q1356 699 1366 690L1502 571Q1516 559 1511 541L1385 126Q1380 110 1364 108Z" />
                    <path fill="url(#ck-strut)" d="M520 96H548L470 712H436Z M1052 96H1080L1164 712H1130Z" />
                    {[[300, 74], [560, 74], [800, 74], [1040, 74], [1300, 74], [128, 330], [1472, 330], [52, 600], [1548, 600]].map(([x, yy], i) => <g key={i}><circle cx={x} cy={yy} r="8" fill="#2c333d" /><circle cx={x} cy={yy} r="8" fill="none" stroke="#07090b" strokeWidth="2" /><path d={`M${x - 5} ${yy - 3}L${x + 5} ${yy + 3}`} stroke="#0a0c0f" strokeWidth="2.5" /></g>)}
                    <path fill="#12161b" stroke="#2b323c" strokeWidth="3" d="M120 760Q800 690 1480 760L1700 1100H-100Z" />
                </svg>
                <div ref={glow} className="absolute inset-0" style={{ opacity: 0, mixBlendMode: 'screen', background: `radial-gradient(ellipse at 50% 60%, transparent 38%, ${trip.air?.plasma ?? '#fff'}55 75%, transparent)` }} />
            </div>

            {layers && (
                <div ref={gauge} className="absolute left-4 md:left-8 top-40 md:top-28 bottom-[19rem] md:bottom-64 w-36 md:w-56 transition-opacity duration-700" style={{ opacity: 0 }}>
                    <div className="relative h-full rounded-xl bg-black/70 border border-white/15 overflow-hidden">
                        {layers.map((l, i) => {
                            const top = y(l.top), bottom = y(layers[i + 1]?.top ?? 0);
                            return (
                                <div key={i} ref={el => { rows.current[i] = el; }} className="absolute inset-x-0 border-t border-white/20 px-3 pl-7 flex flex-col justify-center transition-opacity duration-500"
                                    style={{ top: `${top}%`, height: `${bottom - top}%`, background: `rgba(120,170,230,${0.05 + 0.09 * i})`, opacity: 0.5 }}>
                                    <span className="text-[12px] md:text-[13px] font-bold text-white leading-tight">{l.name[lang]}</span>
                                    <span className="text-[11px] text-white/70 tabular-nums hidden md:block">≈ {fmt(l.top)}–{fmt(layers[i + 1]?.top ?? 0)} {lang === 'mn' ? 'км' : 'km'}</span>
                                </div>
                            );
                        })}
                        <div ref={dot} className="absolute left-0 right-0 h-0">
                            <div className="absolute left-2 -top-1.5 w-3 h-3 rounded-full bg-[var(--accent)]" style={{ boxShadow: '0 0 12px var(--accent)' }} />
                            <div className="absolute left-5 right-0 border-t border-dashed border-[var(--accent)]" />
                        </div>
                    </div>
                </div>
            )}

            <div className="absolute inset-x-0 bottom-4 md:bottom-5 flex justify-center px-4">
                <dl className="grid grid-cols-3 gap-px rounded-xl overflow-hidden bg-white/10 border border-white/15 w-full max-w-xl tabular-nums">
                    {([[ground ? 'jyAlt' : 'jyAltGas', alt], ['sfSpeed', vel]] as const).map(([k, r]) => (
                        <div key={k} className="bg-[#0a0e13] px-3 py-2"><dt className="text-[12px] text-white/65">{t(k, lang)}</dt><dd ref={r} className="text-[16px] md:text-xl font-medium text-white whitespace-nowrap" /></div>
                    ))}
                    {trip.air ? (
                        <div className="bg-[#0a0e13] px-3 py-2">
                            <dt className="text-[12px] text-white/65">{t('jyLoad', lang)}</dt>
                            <dd ref={g} className="text-[16px] md:text-xl font-medium text-white" />
                            <div className="mt-1 h-1 bg-white/10 rounded" title={t('jyHeat', lang)}><div ref={heat} className="h-full rounded origin-left" style={{ background: 'linear-gradient(90deg,#fbbf24,#ef4444)', transform: 'scaleX(0)' }} /></div>
                        </div>
                    ) : (
                        <div className="bg-[#0a0e13] px-3 py-2"><dt className="text-[12px] text-white/65">{t('sfAir', lang)}</dt><dd className="text-[16px] md:text-xl font-medium text-white">0</dd></div>
                    )}
                </dl>
            </div>
        </div>
    );
});
