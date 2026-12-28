"use client";

import { Canvas } from '@react-three/fiber';
import { ACESFilmicToneMapping, SRGBColorSpace } from 'three';
import { SolarSystem, TimeDriver } from './SolarSystem';
import { CameraRig, OVERVIEW_DIR, OVERVIEW_DISTANCE } from './CameraRig';
import { useAppStore } from '@/lib/store';
import { SkyBox, StarField } from './StarField';

const START = OVERVIEW_DIR.clone().multiplyScalar(OVERVIEW_DISTANCE).toArray() as [number, number, number];

export default function UniverseCanvas() {
    // Rest the solar system while the visitor is standing on a planet
    const onSurface = useAppStore(s => s.landing?.phase === 'surface');
    return (
        <div className="w-full h-full bg-black">
            <Canvas
                frameloop={onSurface ? 'never' : 'always'}
                dpr={[1, 2]}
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
