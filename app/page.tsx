"use client";

import { CSSProperties, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { HUD } from '@/components/ui/HUD';
import { Intro } from '@/components/ui/Intro';

import { FITSViewer } from '@/components/ui/FITSViewer';
import { PythonLab } from '@/components/ui/PythonLab';
import { accentOf } from '@/lib/bodies';
import { useAppStore } from '@/lib/store';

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
    const [ready, setReady] = useState(false);
    const onSurface = landing?.phase === 'surface';

    // Shareable links: /?land=mars (on the ground) or /?trip=mars (the whole flight), and &lang=en
    useEffect(() => {
        const q = new URLSearchParams(window.location.search);
        const { actions } = useAppStore.getState();
        if (q.get('lang') === 'en') actions.setLang('en');
        const id = q.get('land');
        const trip = q.get('trip');
        if (trip) actions.landOn(trip, { direct: true, trip: true });
        else if (id) actions.landOn(id, { direct: true });
        else if (!q.has('explore')) actions.startIntro();   // /?explore goes straight to the planets
        setReady(true);
    }, []);

    return (
        <main className="w-full h-[100dvh] relative overflow-hidden bg-black selection:bg-[var(--accent)] selection:text-black" style={{ '--accent': accentOf(landing?.id ?? selected) } as CSSProperties}>
            <div className="absolute inset-0 z-0">
                <UniverseCanvas />
            </div>

            {!ready && <div className="absolute inset-0 z-30 bg-black" />}
            {ready && !landing && (intro ? <Intro /> : <HUD />)}
            {landing && <div className={`absolute inset-0 z-30 bg-black pointer-events-none transition-opacity duration-500 ${landing.phase === 'approach' ? 'opacity-0' : 'opacity-100'}`} />}
            {onSurface && <SurfaceView key={landing.id} id={landing.id} withTrip={landing.trip} />}
            <FITSViewer />
            <PythonLab />
        </main>
    );
}
