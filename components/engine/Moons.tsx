"use client";

import { Suspense, useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useFrame, useThree } from '@react-three/fiber';
import { Html, useTexture } from '@react-three/drei';
import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, Group, Line, LineBasicMaterial, LineSegments, Matrix4, Mesh, PerspectiveCamera, Points, PointsMaterial, SRGBColorSpace, Vector3 } from 'three';
import { orbitPoint, smallNow, useSmallMoons } from '@/lib/smallMoons';
import { useAppStore } from '@/lib/store';
import { SOLAR_SYSTEM_DATA } from '@/lib/data';
import { getPositions } from '@/lib/ephemeris';
import { KM_TO_UNITS } from '@/lib/kepler';
import { MOON_FILE } from '@/lib/moonFiles';
import { moonAt, moonsOf, refreshMoons } from '@/lib/moonOrbits';
import { Orbiter, WORLDS } from '@/lib/worlds';
import { pxPerUnit } from './Planet';
import { overWords } from './words';

const MIN_PX = 4.5;                // far away they stay visible as small discs
const GAIN: Record<string, number> = { '401': 4, '402': 3 };
/** Everything about a moon lives on the satellites page */
export const moonLink = (world: string, id: string) => `/satellites?at=${world}&id=${id}`;

/** The moons of the chosen planet, where they really are */
export function Moons() {
    const id = useAppStore(s => s.selectedObject), off = useAppStore(s => s.intro || s.cameraMode === 'SKY');
    const list = off ? [] : moonsOf(id);
    useEffect(() => { if (list.length) refreshMoons(id!); }, [id, list.length]);
    return <>{list.map(m => <Moon key={m.id} m={m} world={id!} />)}{!!list.length && <Swarm key={id} world={id!} />}</>;
}

const TAIL = 14;
let round: CanvasTexture | null = null;
function disc() {
    if (round) return round;
    const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.beginPath(); g.arc(16, 16, 11, 0, 7); g.fill();
    return round = new CanvasTexture(c);
}

/** The small moons: dots, because even the best telescopes see them only as points of light */
function Swarm({ world }: { world: string }) {
    const list = useSmallMoons(world), show = useAppStore(s => s.wide === 2), tag = useRef<HTMLDivElement>(null), mark = useRef<Group>(null), hot = useRef<number>(-1);
    const { gl, camera, size } = useThree();
    const [dots, tails, path] = useMemo(() => {
        const n = list.length, tint = new Float32Array(n * 3), tc = new Float32Array(n * TAIL * 6), c = new Color();
        list.forEach((m, i) => {
            c.set(m.back ? '#ffab78' : '#b9d2ff').toArray(tint, i * 3);
            for (let k = 0; k < TAIL; k++) for (const [e, q] of [[0, k], [1, k + 1]]) { const f = 0.5 * (1 - q / TAIL) ** 1.6; tc.set([c.r * f, c.g * f, c.b * f], (i * TAIL * 2 + k * 2 + e) * 3); }
        });
        const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3)).setAttribute('color', new BufferAttribute(tint, 3));
        const p = new Points(g, new PointsMaterial({ map: disc(), alphaTest: 0.02, size: 6, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false }));
        const l = new LineSegments(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(n * TAIL * 6), 3)).setAttribute('color', new BufferAttribute(tc, 3)), new LineBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
        const o = new Line(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(181 * 3), 3)), new LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6, depthWrite: false }));
        p.frustumCulled = l.frustumCulled = o.frustumCulled = false; o.visible = false;
        return [p, l, o] as const;
    }, [list]);
    const tailAt = useRef(NaN), shownPath = useRef(-1), fade = useRef(0);
    useEffect(() => { tailAt.current = NaN; shownPath.current = -1; }, [list]);
    useEffect(() => () => { [dots, tails, path].forEach(o => o.geometry.dispose()); }, [dots, tails, path]);
    const t = useMemo(() => new Vector3(), []);
    useFrame((_, delta) => {
        const s = useAppStore.getState(), P = getPositions(s.time)[world], a = dots.geometry.attributes.position as BufferAttribute;
        fade.current = Math.max(0, Math.min(1, fade.current + (show && !s.landing ? 1 : -2) * Math.min(delta, 0.1) / 1.8));
        dots.visible = tails.visible = fade.current > 0; (dots.material as PointsMaterial).opacity = (tails.material as LineBasicMaterial).opacity = fade.current;
        if (!dots.visible) { path.visible = false; if (tag.current) tag.current.style.opacity = '0'; return; }
        list.forEach((m, i) => { smallNow(m, s.time, t); a.setXYZ(i, t.x, t.y, t.z); }); a.needsUpdate = true;
        dots.position.copy(P); tails.position.copy(P); path.position.copy(P);
        // each tail is the last tenth of a lap; redrawn when time has moved on
        if (!(Math.abs(s.time - tailAt.current) < 0.4)) {
            tailAt.current = s.time; const b = tails.geometry.attributes.position as BufferAttribute;
            list.forEach((m, i) => { for (let k = 0; k <= TAIL; k++) { smallNow(m, s.time - m.period * 0.1 * k / TAIL, t); const at = i * TAIL * 2 + k * 2; if (k < TAIL) b.setXYZ(at, t.x, t.y, t.z); if (k > 0) b.setXYZ(at - 1, t.x, t.y, t.z); } });
            b.needsUpdate = true;
        }
        const i = hot.current; path.visible = i >= 0 && i < list.length;
        if (path.visible && shownPath.current !== i) { shownPath.current = i; const b = path.geometry.attributes.position as BufferAttribute; for (let k = 0; k <= 180; k++) { orbitPoint(list[i], k / 90 * Math.PI, t); b.setXYZ(k, t.x, t.y, t.z); } b.needsUpdate = true; (path.material as LineBasicMaterial).color.set(list[i].back ? '#ffab78' : '#b9d2ff'); }
        if (mark.current && i >= 0 && i < list.length) mark.current.position.fromBufferAttribute(a, i).add(P);
        if (tag.current) { tag.current.style.opacity = i >= 0 ? '1' : '0'; if (i >= 0) tag.current.textContent = list[i].name; }
    }, -2);
    // point at a dot to read its name
    useEffect(() => {
        if (!show) { hot.current = -1; return; }
        const find = (e: PointerEvent) => {
            const r = gl.domElement.getBoundingClientRect(), a = dots.geometry.attributes.position as BufferAttribute; let best = e.pointerType === 'touch' ? 30 : 16; hot.current = -1;
            for (let i = 0; i < a.count; i++) { t.fromBufferAttribute(a, i).add(dots.position).project(camera); const d = Math.hypot((t.x + 1) / 2 * r.width - (e.clientX - r.left), (1 - t.y) / 2 * r.height - (e.clientY - r.top)); if (t.z < 1 && d < best) { best = d; hot.current = i; } }
        };
        window.addEventListener('pointermove', find); window.addEventListener('pointerdown', find);
        return () => { window.removeEventListener('pointermove', find); window.removeEventListener('pointerdown', find); };
    }, [show, dots, camera, gl, t, size]);
    return <><primitive object={tails} /><primitive object={path} /><primitive object={dots} /><group ref={mark}><Html zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}><div ref={tag} className="whitespace-nowrap text-[14px] font-medium text-white" style={{ opacity: 0, transform: 'translate(10px,-22px)', textShadow: '0 0 4px #000, 0 0 8px #000' }} /></Html></group></>;
}

function Moon({ m, world }: { m: Orbiter; world: string }) {
    const place = useRef<Group>(null), ball = useRef<Mesh>(null), tag = useRef<HTMLDivElement>(null);
    const lang = useAppStore(s => s.lang), R = m.size! / 2 * KM_TO_UNITS;
    const t = useMemo(() => ({ p: new Vector3(), q: new Vector3(), up: new Vector3(), x: new Vector3(), z: new Vector3(), m: new Matrix4(), a: new Vector3(), b: new Vector3() }), []);
    const orbit = useMemo(() => {
        const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(361 * 3), 3));
        const l = new Line(g, new LineBasicMaterial({ color: '#cfd6e4', transparent: true, opacity: 0, depthWrite: false })); l.frustumCulled = false; return l;
    }, []);
    const drawn = useRef(NaN), born = useRef(0);
    const router = useRouter(), open = () => { document.body.style.cursor = 'auto'; router.push(moonLink(world, m.id)); };

    useFrame(({ camera, size }, delta) => {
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
        // they come up softly as the planet draws near
        if (pull < 400) born.current = Math.min(1, born.current + Math.min(delta, 0.1) / 2.2);
        const soft = born.current * born.current * (3 - 2 * born.current);
        (orbit.material as LineBasicMaterial).opacity = landing ? 0 : soft * (0.2 + 0.2 * Math.min(1, Math.max(0, (pull - 8) / 10)));
        if (ball.current) {
            // one face always toward the planet
            t.up.crossVectors(t.p, t.q).normalize(); t.x.copy(t.p).normalize().negate(); t.z.crossVectors(t.x, t.up);
            ball.current.quaternion.setFromRotationMatrix(t.m.makeBasis(t.x, t.up, t.z)); ball.current.scale.setScalar(Math.max(1e-9, soft) * R * Math.max(1, MIN_PX / px));
        }
        // the name goes away behind the planet
        const e = tag.current; if (!e) return;
        t.a.copy(g.position).sub(cam.position); t.b.copy(P).sub(cam.position);
        const k = Math.min(1, Math.max(0, t.b.dot(t.a) / t.a.lengthSq())), hid = t.a.multiplyScalar(k).distanceTo(t.b) < SOLAR_SYSTEM_DATA[world].radius;
        const tiny = t.p.length() * pxPerUnit(cam, size.height, cam.position.distanceTo(P)) < 34;       // squeezed against the planet
        const out = hid || landing || tiny || overWords(g.position, cam, size, world);
        e.style.opacity = out ? '0' : soft.toFixed(2); e.style.pointerEvents = out ? 'none' : 'auto';
    }, -2);
    return (
        <>
            <primitive object={orbit} />
            <group ref={place}>
                <Suspense fallback={null}><Ball m={m} meshRef={ball} onClick={open} /></Suspense>
                <Html zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
                    <div ref={tag} onClick={open} className="relative cursor-pointer select-none" style={{ opacity: 0, transition: 'opacity .5s' }}>
                        <span className="absolute whitespace-nowrap text-[14px] font-medium text-white/90 hover:text-white p-2" style={{ left: 4, top: -18, textShadow: '0 0 4px #000, 0 0 8px #000' }}>{m.name[lang]}</span>
                    </div>
                </Html>
            </group>
        </>
    );
}

function Ball({ m, meshRef, onClick }: { m: Orbiter; meshRef: React.RefObject<Mesh>; onClick: () => void }) {
    const tex = useTexture(`/textures/moons/small/${MOON_FILE[m.id]}.webp`), gl = useThree(s => s.gl);
    const color = useMemo(() => new Color(1, 1, 1).multiplyScalar(GAIN[m.id] ?? 1), [m]);
    if (tex.colorSpace !== SRGBColorSpace) { tex.colorSpace = SRGBColorSpace; tex.anisotropy = gl.capabilities.getMaxAnisotropy(); tex.needsUpdate = true; }
    return (
        <mesh ref={meshRef} onClick={e => { if (e.delta > 5) return; e.stopPropagation(); onClick(); }}
            onPointerOver={e => { e.stopPropagation(); document.body.style.cursor = 'pointer'; }} onPointerOut={() => { document.body.style.cursor = 'auto'; }}>
            <sphereGeometry args={[1, 48, 32]} /><meshStandardMaterial map={tex} color={color} roughness={1} metalness={0} />
        </mesh>
    );
}
