"use client";

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferAttribute, BufferGeometry, Color, Line, PerspectiveCamera } from 'three';
import { useAppStore } from '@/lib/store';
import { CelestialBodyData } from '@/lib/data';
import { getPositions } from '@/lib/ephemeris';
import { AU_SCALE, jplElementsAt, moonElementsAt, sampleOrbit, toScene } from '@/lib/kepler';
import { createOrbitMaterial } from '@/lib/shaders';
import { pxPerUnit } from './Planet';

const SEGMENTS = 512;

/**
 * NASA-Eyes-style orbit: drawn from the body's real (osculating) elements,
 * bright just behind the planet and fading out ahead of it.
 */
export function Orbit({ body }: { body: CelestialBodyData }) {
    const isMoon = body.id === 'moon';
    const material = useMemo(() => createOrbitMaterial('#' + new Color(body.orbitColor || body.color).lerp(new Color('#b9bcc4'), 0.6).getHexString()), [body]);
    const line = useMemo(() => {
        const l = new Line(new BufferGeometry(), material);
        l.frustumCulled = false;
        l.renderOrder = 1;
        return l;
    }, [material]);
    const builtAt = useRef(Number.NaN);

    const elementsAt = (days: number) => {
        if (isMoon) return moonElementsAt(days);
        return jplElementsAt(body.jpl!, days);
    };

    const build = (days: number) => {
        const { a, e, I, Om, w } = elementsAt(days);
        const { pts, phase } = sampleOrbit(a, e, I, Om, w, SEGMENTS);
        const pos = new Float32Array(pts.length * 3);
        const ph = new Float32Array(pts.length);
        // phase measured as mean longitude (Ω + ω + M) so it stays consistent while elements drift
        const base = (Om + w) / 360;
        pts.forEach((p, k) => {
            const s = toScene(p, AU_SCALE);
            pos[k * 3] = s[0]; pos[k * 3 + 1] = s[1]; pos[k * 3 + 2] = s[2];
            ph[k] = base + phase[k];
        });
        const g = line.geometry;
        g.setAttribute('position', new BufferAttribute(pos, 3));
        g.setAttribute('phase', new BufferAttribute(ph, 1));
        g.computeBoundingSphere();
    };

    useFrame((state) => {
        const { time, selectedObject } = useAppStore.getState();
        // Elements drift slowly; rebuild occasionally (Moon's precess fast)
        if (!(Math.abs(time - builtAt.current) < (isMoon ? 15 : 3650))) {
            build(time);
            builtAt.current = time;
        }
        const P = getPositions(time);
        if (isMoon) line.position.copy(P.earth);

        const el = elementsAt(time);
        material.uniforms.current.value = (el.Om + el.w + el.M) / 360;

        // Fade the orbit out when we are close to the body, so the line
        // doesn't slice through the planet in close-up views.
        const cam = state.camera as PerspectiveCamera;
        const d = cam.position.distanceTo(P[body.id]);
        const orbitR = el.a * AU_SCALE;
        let op = Math.min(1, Math.max(0, (d / orbitR - 0.004) / 0.05));

        if (isMoon) {
            const dE = cam.position.distanceTo(P.earth);
            const sepPx = orbitR * pxPerUnit(cam, state.size.height, dE);
            op *= Math.min(1, Math.max(0, (sepPx - 22) / 30));
        }
        if (selectedObject && selectedObject !== body.id) op *= 0.7;
        if (useAppStore.getState().cameraMode === 'SKY') op = (body.id === 'earth' || isMoon) ? 0 : op * 0.35;
        if (useAppStore.getState().intro) op = 0;
        material.uniforms.opacity.value = op;
        line.visible = op > 0.01;
    }, -2);

    return <primitive object={line} />;
}
