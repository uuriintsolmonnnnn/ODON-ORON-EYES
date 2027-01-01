"use client";

/** The close view of a planet with everything that circles it. It takes over from the map once the camera arrives. */
import { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { Vector3 } from 'three';
import { useAppStore } from '@/lib/store';
import { hasOrbit, orbitClock, SAT_GROUPS, useOrbit } from '@/lib/orbit';
import { WORLDS } from '@/lib/worlds';
import { daysToDate } from '@/lib/kepler';
import { toEqu } from '@/lib/localSky';
import { viewFrom } from '@/components/engine/CameraRig';
import { Catch3D } from '@/components/ui/Catch3D';
import type { Mover } from '@/lib/satellites';

const Globe = dynamic(() => import('./Globe'), { ssr: false });
const EMPTY: Mover[] = [];
const DAY = 86_400_000;

export function Orbiters() {
    const id = useAppStore(s => s.selectedObject), mode = useAppStore(s => s.cameraMode), landing = useAppStore(s => s.landing), arrived = useAppStore(s => s.arrived), orbiter = useAppStore(s => s.orbiter), lang = useAppStore(s => s.lang);
    const { setOrbiter, setCovered } = useAppStore(s => s.actions);
    const { at, movers, group, dive, load, minor, wide } = useOrbit(), selectObject = useAppStore(s => s.actions.selectObject);
    const want = mode === 'FOCUS' && hasOrbit(id) ? id : null;
    useEffect(() => { load(want); }, [want, load]);

    const live = !!want && arrived && !landing && at === want && !!movers;
    const [shown, setShown] = useState<{ at: string; enter: Vector3; movers: Mover[] } | null>(null), [ready, setReady] = useState(false), [stale, setStale] = useState(false);
    useEffect(() => {
        if (live) {
            const v = toEqu(viewFrom.clone()), k = Math.tan(22.5 * Math.PI / 180) / Math.tan(21 * Math.PI / 180);      // the two lenses differ a little
            setShown({ at: want!, movers: movers!, enter: new Vector3(v.x, v.z, -v.y).multiplyScalar(k) });
            return;
        }
        setCovered(false); setReady(false);
        const h = setTimeout(() => setShown(null), 450);
        return () => clearTimeout(h);
    }, [live, want, movers, setCovered]);
    useEffect(() => { if (!ready || !live) return; const h = setTimeout(() => setCovered(true), 1000); return () => clearTimeout(h); }, [ready, live, setCovered]);

    // While the map rests, time still has to pass
    useEffect(() => {
        if (!shown) return;
        let h = 0, last = performance.now();
        const tick = (n: number) => {
            h = requestAnimationFrame(tick);
            const s = useAppStore.getState(), dt = Math.min(0.1, (n - last) / 1000); last = n;
            if (s.covered && s.isPlaying) s.actions.setTime(s.time + dt * s.speed);
            orbitClock.current = daysToDate(s.time).getTime();
            setStale(shown.at === 'earth' && Math.abs(orbitClock.current - Date.now()) > 20 * DAY);       // orbits of satellites are only known for a few weeks
        };
        h = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(h);
    }, [shown]);

    const hidden = useMemo(() => new Set<string>(group ? SAT_GROUPS.filter(g => g !== group) : []), [group]);
    const list = stale ? EMPTY : shown?.movers ?? EMPTY, sel = list.find(m => m.id === orbiter) ?? minor.find(m => m.id === orbiter) ?? null, crowd = shown && at === shown.at ? minor : EMPTY;
    const pick = useRef((_: string | null) => { /* set below */ }); pick.current = v => v === 'm301' ? selectObject('moon') : setOrbiter(v);
    const onPick = useRef((v: string | null) => pick.current(v)).current;
    const onReady = useRef(() => setReady(true)).current;
    return <>
        {shown && (
            <div className={`absolute inset-0 z-[6] transition-opacity ease-in-out ${ready && live ? 'opacity-100 duration-[900ms]' : 'opacity-0 duration-[400ms] pointer-events-none'}`}>
                <Catch3D onFail={() => setShown(null)}><Globe key={shown.at} world={shown.at === 'earth' ? null : WORLDS[shown.at]} sats={list} clock={orbitClock} selected={sel} onPick={onPick} minor={crowd} wide={wide} lang={lang} ub={shown.at === 'earth' ? (lang === 'mn' ? 'Улаанбаатар' : 'Ulaanbaatar') : ''} hidden={hidden} dive={dive} enter={shown.enter} onReady={onReady} /></Catch3D>
            </div>
        )}
        <div className={`absolute inset-0 z-[25] bg-black pointer-events-none transition-opacity ease-in ${dive ? 'opacity-100 duration-[1300ms]' : 'opacity-0 duration-500'}`} />
    </>;
}
