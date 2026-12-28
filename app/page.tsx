"use client";

import { useEffect } from 'react';
import dynamic from 'next/dynamic';
import { HUD } from '@/components/ui/HUD';
import { InfoPanel } from '@/components/ui/InfoPanel';

import { FITSViewer } from '@/components/ui/FITSViewer';
import { PythonLab } from '@/components/ui/PythonLab';
import { SkyFeed } from '@/components/ui/SkyFeed';
import { useAppStore } from '@/lib/store';

// Dynamic import for Three.js component to avoid SSR issues
const UniverseCanvas = dynamic(() => import('@/components/engine/UniverseCanvas'), {
    ssr: false,
    loading: () => <div className="w-full h-full flex items-center justify-center text-white/30">Init 3D Engine...</div>
});

// Loaded only when someone lands
const SurfaceView = dynamic(() => import('@/components/surface/SurfaceView'), {
    ssr: false,
    loading: () => <div className="absolute inset-0 z-40 bg-black" />
});

export default function Home() {
    const landing = useAppStore(s => s.landing);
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
    }, []);

    return (
        <main className="w-full h-screen relative overflow-hidden bg-black selection:bg-blue-500 selection:text-white">
            <div className="absolute inset-0 z-0">
                <UniverseCanvas />
            </div>

            {!landing && <><HUD /><InfoPanel /></>}
            <div className={landing ? 'hidden' : 'contents'}><SkyFeed /></div>
            {landing && <div className={`absolute inset-0 z-30 bg-black pointer-events-none transition-opacity duration-500 ${landing.phase === 'approach' ? 'opacity-0' : 'opacity-100'}`} />}
            {onSurface && <SurfaceView key={landing.id} id={landing.id} withTrip={landing.trip} />}
            <FITSViewer />
            <PythonLab />

            {/* Branding Overlay - Fades out or stays in corner */}
            <div className="absolute bottom-8 right-8 z-10 pointer-events-none text-right opacity-50">
                <h1 className="text-xl font-bold tracking-tighter text-white">
                    ODON ORON <span className="text-blue-400">OPEN LAB</span>
                </h1>
                <p className="text-[10px] text-white/60 uppercase tracking-widest">
                    Mongolia Astronomy Platform
                </p>
            </div>
        </main>
    );
}
