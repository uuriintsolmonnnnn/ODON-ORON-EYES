"use client";

import { useEffect, useState } from 'react';
import { useAppStore } from '@/lib/store';
import { SOLAR_SYSTEM_DATA } from '@/lib/data';
import { getPositions } from '@/lib/ephemeris';
import { canLand, SURFACES } from '@/lib/surface';
import { t } from '@/lib/i18n';
import { AU_SCALE, KM_PER_AU } from '@/lib/kepler';

/** Live distances (from Earth / from Sun) and light travel time, refreshed twice a second */
function LiveDistances({ id }: { id: string }) {
    const [d, setD] = useState<{ earth: number; sun: number } | null>(null);
    useEffect(() => {
        const tick = () => {
            const P = getPositions(useAppStore.getState().time);
            setD({
                earth: P[id].distanceTo(P.earth) / AU_SCALE,
                sun: P[id].length() / AU_SCALE,
            });
        };
        tick();
        const t = setInterval(tick, 500);
        return () => clearInterval(t);
    }, [id]);
    if (!d) return null;
    const lightMin = (d.earth * KM_PER_AU) / 299_792.458 / 60;
    const fmt = (au: number) => au < 0.05
        ? `${Math.round(au * KM_PER_AU).toLocaleString('en-US')} km`
        : `${au.toFixed(3)} AU`;
    const light = lightMin < 1 ? `${(lightMin * 60).toFixed(2)} s` : lightMin < 60 ? `${lightMin.toFixed(1)} min` : `${Math.floor(lightMin / 60)} h ${Math.round(lightMin % 60)} min`;
    return (
        <div className="mb-5 p-4 rounded-xl border border-blue-400/20 bg-blue-500/5">
            <div className="flex items-center gap-2 mb-3">
                <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                <p className="text-[10px] text-green-300/90 font-bold uppercase tracking-[0.25em]">Live position</p>
            </div>
            <div className="grid grid-cols-2 gap-4 font-mono">
                {id !== 'earth' && (
                    <div>
                        <p className="text-[10px] text-white/40 font-bold uppercase tracking-widest mb-1">From Earth</p>
                        <p className="text-base text-white tabular-nums">{fmt(d.earth)}</p>
                    </div>
                )}
                {id !== 'sun' && (
                    <div>
                        <p className="text-[10px] text-white/40 font-bold uppercase tracking-widest mb-1">From Sun</p>
                        <p className="text-base text-white tabular-nums">{fmt(d.sun)}</p>
                    </div>
                )}
                {id !== 'earth' && (
                    <div className="col-span-2">
                        <p className="text-[10px] text-white/40 font-bold uppercase tracking-widest mb-1">Light from it reaches us in</p>
                        <p className="text-base text-white tabular-nums">{light}</p>
                    </div>
                )}
            </div>
        </div>
    );
}

export function InfoPanel() {
    const selectedObject = useAppStore(s => s.selectedObject);
    const actions = useAppStore(s => s.actions);
    const lang = useAppStore(s => s.lang);

    if (!selectedObject) return null;

    const body = Object.values(SOLAR_SYSTEM_DATA).find(b => b.id === selectedObject);
    if (!body) return null;

    return (
        <div className="absolute top-20 bottom-32 left-0 w-96 z-20 pointer-events-none px-6 flex flex-col justify-center">
            <div className="bg-black/75 border border-white/10 relative rounded-3xl p-6 max-h-full overflow-y-auto pointer-events-auto shadow-[0_0_50px_rgba(0,0,0,0.5)] animate-in slide-in-from-left duration-500">
                <button
                    onClick={() => actions.selectObject(null)}
                    className="absolute top-6 right-6 text-white/40 hover:text-white transition-colors"
                >
                    <span className="sr-only">Close</span>
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                </button>

                <div className="mb-2 flex items-center gap-3">
                    <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold tracking-widest uppercase"
                        style={{ backgroundColor: `${body.color}33`, color: body.color }}
                    >
                        Mission Target
                    </span>
                    <div className="h-px flex-1 bg-white/10" />
                </div>

                <h2 className="text-4xl font-black italic tracking-tighter text-white uppercase mb-1">
                    {body.name}
                </h2>
                <p className="text-xs font-mono tracking-[0.3em] uppercase mb-5" style={{ color: body.color }}>
                    Celestial {body.type}
                </p>

                <div className="grid grid-cols-2 gap-6 mb-5">
                    <div>
                        <p className="text-[10px] text-white/40 font-bold uppercase tracking-widest mb-1">Diameter</p>
                        <p className="text-lg font-mono text-white">{'diameter' in body ? body.diameter : '---'}</p>
                    </div>
                    <div>
                        <p className="text-[10px] text-white/40 font-bold uppercase tracking-widest mb-1">Temperature</p>
                        <p className="text-lg font-mono text-white">{'temp' in body ? body.temp : '---'}</p>
                    </div>
                    <div>
                        <p className="text-[10px] text-white/40 font-bold uppercase tracking-widest mb-1">Dist from Sun</p>
                        <p className="text-lg font-mono text-white">{'dist' in body ? body.dist : '---'}</p>
                    </div>
                    <div>
                        <p className="text-[10px] text-white/40 font-bold uppercase tracking-widest mb-1">Axial Tilt</p>
                        <p className="text-lg font-mono text-white">{'tilt' in body ? `${body.tilt}°` : '---'}</p>
                    </div>
                </div>

                {canLand(body.id) && (
                    <button
                        onClick={() => actions.landOn(body.id)}
                        className="w-full h-12 mb-5 bg-white hover:bg-blue-100 text-black font-bold text-sm rounded-2xl transition-all active:scale-95 flex items-center justify-center gap-2"
                    >
                        {t(SURFACES[body.id].kind === 'rock' ? 'landOn' : 'landClouds', lang)}
                    </button>
                )}

                <LiveDistances id={body.id} />

                {'description' in body && (
                    <div className="mb-5 p-4 bg-white/5 rounded-xl border border-white/5">
                        <p className="text-xs leading-relaxed text-white/70 italic">
                            "{body.description || `Exploring the mysteries of ${body.name}. Part of the ODON ORON OPEN LAB archive.`}"
                        </p>
                    </div>
                )}

                <div className="space-y-3">
                    <button
                        onClick={() => actions.setFITSViewerOpen(true)}
                        className="w-full h-11 text-white font-black text-xs uppercase tracking-[0.2em] rounded-2xl transition-all active:scale-95 flex items-center justify-center gap-3 shadow-lg"
                        style={{ backgroundColor: body.color, boxShadow: `0 0 20px ${body.color}44` }}
                    >
                        <span>Analyze Archive Data</span>
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                        </svg>
                    </button>

                    <button
                        onClick={() => actions.setPythonLabOpen(true)}
                        className="w-full h-11 bg-white/5 hover:bg-white/10 text-white font-black text-xs uppercase tracking-[0.2em] rounded-2xl transition-all border border-white/10 flex items-center justify-center gap-3"
                    >
                        <span>Launch Python Lab</span>
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
                        </svg>
                    </button>

                </div>
            </div>
        </div>
    );
}
