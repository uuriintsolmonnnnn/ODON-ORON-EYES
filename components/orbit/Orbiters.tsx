"use client";

/** The close view of a planet with everything that circles it. It takes over from the map once the camera arrives. */
import { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useAppStore } from '@/lib/store';
import { hasOrbit, orbitClock, SAT_GROUPS, useOrbit } from '@/lib/orbit';
import { WORLDS } from '@/lib/worlds';
import { daysToDate } from '@/lib/kepler';
import { flying } from '@/components/engine/CameraRig';
import { Catch3D } from '@/components/ui/Catch3D';
import type { Mover } from '@/lib/satellites';

const loadGlobe = () => import('./Globe');
const Globe = dynamic(loadGlobe, { ssr: false });
const EMPTY: Mover[] = [];
const DAY = 86_400_000;

export function Orbiters() {
    const id = useAppStore(s => s.selectedObject), mode = useAppStore(s => s.cameraMode), landing = useAppStore(s => s.landing), arrived = useAppStore(s => s.arrived), orbiter = useAppStore(s => s.orbiter), lang = useAppStore(s => s.lang);
    const { setOrbiter, setCovered } = useAppStore(s => s.actions);
    const { at, movers, group, dive, load, minor, wide } = useOrbit(), selectObject = useAppStore(s => s.actions.selectObject);
    const want = mode === 'FOCUS' && hasOrbit(id) ? id : null;
    useEffect(() => { load(want); }, [want, load]);

    const here = !!want && !landing && at === want && !!movers, live = here && arrived;
    const [shown, setShown] = useState<{ at: string; movers: Mover[] } | null>(null), [ready, setReady] = useState(false), [stale, setStale] = useState(false);
    const was = useRef<string | null>(null);
    useEffect(() => {
        if (here && (!was.current || was.current === want)) { was.current = want; setShown({ at: want!, movers: movers! }); return; }       // made ready while the camera is still on its way
        setCovered(false); setReady(false);
        // the planet left behind fades out before the next one is set up
        const h = setTimeout(() => { was.current = here ? want : null; setShown(here ? { at: want!, movers: movers! } : null); }, 420);
        return () => clearTimeout(h);
    }, [here, want, movers, setCovered]);
    useEffect(() => { if (!ready || !live) return; let n = 0; const h = setInterval(() => { if (flying.now) n = 0; else if (++n > 6) { clearInterval(h); setCovered(true); } }, 100); return () => clearInterval(h); }, [ready, live, setCovered]);

    // Once the map stands still, get the close view and the positions ready in the background
    const intro = useAppStore(s => s.intro), [warm, setWarm] = useState(false), [warming, setWarming] = useState(true), [broken, setBroken] = useState(false), prefetch = useOrbit(s => s.prefetch);
    useEffect(() => {
        if (warm || landing) return;
        const h = setTimeout(() => { void loadGlobe().then(() => { setWarm(true); setTimeout(() => setWarming(false), 2000); }); void prefetch(); }, intro ? 5000 : 2500);
        return () => clearTimeout(h);
    }, [warm, landing, intro, prefetch]);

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
        {(shown || warm) && !broken && (
            <div aria-hidden={!shown} className={`absolute inset-0 z-[6] transition-opacity ease-in-out ${shown && ready && live ? 'opacity-100 duration-500' : 'opacity-0 duration-[400ms] pointer-events-none'} ${shown || warming ? '' : 'invisible'}`}>
                <Catch3D onFail={() => setBroken(true)}><Globe at={shown?.at ?? null} world={!shown || shown.at === 'earth' ? null : WORLDS[shown.at]} sats={list} clock={orbitClock} selected={sel} onPick={onPick} minor={crowd} wide={wide} lang={lang} ub={shown?.at === 'earth' ? (lang === 'mn' ? 'Улаанбаатар' : 'Ulaanbaatar') : ''} hidden={hidden} dive={dive} enter onReady={onReady} /></Catch3D>
            </div>
        )}
        <div className={`absolute inset-0 z-[25] bg-black pointer-events-none transition-opacity ease-in ${dive ? 'opacity-100 duration-[1300ms]' : 'opacity-0 duration-500'}`} />
    </>;
}
