"use client";

import { useState } from 'react';
import { PerformanceMonitor } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { ACESFilmicToneMapping, SRGBColorSpace } from 'three';
import { SolarSystem, TimeDriver } from './SolarSystem';
import { CameraRig, OVERVIEW_DIR, OVERVIEW_DISTANCE } from './CameraRig';
import { useAppStore } from '@/lib/store';
import { SkyBox, StarField } from './StarField';

const START = OVERVIEW_DIR.clone().multiplyScalar(OVERVIEW_DISTANCE).toArray() as [number, number, number];

export default function UniverseCanvas() {
    // Fewer pixels on slower devices, so motion stays fluid
    const [sharp, setSharp] = useState(1.5);
    // Rest the solar system while the visitor is standing on a planet
    const onSurface = useAppStore(s => s.landing?.phase === 'surface');
    return (
        <div className="w-full h-full bg-black scene-in">
            <Canvas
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
                <PerformanceMonitor bounds={() => [45, 58]} flipflops={2}
                    onDecline={() => setSharp(s => Math.max(0.75, s - 0.25))}
                    onIncline={() => setSharp(s => Math.min(2, s + 0.25))}
                    onFallback={() => setSharp(s => Math.min(1, s))} />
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
