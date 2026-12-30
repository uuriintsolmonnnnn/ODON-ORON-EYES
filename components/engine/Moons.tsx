"use client";

import { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html, useTexture } from '@react-three/drei';
import { BufferAttribute, BufferGeometry, Color, Group, Line, LineBasicMaterial, Matrix4, Mesh, PerspectiveCamera, SRGBColorSpace, Vector3 } from 'three';
import { useAppStore } from '@/lib/store';
import { SOLAR_SYSTEM_DATA } from '@/lib/data';
import { getPositions } from '@/lib/ephemeris';
import { KM_TO_UNITS } from '@/lib/kepler';
import { MOON_FILE } from '@/lib/moonFiles';
import { moonAt, moonsOf, refreshMoons } from '@/lib/moonOrbits';
import { Orbiter, WORLDS } from '@/lib/worlds';
import { pxPerUnit } from './Planet';

const MIN_PX = 4;                  // far away they stay visible as small discs
const GAIN: Record<string, number> = { '401': 4, '402': 3 };
/** Everything about a moon lives on the satellites page */
export const moonLink = (world: string, id: string) => `/satellites?at=${world}&id=${id}`;

/** The moons of the chosen planet, where they really are */
export function Moons() {
    const id = useAppStore(s => s.selectedObject), off = useAppStore(s => s.intro || s.cameraMode === 'SKY');
    const list = off ? [] : moonsOf(id);
    useEffect(() => { if (list.length) refreshMoons(id!); }, [id, list.length]);
    return <>{list.map(m => <Moon key={m.id} m={m} world={id!} />)}</>;
}

function Moon({ m, world }: { m: Orbiter; world: string }) {
    const place = useRef<Group>(null), ball = useRef<Mesh>(null), tag = useRef<HTMLDivElement>(null);
    const lang = useAppStore(s => s.lang), R = m.size! / 2 * KM_TO_UNITS;
    const t = useMemo(() => ({ p: new Vector3(), q: new Vector3(), up: new Vector3(), x: new Vector3(), z: new Vector3(), m: new Matrix4(), a: new Vector3(), b: new Vector3() }), []);
    const orbit = useMemo(() => {
        const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(361 * 3), 3));
        const l = new Line(g, new LineBasicMaterial({ color: '#cfd6e4', transparent: true, opacity: 0, depthWrite: false })); l.frustumCulled = false; return l;
    }, []);
    const drawn = useRef(NaN);
    const open = () => { window.location.href = moonLink(world, m.id); };

    useFrame(({ camera, size }) => {
        const g = place.current; if (!g) return;
        const { time, landing } = useAppStore.getState(), P = getPositions(time)[world], cam = camera as PerspectiveCamera;
        moonAt(world, m.id, time, t.p); moonAt(world, m.id, time + 1 / 144, t.q);
        g.position.copy(P).add(t.p);
        // one lap, drawn again when time has moved on
        const r = t.p.length() / KM_TO_UNITS, lap = 2 * Math.PI * Math.sqrt(r ** 3 / WORLDS[world].gm) / 86400;
        if (!(Math.abs(time - drawn.current) < lap * 20)) {
            drawn.current = time; const a = orbit.geometry.attributes.position as BufferAttribute;
            for (let i = 0; i <= 360; i++) { moonAt(world, m.id, time + lap * i / 360, t.a); a.setXYZ(i, t.a.x, t.a.y, t.a.z); }
            a.needsUpdate = true;
        }
        orbit.position.copy(P);
        const dist = cam.position.distanceTo(g.position), ppu = pxPerUnit(cam, size.height, dist), px = R * ppu;
        const pull = cam.position.distanceTo(P) / SOLAR_SYSTEM_DATA[world].radius;      // how far back we are, in planet radii
        (orbit.material as LineBasicMaterial).opacity = landing ? 0 : 0.12 + 0.3 * Math.min(1, Math.max(0, (pull - 6) / 8));
        if (ball.current) {
            // one face always toward the planet
            t.up.crossVectors(t.p, t.q).normalize(); t.x.copy(t.p).normalize().negate(); t.z.crossVectors(t.x, t.up);
            ball.current.quaternion.setFromRotationMatrix(t.m.makeBasis(t.x, t.up, t.z)); ball.current.scale.setScalar(R * Math.max(1, MIN_PX / px));
        }
        // the name goes away behind the planet
        const e = tag.current; if (!e) return;
        t.a.copy(g.position).sub(cam.position); t.b.copy(P).sub(cam.position);
        const k = Math.min(1, Math.max(0, t.b.dot(t.a) / t.a.lengthSq())), hid = t.a.multiplyScalar(k).distanceTo(t.b) < SOLAR_SYSTEM_DATA[world].radius;
        e.style.opacity = hid || landing ? '0' : '1'; e.style.pointerEvents = hid || landing ? 'none' : 'auto';
    }, -2);
    return (
        <>
            <primitive object={orbit} />
            <group ref={place}>
                <Suspense fallback={null}><Ball m={m} meshRef={ball} onClick={open} /></Suspense>
                <Html zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
                    <div ref={tag} onClick={open} className="relative cursor-pointer select-none" style={{ opacity: 0 }}>
                        <span className="absolute whitespace-nowrap text-[14px] font-medium text-white/90 hover:text-white p-2" style={{ left: 4, top: -18, textShadow: '0 0 4px #000, 0 0 8px #000' }}>{m.name[lang]}</span>
                    </div>
                </Html>
            </group>
        </>
    );
}

function Ball({ m, meshRef, onClick }: { m: Orbiter; meshRef: React.RefObject<Mesh>; onClick: () => void }) {
    const tex = useTexture(`/textures/moons/${MOON_FILE[m.id]}.webp`), gl = useThree(s => s.gl);
    const color = useMemo(() => new Color(1, 1, 1).multiplyScalar(GAIN[m.id] ?? 1), [m]);
    if (tex.colorSpace !== SRGBColorSpace) { tex.colorSpace = SRGBColorSpace; tex.anisotropy = gl.capabilities.getMaxAnisotropy(); tex.needsUpdate = true; }
    return (
        <mesh ref={meshRef} onClick={e => { if (e.delta > 5) return; e.stopPropagation(); onClick(); }}
            onPointerOver={e => { e.stopPropagation(); document.body.style.cursor = 'pointer'; }} onPointerOut={() => { document.body.style.cursor = 'auto'; }}>
            <sphereGeometry args={[1, 48, 32]} /><meshStandardMaterial map={tex} color={color} roughness={1} metalness={0} />
        </mesh>
    );
}
