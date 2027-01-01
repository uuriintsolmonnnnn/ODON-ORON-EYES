"use client";

import { useEffect, useRef, useState } from 'react';
import { PerformanceMonitor } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { ACESFilmicToneMapping, SRGBColorSpace } from 'three';
import { SolarSystem, TimeDriver } from './SolarSystem';
import { CameraRig, OVERVIEW_DIR, OVERVIEW_DISTANCE } from './CameraRig';
import { useAppStore } from '@/lib/store';
import { SkyBox, StarField } from './StarField';
import { frameBounds } from '@/lib/quality';
import { loadSky, loadTex, mapOf } from '@/lib/tex';
import { loadStars } from '@/lib/stars';
import { useBoot } from '@/lib/boot';
import { SOLAR_SYSTEM_DATA } from '@/lib/data';

const START = OVERVIEW_DIR.clone().multiplyScalar(OVERVIEW_DISTANCE).toArray() as [number, number, number];

/** Says when every picture is in place and the frames come quickly */
function Calm() {
    const loaded = useRef(false), n = useRef(0), begun = useRef(0);
    useEffect(() => {
        const pics = Object.values(SOLAR_SYSTEM_DATA).flatMap(b => [...(b.textureUrl ? [mapOf(b.textureUrl)] : []), ...(b.ring?.textureUrl ? [b.ring.textureUrl] : [])]);
        void Promise.allSettled([loadSky(), loadStars(), ...['/textures/earth_lights.png', '/textures/earth_clouds.png', ...pics].map(p => typeof p === 'string' ? loadTex(p) : loadTex(...p))]).then(() => { loaded.current = true; begun.current = performance.now(); });
    }, []);
    useFrame((_, dt) => {
        if (useBoot.getState().map || !loaded.current) return;
        n.current = dt < 0.055 ? n.current + 1 : 0;
        if (n.current >= 5 || performance.now() - begun.current > 900) useBoot.setState({ map: true });
    });
    return null;
}

export default function UniverseCanvas() {
    // Fewer pixels on slower devices, so motion stays fluid
    const [sharp, setSharp] = useState(1.75), [judge, setJudge] = useState(false), up = useBoot(s => s.map && s.close);
    // the first seconds are busy on every device: they say nothing about its speed
    useEffect(() => { if (!up) return; const h = setTimeout(() => setJudge(true), 4000); return () => clearTimeout(h); }, [up]);
    // Rest the solar system while the visitor is standing on a planet
    const onSurface = useAppStore(s => s.landing?.phase === 'surface' || s.covered);
    return (
        <div className="w-full h-full bg-black">
            <Canvas
                onCreated={({ gl }) => { gl.debug.checkShaderErrors = false; }}         // asking for errors makes the page wait for the graphics chip
                frameloop={onSurface ? 'never' : 'always'}
                dpr={[Math.min(1, sharp), sharp]}
                // True-scale bodies (thousands of km) and whole orbits (billions of km)
                // share one scene, so we need a tiny near plane + logarithmic depth.
                camera={{ position: START, fov: 45, near: 1e-6, far: 1e7 }}
                gl={{
                    antialias: true,
                    logarithmicDepthBuffer: true,
                    toneMapping: ACESFilmicToneMapping,
                    toneMappingExposure: 1.05,
                    outputColorSpace: SRGBColorSpace,
                }}
            >
                {/* Only ever steps down, and only on a device that is truly slow */}
                <Calm />
                {judge && <PerformanceMonitor bounds={frameBounds} onDecline={() => setSharp(s => Math.max(1, s - 0.25))} />}
                <color attach="background" args={['#000004']} />
                <TimeDriver />
                <SkyBox />
                <StarField />
                <SolarSystem />
                <CameraRig />
            </Canvas>
        </div>
    );
}
