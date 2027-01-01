"use client";

import { CSSProperties, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { HUD } from '@/components/ui/HUD';
import { Intro } from '@/components/ui/Intro';

import { accentOf } from '@/lib/bodies';
import { useAppStore } from '@/lib/store';
import { openingLang } from '@/lib/lang';
import { WORLDS } from '@/lib/worlds';
import { t } from '@/lib/i18n';
import { canDraw3D } from '@/lib/webgl';
import { Catch3D } from '@/components/ui/Catch3D';
import { StillView } from '@/components/ui/StillView';
import { useBoot } from '@/lib/boot';
import { Orbiters } from '@/components/orbit/Orbiters';

// Dynamic import for Three.js component to avoid SSR issues
const UniverseCanvas = dynamic(() => import('@/components/engine/UniverseCanvas'), {
    ssr: false,
    loading: () => <div className="w-full h-full bg-black" />
});

// Loaded only when someone lands
const SurfaceView = dynamic(() => import('@/components/surface/SurfaceView'), {
    ssr: false,
    loading: () => <div className="absolute inset-0 z-40 bg-black" />
});

export default function Home() {
    const landing = useAppStore(s => s.landing);
    const intro = useAppStore(s => s.intro);
    const selected = useAppStore(s => s.selectedObject);
    const lang = useAppStore(s => s.lang);
    const no3D = useAppStore(s => s.no3D), curtain = useBoot(s => s.curtain);
    const { setNo3D } = useAppStore(s => s.actions);
    const [ready, setReady] = useState(false);
    const onSurface = landing?.phase === 'surface';

    // Shareable links: /?land=mars (on the ground; &night, &f=maral for a legend, &deep for the dive), /?trip=mars (the whole flight),
    // /?at=jupiter&id=502 (a planet with its moons), and &lang=en or &lang=mn
    useEffect(() => {
        const q = new URLSearchParams(window.location.search);
        const { actions } = useAppStore.getState();
        actions.setLang(openingLang(q));
        if (!canDraw3D()) actions.setNo3D();
        const id = q.get('land');
        const trip = q.get('trip');
        const at = q.get('at');
        if (trip) actions.landOn(trip, { direct: true, trip: true });
        else if (id) actions.landOn(id, { direct: true, start: { night: q.has('night') || q.has('f'), figure: q.get('f') ?? undefined, deep: q.has('deep') } });
        else if (at && (at === 'earth' || at in WORLDS)) { actions.selectObject(at); useAppStore.setState({ instantCamera: true, orbiter: q.get('id') }); }
        else if (!q.has('explore')) actions.startIntro();   // /?explore goes straight to the planets
        setReady(true);
    }, []);

    useEffect(() => {
        if (!ready) return;
        document.documentElement.lang = lang;
        document.title = t('pageTitle', lang);
    }, [ready, lang]);

    return (
        <main className="w-full h-[100dvh] relative overflow-hidden bg-black selection:bg-[var(--accent)] selection:text-black" style={{ '--accent': accentOf(landing?.id ?? selected) } as CSSProperties}>
            <div className="absolute inset-0 z-0">
                {ready && (no3D ? <StillView /> : <Catch3D fallback={<StillView />} onFail={setNo3D}><UniverseCanvas /></Catch3D>)}
            </div>

            {ready && !no3D && <Orbiters />}

            {!ready && <div className="absolute inset-0 z-30 bg-black" />}
            <div className={`absolute inset-0 z-[50] bg-black pointer-events-none transition-opacity ease-in-out ${curtain ? 'opacity-100 duration-[420ms]' : 'opacity-0 duration-[1000ms]'}`} />
            {ready && !landing && (intro ? <Intro /> : <HUD />)}
            {landing && <div className={`absolute inset-0 z-30 bg-black pointer-events-none transition-opacity duration-500 ${landing.phase === 'approach' ? 'opacity-0' : 'opacity-100'}`} />}
            {onSurface && <Catch3D key={landing.id} onFail={setNo3D}><SurfaceView id={landing.id} withTrip={landing.trip} start={landing.start} /></Catch3D>}
        </main>
    );
}
