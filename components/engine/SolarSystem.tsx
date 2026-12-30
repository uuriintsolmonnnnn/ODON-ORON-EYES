"use client";

import { useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { readAhead } from '@/lib/texture';
import { useAppStore } from '@/lib/store';
import { SOLAR_SYSTEM_DATA } from '@/lib/data';
import { Planet } from './Planet';
import { Orbit } from './Orbit';
import { Moons } from './Moons';

const BODIES = Object.values(SOLAR_SYSTEM_DATA);

/**
 * Advances simulation time. Must be mounted BEFORE everything else in the
 * Canvas so time is updated first each frame (bodies and camera then agree).
 */
export function TimeDriver() {
    useFrame((_, delta) => {
        const s = useAppStore.getState();
        if (s.isPlaying) s.actions.setTime(s.time + Math.min(delta, 0.1) * s.speed);
    }, -4); // negative priority: runs before camera, bodies and HTML labels
    return null;
}

/** Lights the scene from the Sun, draws bodies + orbits. */
export function SolarSystem() {
    useEffect(() => {
        let on = true;
        const h = setTimeout(() => {
            const e = SOLAR_SYSTEM_DATA.earth; useTexture.preload([e.textureUrl!, e.normalUrl!, e.specularUrl!, e.nightUrl!]); useTexture.preload(e.cloudUrl!);
            readAhead(['jupiter', 'saturn', 'mars', 'uranus', 'neptune', 'venus', 'mercury', 'sun', 'moon'].map(k => SOLAR_SYSTEM_DATA[k].textureUrl!), () => on);
        }, 3500);
        return () => { on = false; clearTimeout(h); };
    }, []);

    return (
        <group>
            {/* The Sun is the only real light source; no falloff so outer planets stay visible */}
            <pointLight position={[0, 0, 0]} intensity={3.4} decay={0} distance={0} color="#fff5e8" />
            {/* Faint fill so night sides aren't pure black */}
            <ambientLight intensity={0.04} color="#8fa6ff" />

            {BODIES.filter(b => b.id !== 'sun').map(b => <Orbit key={`orbit-${b.id}`} body={b} />)}
            {BODIES.map(b => <Planet key={b.id} body={b} />)}
            <Moons />
        </group>
    );
}
