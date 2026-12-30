"use client";

import { CSSProperties, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { HUD } from '@/components/ui/HUD';
import { Intro } from '@/components/ui/Intro';

import { BODY_ORDER } from '@/lib/data';
import { accentOf } from '@/lib/bodies';
import { useAppStore } from '@/lib/store';
import { openingLang } from '@/lib/lang';
import { moonParent } from '@/lib/moonSites';
import { t } from '@/lib/i18n';
import { canDraw3D } from '@/lib/webgl';
import { Catch3D } from '@/components/ui/Catch3D';
import { StillView } from '@/components/ui/StillView';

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
    const no3D = useAppStore(s => s.no3D);
    const { setNo3D } = useAppStore(s => s.actions);
    const [ready, setReady] = useState(false);
    const onSurface = landing?.phase === 'surface';

    // Shareable links: /?land=mars (on the ground) or /?trip=mars (the whole flight), and &lang=en or &lang=mn
    useEffect(() => {
        const q = new URLSearchParams(window.location.search);
        const { actions } = useAppStore.getState();
        actions.setLang(openingLang(q));
        if (!canDraw3D()) actions.setNo3D();
        const id = q.get('land');
        const trip = q.get('trip');
        if (moonParent(id)) { window.location.replace(`/satellites${window.location.search}`); return; }
        if (trip) actions.landOn(trip, { direct: true, trip: true });
        else if (id) actions.landOn(id, { direct: true });
        else {
            const p = q.get('planet');                      // /?planet=saturn opens on that planet
            if (p && BODY_ORDER.includes(p)) { actions.selectObject(p); if (q.get('moons') === 'all') setTimeout(() => actions.showMoons(2), 1800); }
            else if (q.has('explore')) actions.selectObject(null);   // straight to the planets
            else actions.startIntro();
        }
        setReady(true);
        return () => { const s = useAppStore.getState(); if (s.intro || s.landing) useAppStore.setState({ intro: false, landing: null }); };
    }, []);

    // The address follows along, so that Back and shared links lead to the same planet
    useEffect(() => {
        if (!ready || intro || landing) return;
        window.history.replaceState(null, '', selected ? `/?planet=${selected}` : '/?explore');
    }, [ready, intro, landing, selected]);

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

            {!ready && <div className="absolute inset-0 z-30 bg-black" />}
            {ready && !landing && (intro ? <Intro /> : <HUD />)}
            {landing && <div className={`absolute inset-0 z-30 bg-black pointer-events-none transition-opacity duration-500 ${landing.phase === 'approach' ? 'opacity-0' : 'opacity-100'}`} />}
            {onSurface && <Catch3D key={landing.id} onFail={setNo3D}><SurfaceView id={landing.id} withTrip={landing.trip} /></Catch3D>}
        </main>
    );
}
