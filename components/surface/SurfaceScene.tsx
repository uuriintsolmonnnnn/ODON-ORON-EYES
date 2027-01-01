"use client";

import { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import {
    BackSide, BufferAttribute, BufferGeometry, CanvasTexture, Color, DirectionalLight, DoubleSide, FogExp2, Group, HemisphereLight, IcosahedronGeometry, InstancedMesh,
    MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PerspectiveCamera, PlaneGeometry, Points, Quaternion, RingGeometry, ShaderMaterial, SRGBColorSpace, Texture, Vector3,
} from 'three';
import { FallPoint, makeFall } from '@/lib/experience';
import { mergeVertices } from 'three-stdlib';
import { SOLAR_SYSTEM_DATA } from '@/lib/data';
import { jumpOf } from '@/lib/moonSites';
import { azEl, JUMP_SPEED, makeHeight, rng, SurfaceSite } from '@/lib/surface';
import { Nature } from './Nature';
import { NightSky, NightState } from './NightSky';
import type { Fx } from '@/lib/weather';
import { HeatHaze, WeatherLayer } from './Weather';
import { frost } from './shaders';
import { DustDevils, Hail, HammerFeather } from './Phenomena';
import { clarity } from '@/lib/localSky';
import { CLOUD_FRAG, CLOUD_VERT, GROUND_COLOR, GROUND_DECL, GROUND_GLOW, GROUND_NORMAL, NOISE, SKY_FRAG, SKY_VERT } from './shaders';

const EYE = 1.7;
const WALK_LIMIT = 110;           // metres from the landing spot
const DESCENT_S = 7;
const DESCENT_FROM = 900;         // metres

/** Live input + read-outs shared with the HTML overlay (no React re-renders) */
export interface SurfaceControls {
    forward: number; strafe: number; run: boolean; jump: boolean;
    dx: number; dy: number;
    onAltitude?: (m: number) => void;
    onReady?: () => void;
    onStepOut?: () => void;
    onJump?: (m: number) => void;
    /** leaving the ground where a jump lasts long: how many times faster we show it */
    onLift?: (faster: number) => void;
    onStep?: (strength: number) => void;
    onFall?: (q: FallPoint) => void;
    onFallEnd?: () => void;
    /** turn the head somewhere (degrees), and zoom */
    aim?: { az: number; alt: number; fov?: number } | null;
    zoom?: number;
    /** counters: each new value starts the show again */
    drop: { current: number }; sunShow: { current: number };
}

/** Looking around: glides after the pointer, or slowly toward something worth seeing */
interface Gaze { yaw: number; pitch: number; toYaw: number; toPitch: number; fov: number; slow: number }
const FOV = 62;
const newGaze = (site: SurfaceSite): Gaze => { const y = -MathUtils.degToRad(site.view.az), p = MathUtils.degToRad(site.view.pitch); return { yaw: y, pitch: p, toYaw: y, toPitch: p, fov: FOV, slow: 0 }; };
function gaze(g: Gaze, ctl: SurfaceControls, cam: PerspectiveCamera, dt: number) {
    if (ctl.aim) {
        const a = ctl.aim, want = -MathUtils.degToRad(a.az); ctl.aim = null;
        g.toYaw = g.yaw + MathUtils.euclideanModulo(want - g.yaw + Math.PI, Math.PI * 2) - Math.PI; g.toPitch = MathUtils.degToRad(a.alt); g.fov = a.fov ?? FOV; g.slow = 3.5;
    }
    if (ctl.dx || ctl.dy) g.slow = 0;
    const fine = cam.fov / FOV;
    g.toYaw -= ctl.dx * fine; ctl.dx = 0;
    g.toPitch = MathUtils.clamp(g.toPitch - ctl.dy * fine, -1.45, 1.45); ctl.dy = 0;
    if (ctl.zoom) { g.fov = MathUtils.clamp(g.fov * ctl.zoom, 12, 78); ctl.zoom = 0; }
    g.slow = Math.max(0, g.slow - dt);
    const k = 1 - Math.exp(-(g.slow > 0 ? 2.4 : 14) * dt);
    g.yaw += (g.toYaw - g.yaw) * k; g.pitch += (g.toPitch - g.pitch) * k;
    if (Math.abs(cam.fov - g.fov) > 0.01) { cam.fov += (g.fov - cam.fov) * (1 - Math.exp(-3 * dt)); cam.updateProjectionMatrix(); }
}

/** Ring-shaped grid: centimetre-level detail underfoot, kilometres at the edge */
function polarGrid(rings: number, segs: number, r0: number, r1: number) {
    const pos = new Float32Array((rings * segs + 1) * 3);
    for (let i = 0; i < rings; i++) {
        const r = r0 * Math.pow(r1 / r0, i / (rings - 1));
        for (let j = 0; j < segs; j++) {
            const a = ((j + (i % 2) * 0.5) / segs) * Math.PI * 2, k = (i * segs + j + 1) * 3;
            pos[k] = Math.cos(a) * r; pos[k + 2] = Math.sin(a) * r;
        }
    }
    const idx: number[] = [];
    for (let j = 0; j < segs; j++) idx.push(0, 1 + ((j + 1) % segs), 1 + j);
    for (let i = 0; i < rings - 1; i++) for (let j = 0; j < segs; j++) {
        const n = (j + 1) % segs, a = 1 + i * segs + j, b = 1 + i * segs + n, c = a + segs, d = b + segs;
        if (i % 2) idx.push(a, b, d, a, d, c + (0)); else idx.push(a, b, c, b, d, c);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setIndex(idx);
    return g;
}

function Ground({ site, height }: { site: SurfaceSite; height: (x: number, z: number) => number }) {
    const t = site.terrain!;
    const geo = useMemo(() => {
        const g = polarGrid(220, 320, 0.6, 9000);
        const p = g.attributes.position as BufferAttribute;
        for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
        g.computeVertexNormals();
        return g;
    }, [height]);
    const mat = useMemo(() => {
        const m = new MeshStandardMaterial({ roughness: 1, metalness: 0 });
        m.onBeforeCompile = (s) => {
            Object.assign(s.uniforms, {
                colA: { value: new Color(t.colorA) }, colB: { value: new Color(t.colorB) },
                strata: { value: t.strata ?? 0 }, slabs: { value: t.slabs ?? 0 },
                pebbles: { value: t.pebbles }, ripples: { value: t.ripples ?? 0 }, lava: { value: t.lava ?? 0 },
                green: { value: t.green ?? 0 }, frost, snowY: { value: t.snow ?? 1e5 }, waterY: { value: t.lake?.level ?? -1e5 },
            });
            s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
            s.fragmentShader = GROUND_DECL + s.fragmentShader
                .replace('#include <color_fragment>', GROUND_COLOR)
                .replace('#include <emissivemap_fragment>', GROUND_GLOW)
                .replace('#include <normal_fragment_maps>', GROUND_NORMAL);
        };
        return m;
    }, [t]);
    useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);
    return <mesh geometry={geo} material={mat} receiveShadow castShadow />;
}

/** A boulder: a sphere chipped by random planes, then roughened */
function boulder(seed: number, detail: number) {
    const r = rng(seed), planes: Vector3[] = [], cut: number[] = [];
    for (let i = 0; i < 13; i++) {
        planes.push(new Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize());
        cut.push(0.5 + r() * 0.34);
    }
    const raw = new IcosahedronGeometry(1, detail);
    raw.deleteAttribute('uv'); raw.deleteAttribute('normal');
    const g = mergeVertices(raw, 1e-4) as BufferGeometry;
    const p = g.attributes.position as BufferAttribute, v = new Vector3();
    for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).normalize();
        let d = 0.95;
        planes.forEach((n, k) => { const c = n.dot(v); if (c > 0.05) d = Math.min(d, cut[k] / c); });
        d *= 1 + 0.035 * Math.sin(v.x * 9 + seed) * Math.sin(v.y * 11) * Math.sin(v.z * 8 + seed);
        v.multiplyScalar(d);
        p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
}

function Rocks({ site, height }: { site: SurfaceSite; height: (x: number, z: number) => number }) {
    const t = site.terrain!;
    const refs = useRef<(InstancedMesh | null)[]>([]);
    // Shapes 0–2: many small stones, light geometry. Shapes 3–5: few big boulders, fine geometry.
    const shapes = useMemo(() => [1, 2, 3, 4, 5, 6].map(k => boulder(k * 31 + t.seed, k <= 3 ? 2 : 7)), [t]);
    const counts = useMemo(() => shapes.map((_, k) => Math.floor(t.rocks / 3 * (k < 3 ? 0.88 : 0.12))), [shapes, t]);
    const mat = useMemo(() => {
        const m = new MeshStandardMaterial({ roughness: 1, metalness: 0 });
        m.onBeforeCompile = (sh) => {
            Object.assign(sh.uniforms, { colA: { value: new Color(t.colorA) }, colB: { value: new Color(t.colorB) }, strata: { value: 0 }, slabs: { value: 0 }, pebbles: { value: 0 }, ripples: { value: 0 }, lava: { value: 0 }, green: { value: 0 }, snowY: { value: 1e5 }, waterY: { value: -1e5 } });
            sh.vertexShader = 'varying vec3 vW; varying vec3 vWN;\n' + sh.vertexShader.replace('#include <begin_vertex>',
                '#include <begin_vertex>\nvW = (instanceMatrix * vec4(position, 1.0)).xyz; vWN = normalize(mat3(instanceMatrix) * normal);');
            sh.fragmentShader = GROUND_DECL + 'varying vec3 vWN;\n' + sh.fragmentShader
                .replace('#include <color_fragment>', `#include <color_fragment>
                {
                    vec2 a = vW.xy + vW.z*0.7, b = vW.zy - vW.x*0.6;
                    float n = vn(a*7.0)*0.5 + vn(b*17.0)*0.3 + vn(a*43.0)*0.2;
                    diffuseColor.rgb *= 0.62 + 0.75*n;
                    float dust = smoothstep(0.35, 0.95, vWN.y + (n-0.5)*0.7); // soil settles on top
                    diffuseColor.rgb = mix(diffuseColor.rgb, mix(colA, colB, 0.6), dust*0.6);
                }`)
                .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
                {
                    float d = length(cameraPosition - vW);
                    if (d < 22.0) {
                        vec3 q = vW*13.0, q2 = vW*37.0;
                        vec3 j = vec3(vn(q.yz), vn(q.zx+9.0), vn(q.xy+21.0)) - 0.5 + 0.5*(vec3(vn(q2.yz), vn(q2.zx+9.0), vn(q2.xy+21.0)) - 0.5);
                        normal = normalize(normal + (viewMatrix*vec4(j,0.0)).xyz*0.75*smoothstep(22.0, 9.0, d));
                    }
                }`);
        };
        return m;
    }, [t]);
    useEffect(() => {
        const r = rng(t.seed), o = new Object3D(), base = new Color(t.rockColor), c = new Color();
        refs.current.forEach((mesh, k) => {
            if (!mesh) return;
            for (let i = 0; i < counts[k]; i++) {
                const a = r() * Math.PI * 2, d = (k < 3 ? 2.2 : 9) + Math.pow(r(), 1.7) * 190;
                const x = Math.cos(a) * d, z = Math.sin(a) * d;
                let q = k < 3 ? 0.04 + Math.pow(r(), 2.4) * 0.26 : 0.3 + Math.pow(r(), 3) * 1.5;
                if (Math.hypot(x - PROP[0], z - PROP[1]) < 5) q = Math.min(q, 0.12);
                o.position.set(x, height(x, z) + q * t.rockFlat * 0.12, z);
                o.rotation.set(r() * 0.5, r() * 6.3, r() * 0.5);
                o.scale.set(q * (0.8 + r() * 0.6), q * t.rockFlat * (0.8 + r() * 0.5), q * (0.8 + r() * 0.6));
                o.updateMatrix();
                mesh.setMatrixAt(i, o.matrix);
                mesh.setColorAt(i, c.copy(base).multiplyScalar(0.75 + r() * 0.5));
            }
            mesh.instanceMatrix.needsUpdate = true;
            if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
            mesh.computeBoundingSphere();
        });
    }, [t, counts, height]);
    useEffect(() => () => { mat.dispose(); shapes.forEach(g => g.dispose()); }, [mat, shapes]);
    return <>
        {shapes.map((g, i) => (
            <instancedMesh key={i} ref={el => { refs.current[i] = el; }} args={[g, mat, counts[i]]} castShadow receiveShadow />
        ))}
    </>;
}

/* ---- Traces of you: footprints and your own shadow ---- */

const PRINTS = 260;
/** Written by the walker, read by the drawing components */
export const body = { x: 0, z: 0, lift: 0, yaw: 0, steps: [] as { x: number; z: number; yaw: number; left: boolean }[] };

function Footprints({ strength, height }: { strength: number; height: (x: number, z: number) => number }) {
    const ref = useRef<InstancedMesh>(null);
    const n = useRef(0);
    const tex = useMemo(() => {
        const c = document.createElement('canvas'); c.width = 64; c.height = 128;
        const g = c.getContext('2d')!;
        g.filter = 'blur(1.5px)'; g.fillStyle = 'rgba(0,0,0,.85)';
        g.beginPath(); g.ellipse(32, 42, 21, 34, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(32, 98, 16, 22, 0, 0, 7); g.fill(); g.fillRect(19, 60, 26, 30);
        g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.55)';
        for (let y = 14; y < 118; y += 11) g.fillRect(12, y, 40, 5); // treads
        return new CanvasTexture(c);
    }, []);
    const geo = useMemo(() => new PlaneGeometry(0.15, 0.34).rotateX(-Math.PI / 2), []);
    useEffect(() => { if (ref.current) ref.current.count = 0; body.steps.length = 0; }, []);
    useFrame(() => {
        const m = ref.current; if (!m || !body.steps.length) return;
        const o = new Object3D();
        for (const s of body.steps.splice(0)) {
            const side = s.left ? -0.13 : 0.13;
            const x = s.x + Math.cos(s.yaw) * side, z = s.z - Math.sin(s.yaw) * side, e = 0.15;
            o.position.set(x, height(x, z) + 0.018, z);
            o.rotation.order = 'YXZ';
            o.rotation.set(Math.atan2(height(x - Math.sin(s.yaw) * e, z - Math.cos(s.yaw) * e) - height(x + Math.sin(s.yaw) * e, z + Math.cos(s.yaw) * e), 2 * e), s.yaw, 0);
            o.updateMatrix(); m.setMatrixAt(n.current % PRINTS, o.matrix); n.current++;
        }
        m.count = Math.min(n.current, PRINTS); m.instanceMatrix.needsUpdate = true;
    });
    return (
        <instancedMesh ref={ref} args={[geo, undefined, PRINTS]} frustumCulled={false} renderOrder={1}>
            <meshBasicMaterial map={tex} transparent opacity={strength} depthWrite={false} polygonOffset polygonOffsetFactor={-6} polygonOffsetUnits={-6} />
        </instancedMesh>
    );
}

/** Your shadow, cast by the real Sun direction and draped over the ground */
function MyShadow({ sun, height, astronaut }: { sun: Vector3; height: (x: number, z: number) => number; astronaut: boolean }) {
    const W = 6, H = 20;
    const ref = useRef<Mesh>(null);
    const tex = useMemo(() => {
        const c = document.createElement('canvas'); c.width = 128; c.height = 256;
        const g = c.getContext('2d')!; g.filter = 'blur(2px)'; g.fillStyle = '#000'; g.lineCap = 'round'; g.strokeStyle = '#000';
        const k = astronaut ? 1 : 0.72;
        g.beginPath(); g.arc(64, 34, 26 * k, 0, 7); g.fill();
        g.beginPath(); g.roundRect(64 - 34 * k, 56, 68 * k, 100, 18); g.fill();
        g.lineWidth = 24 * k; g.beginPath(); g.moveTo(64 - 34 * k, 74); g.lineTo(64 - 44 * k, 150); g.moveTo(64 + 34 * k, 74); g.lineTo(64 + 44 * k, 150); g.stroke();
        g.lineWidth = 28 * k; g.beginPath(); g.moveTo(50, 150); g.lineTo(46, 248); g.moveTo(78, 150); g.lineTo(82, 248); g.stroke();
        return new CanvasTexture(c);
    }, [astronaut]);
    const geo = useMemo(() => new PlaneGeometry(1, 1, W, H), []);
    const mat = useMemo(() => new MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.72, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), [tex]);
    useFrame(() => {
        const m = ref.current; if (!m) return;
        m.visible = sun.y > 0.07; if (!m.visible) return;
        const p = geo.attributes.position as BufferAttribute, uv = geo.attributes.uv as BufferAttribute;
        const flat = Math.hypot(sun.x, sun.z), sx = -sun.x / flat, sz = -sun.z / flat, len = flat / sun.y;
        for (let i = 0; i < p.count; i++) {
            const h = uv.getY(i) * 1.85 + body.lift, w = (uv.getX(i) - 0.5) * 0.92;
            const x = body.x + sx * h * len - sz * w, z = body.z + sz * h * len + sx * w;
            p.setXYZ(i, x, height(x, z) + 0.03, z);
        }
        p.needsUpdate = true;
    });
    return <mesh ref={ref} geometry={geo} material={mat} frustumCulled={false} renderOrder={2} />;
}

/** A generic small lander, about 4 m tall, for a sense of scale */
function Lander({ position, rotation }: { position: [number, number, number]; rotation: number }) {
    const gold = <meshStandardMaterial color="#d9a441" metalness={0.65} roughness={0.38} flatShading />;
    const white = <meshStandardMaterial color="#e6e8ec" metalness={0.15} roughness={0.55} flatShading />;
    const dark = <meshStandardMaterial color="#33363c" metalness={0.5} roughness={0.5} />;
    return (
        <group position={position} rotation={[0, rotation, 0]}>
            <mesh position={[0, 1.55, 0]} castShadow receiveShadow><cylinderGeometry args={[1.55, 1.7, 0.95, 8]} />{gold}</mesh>
            <mesh position={[0, 2.6, 0]} castShadow receiveShadow><cylinderGeometry args={[0.8, 1.25, 1.2, 8]} />{white}</mesh>
            <mesh position={[0, 0.85, 0]} castShadow><coneGeometry args={[0.55, 0.7, 20, 1, true]} /><meshStandardMaterial color="#33363c" metalness={0.5} roughness={0.5} side={DoubleSide} /></mesh>
            <mesh position={[0, 2.65, 1.06]} rotation={[-0.35, 0, 0]}><circleGeometry args={[0.27, 24]} /><meshStandardMaterial color="#0d1a2c" metalness={0.6} roughness={0.15} /></mesh>
            {[0, 1, 2, 3].map(i => (
                <group key={i} rotation={[0, i * Math.PI / 2 + Math.PI / 4, 0]}>
                    <mesh position={[2.0, 0.95, 0]} rotation={[0, 0, 0.62]} castShadow><cylinderGeometry args={[0.06, 0.06, 2.2, 8]} />{dark}</mesh>
                    <mesh position={[1.75, 0.55, 0]} rotation={[0, 0, 1.12]} castShadow><cylinderGeometry args={[0.04, 0.04, 1.7, 8]} />{dark}</mesh>
                    <mesh position={[2.64, 0.06, 0]} castShadow receiveShadow><cylinderGeometry args={[0.42, 0.34, 0.12, 20]} />{gold}</mesh>
                </group>
            ))}
            <mesh position={[0.35, 3.75, 0]} castShadow><cylinderGeometry args={[0.02, 0.02, 1.2, 6]} />{dark}</mesh>
            <mesh position={[-0.35, 3.5, 0]} rotation={[0.7, 0, 0.5]} castShadow>
                <sphereGeometry args={[0.45, 20, 8, 0, Math.PI * 2, 0, 0.9]} />
                <meshStandardMaterial color="#e6e8ec" roughness={0.5} side={DoubleSide} />
            </mesh>
        </group>
    );
}

/** On Earth you come home to a ger */
function Ger({ position, rotation }: { position: [number, number, number]; rotation: number }) {
    const felt = <meshStandardMaterial color="#f1ece0" roughness={0.95} />;
    const rope = <meshStandardMaterial color="#b08a57" roughness={0.9} />;
    return (
        <group position={position} rotation={[0, rotation, 0]}>
            <mesh position={[0, 0.7, 0]} castShadow receiveShadow><cylinderGeometry args={[2.9, 2.95, 1.7, 48]} />{felt}</mesh>
            <mesh position={[0, 2.1, 0]} castShadow receiveShadow><cylinderGeometry args={[0.6, 3.02, 1.1, 48]} />{felt}</mesh>
            <mesh position={[0, 2.68, 0]} castShadow><cylinderGeometry args={[0.5, 0.62, 0.14, 24]} /><meshStandardMaterial color="#c2571a" roughness={0.7} /></mesh>
            {[0.35, 0.85, 1.35].map(y => <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[2.94, 0.03, 6, 64]} />{rope}</mesh>)}
            <mesh position={[0, 0.78, 2.9]} castShadow><boxGeometry args={[1.05, 1.6, 0.16]} /><meshStandardMaterial color="#c2571a" roughness={0.7} /></mesh>
            <mesh position={[0, 0.76, 2.99]}><boxGeometry args={[0.82, 1.38, 0.05]} /><meshStandardMaterial color="#1f5b9c" roughness={0.7} /></mesh>
            <mesh position={[0.9, 2.95, -0.1]} castShadow><cylinderGeometry args={[0.07, 0.07, 1.5, 10]} /><meshStandardMaterial color="#4a4a4a" roughness={0.6} metalness={0.5} /></mesh>
        </group>
    );
}

const HOT = new Color('#ff3c12');
/** The colour of the night air, overhead and at the horizon */
const DARK: Record<string, [string, string]> = { earth: ['#03060f', '#12213a'], mars: ['#050403', '#1b110c'], venus: ['#1c0a05', '#3a140a'], titan: ['#0c0703', '#1e1208'], jupiter: ['#04050c', '#15141c'], saturn: ['#04050b', '#15140f'], uranus: ['#03080d', '#0c1c22'], neptune: ['#03060f', '#0c1830'] };
/** What lights the ground at night: starlight, earthshine, or the planet a moon circles */
function nightLamp(site: SurfaceSite): { dir: Vector3; power: number; color: string; fill: number } {
    if (site.id === 'moon') return { dir: new Vector3(...azEl(262, 27)), power: 0.5, color: '#a9c9ff', fill: 0.10 };
    if (site.id === 'earth') return { dir: new Vector3(...azEl(340, 40)), power: 0.20, color: '#a9c0ff', fill: 0.085 };
    if (site.planet) return { dir: new Vector3(...azEl(180, site.planet.el)), power: 0.55, color: SOLAR_SYSTEM_DATA[site.planet.id].color, fill: 0.12 };
    return { dir: new Vector3(...azEl(site.sun.az + 150, 48)), power: site.id === 'venus' || site.id === 'titan' ? 0.02 : 0.13, color: '#b7c6ee', fill: site.id === 'venus' ? 0.16 : site.id === 'titan' ? 0.05 : 0.09 };
}

/** Shared by the sky and the clouds while falling */
type FallU = Record<'dim' | 'cover' | 'white' | 'deckY' | 'night' | 'bolt' | 'over' | 'acid' | 'shade' | 'drift', { value: number }> & { overCol: { value: Color } } & { flash: { value: Vector3 } } & Record<'under' | 'deep', { value: Color }>;
function makeFallU(site: SurfaceSite): FallU {
    const c = site.clouds;
    return {
        dim: { value: 1 }, cover: { value: 0 }, white: { value: 0 }, deckY: { value: -30 }, night: { value: 0 }, bolt: { value: 0 }, flash: { value: new Vector3() },
        over: { value: 0 }, overCol: { value: new Color('#8a939c') }, acid: { value: 0 }, shade: { value: 0 }, drift: { value: 0 },
        under: { value: c ? new Color(c.low).lerp(new Color(c.high), 0.55) : new Color(site.sky.horizon) },
        deep: { value: new Color(c ? c.deep : site.sky.horizon) },
    };
}

/** Earth seen from the Moon: true angular size (1.9°), lit by the same Sun */
function EarthInSky({ sun }: { sun: Vector3 }) {
    const [map, clouds] = useTexture(['/textures/earth.jpg', '/textures/earth_clouds.png']);
    const ref = useRef<Object3D>(null);
    const dir = useMemo(() => new Vector3(...azEl(262, 27)), []);
    const mat = useMemo(() => new ShaderMaterial({
        uniforms: { map: { value: map }, clouds: { value: clouds }, sunDir: { value: sun } },
        vertexShader: 'varying vec2 u; varying vec3 n; void main(){ u=uv; n=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: `varying vec2 u; varying vec3 n; uniform sampler2D map; uniform sampler2D clouds; uniform vec3 sunDir;
            void main(){ vec3 c = pow(texture2D(map,u).rgb, vec3(2.2)); vec4 k = texture2D(clouds,u); c = mix(c, vec3(0.95), k.a*k.r);
            float l = smoothstep(-0.06, 0.3, dot(normalize(n), sunDir));
            gl_FragColor = vec4(c*l*2.4 + vec3(0.10,0.22,0.5)*l*0.35, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            }`,
    }), [map, clouds, sun]);
    useFrame(({ camera }) => ref.current?.position.copy(camera.position).addScaledVector(dir, 12000));
    return <group ref={ref as never} rotation={[0.35, 2.6, 0.2]}><mesh material={mat}><sphereGeometry args={[12000 * Math.tan(MathUtils.degToRad(0.95)), 64, 32]} /></mesh></group>;
}

/** The planet a moon circles: true width, lit by the same Sun, its bands and rings lying the right way */
function PlanetInSky({ planet, sun }: { planet: NonNullable<SurfaceSite['planet']>; sun: Vector3 }) {
    const b = SOLAR_SYSTEM_DATA[planet.id], ring = b.ring?.textureUrl ? b.ring : null;
    const [map, rings] = useTexture([b.textureUrl!, ring?.textureUrl ?? b.textureUrl!]);
    const ref = useRef<Group>(null), FAR = 14000, R = FAR * Math.sin(MathUtils.degToRad(planet.deg / 2));
    const dir = useMemo(() => new Vector3(...azEl(180, planet.el)), [planet]);
    const turn = useMemo(() => {
        const y = new Vector3(...planet.axis).applyAxisAngle(new Vector3(1, 0, 0), MathUtils.degToRad(planet.tilt)).applyAxisAngle(dir, MathUtils.degToRad(planet.tilt > 5 ? 12 : 0)).normalize(), z = new Vector3().crossVectors(new Vector3(1, 0, 0), y).normalize();
        return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3().crossVectors(y, z), y, z));
    }, [planet, dir]);
    const mat = useMemo(() => new ShaderMaterial({
        uniforms: { map: { value: map }, sunDir: { value: sun }, air: { value: new Color(b.atmosphere?.color ?? '#000') } },
        vertexShader: 'varying vec2 u; varying vec3 n; varying vec3 w; void main(){ u=uv; n=normalize(mat3(modelMatrix)*normal); vec4 q=modelMatrix*vec4(position,1.0); w=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }',
        fragmentShader: `varying vec2 u; varying vec3 n; varying vec3 w; uniform sampler2D map; uniform vec3 sunDir, air;
            void main(){ vec3 c = pow(texture2D(map,u).rgb, vec3(2.2)), N = normalize(n); float d = dot(N, sunDir), l = smoothstep(-0.05, 0.12, d)*(0.25 + 0.75*max(d, 0.0));
            float rim = pow(1.0 - max(dot(N, normalize(cameraPosition - w)), 0.0), 3.0);
            gl_FragColor = vec4(c*(l*2.2 + 0.004) + air*rim*smoothstep(-0.15, 0.4, d)*0.25, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            }`,
    }), [map, sun, b]);
    const ringGeo = useMemo(() => {
        if (!ring) return null;
        rings.colorSpace = SRGBColorSpace; rings.needsUpdate = true;
        const a = ring.innerRadius / b.radius, z = ring.outerRadius / b.radius, g = new RingGeometry(a, z, 180, 1), p = g.attributes.position, uv = g.attributes.uv, v = new Vector3();
        for (let i = 0; i < p.count; i++) { const t = (v.fromBufferAttribute(p, i).length() - a) / (z - a); uv.setXY(i, t, ring.textureOuterAtTop ? t : 1 - t); }
        return g;
    }, [ring, rings, b]);
    useFrame(({ camera }) => { ref.current?.position.copy(camera.position).addScaledVector(dir, FAR); });
    return (
        <group ref={ref} quaternion={turn} scale={R}>
            <mesh material={mat} scale={[1, b.flattening ?? 1, 1]} rotation={[0, 1.2, 0]}><sphereGeometry args={[1, 96, 64]} /></mesh>
            {ringGeo && <mesh geometry={ringGeo} rotation={[-Math.PI / 2, 0, 0]}><meshBasicMaterial map={rings} side={DoubleSide} transparent depthWrite={false} color="#d8d2c6" /></mesh>}
        </group>
    );
}

/** An eruption on the horizon: Io's umbrella, the ice jets of Enceladus, the dark smoke of Triton */
function Plume({ plume, sun }: { plume: NonNullable<SurfaceSite['plume']>; sun: Vector3 }) {
    const ref = useRef<Mesh>(null), D = 8000, dir = useMemo(() => new Vector3(...azEl(plume.az, 0)), [plume]);
    const w = 2 * D * Math.tan(MathUtils.degToRad(plume.wide / 2)), h = D * Math.tan(MathUtils.degToRad(plume.tall));
    const mat = useMemo(() => new ShaderMaterial({
        transparent: true, depthWrite: false, side: DoubleSide,
        uniforms: { col: { value: new Color(plume.color) }, kind: { value: ['umbrella', 'jets', 'dark'].indexOf(plume.kind) }, time: { value: 0 }, lit: { value: 0.75 + 0.35 * Math.max(0, sun.dot(dir)) } },
        vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: `varying vec2 u; uniform vec3 col; uniform int kind; uniform float time, lit; ${NOISE}
            void main(){ float x = (u.x-0.5)*2.0, y = u.y, a = 0.0;
            if (kind == 0) {
                float r = length(vec2(x, y*0.98)), dome = smoothstep(1.0, 0.94, r)*(0.10 + 0.55*smoothstep(0.62, 0.97, r));
                float jet = exp(-pow(x/(0.03 + 0.10*y), 2.0))*smoothstep(1.0, 0.1, y)*0.8;
                float ray = 0.7 + 0.5*vn(vec2(atan(x, y)*16.0, r*3.0 - time*0.10));
                a = (dome + jet)*ray*smoothstep(0.0, 0.05, y+0.02);
            } else if (kind == 1) {
                for (int i=0;i<7;i++){ float k = float(i), c = -0.78 + k*0.26 + 0.06*sin(k*5.1), t = 0.55 + 0.45*h21(vec2(k, 3.0)), lean = (h21(vec2(k, 8.0))-0.5)*0.35, q = x - c - lean*y;
                    a += exp(-pow(q/(0.012 + 0.11*y), 2.0))*pow(max(0.0, 1.0 - y/t), 1.3)*(0.65 + 0.7*vn(vec2(q*22.0/(0.2+y), y*7.0 - time*0.35 + k*9.0)))*0.85; }
                a += 0.10*exp(-y*4.0)*(1.0-abs(x));
            } else {
                float bend = smoothstep(0.62, 0.95, y), cx = -0.55 + 0.02*sin(y*20.0 - time*0.2), n = fb(vec2(x*7.0 - time*0.05, y*6.0 - time*0.12));
                float col1 = exp(-pow((x-cx)/(0.02 + 0.03*y), 2.0))*(1.0-bend);
                float trail = smoothstep(cx-0.05, cx+0.08, x)*exp(-pow((y - 0.84 - 0.05*(x-cx))/(0.035 + 0.06*(x-cx)), 2.0))*(1.0 - smoothstep(0.7, 1.45, x-cx));
                a = (col1*0.95 + trail*0.8)*(0.45 + 0.9*n);
            }
            a *= smoothstep(1.0, 0.9, abs(x))*smoothstep(1.0, 0.93, y);
            gl_FragColor = vec4(col*lit, clamp(a, 0.0, 0.92));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            }`,
    }), [plume, sun, dir]);
    useFrame(({ camera }, dt) => { const m = ref.current; if (!m) return; mat.uniforms.time.value += Math.min(dt, 0.1); m.position.set(camera.position.x + dir.x * D, h / 2 - D * 0.012, camera.position.z + dir.z * D); m.rotation.y = Math.atan2(-dir.x, -dir.z); });
    return <mesh ref={ref} material={mat} frustumCulled={false} renderOrder={-1}><planeGeometry args={[w, h]} /></mesh>;
}

function Sky({ site, sun, fall, ringMap }: { site: SurfaceSite; sun: Vector3; fall: FallU; ringMap?: Texture }) {
    const mat = useMemo(() => new ShaderMaterial({
        side: BackSide, depthWrite: false, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG,
        uniforms: {
            ...fall,
            zenith: { value: new Color(site.sky.zenith) }, horizon: { value: new Color(site.sky.horizon) },
            sunDir: { value: sun }, glow: { value: new Color(site.sun.glow) }, glowPower: { value: site.sun.glowPower },
            sunRad: { value: MathUtils.degToRad(0.2666 / site.au) }, sunOn: { value: site.sun.visible ? 1 : 0 },
            nightZ: { value: new Color(DARK[site.id]?.[0] ?? '#000') }, nightH: { value: new Color(DARK[site.id]?.[1] ?? '#000') }, virga: { value: site.id === 'venus' ? 0.9 : 0 },
            cirrus: { value: site.kind === 'clouds' ? 0.55 : site.id === 'earth' ? 0.8 : 0 },
            time: { value: 0 }, ringLat: { value: ringMap ? MathUtils.degToRad(24) : 0 }, ringMap: { value: ringMap ?? null },
        },
    }), [site, sun, fall, ringMap]);
    useFrame((_, dt) => { mat.uniforms.time.value += dt; });
    useEffect(() => () => mat.dispose(), [mat]);
    return <mesh material={mat} frustumCulled={false} renderOrder={-5}><sphereGeometry args={[1, 48, 32]} /></mesh>;
}

function RingedSky({ site, sun, fall }: { site: SurfaceSite; sun: Vector3; fall: FallU }) {
    const tex = useTexture('/textures/saturn_rings.png');
    if (tex.colorSpace !== SRGBColorSpace) { tex.colorSpace = SRGBColorSpace; tex.needsUpdate = true; }
    return <Sky site={site} sun={sun} fall={fall} ringMap={tex} />;
}

function CloudSea({ site, sun, fall }: { site: SurfaceSite; sun: Vector3; fall: FallU }) {
    const c = site.clouds!;
    const geo = useMemo(() => polarGrid(190, 300, 0.25, 420), []);
    const mat = useMemo(() => new ShaderMaterial({
        vertexShader: CLOUD_VERT, fragmentShader: CLOUD_FRAG,
        uniforms: {
            ...fall,
            low: { value: new Color(c.low) }, high: { value: new Color(c.high) }, horizon: { value: new Color(site.sky.horizon) }, sunDir: { value: sun },
            sunCol: { value: new Color(site.sun.color).multiplyScalar(site.sun.intensity * 0.55) }, glow: { value: new Color(site.sun.glow) },
            time: { value: 0 }, relief: { value: c.relief },
            bands: { value: c.bands }, vis: { value: site.fogKm }, fill: { value: site.fill },
        },
    }), [site, c, sun, fall]);
    useFrame((_, dt) => { mat.uniforms.time.value += Math.min(dt, 0.1); });
    useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);
    return <mesh geometry={geo} material={mat} frustumCulled={false} />;
}

/** Falling with no ground: real pressure, temperature and speed, through each cloud deck and into the dark */
function Faller({ site, ctl, fall, hold, shake }: { site: SurfaceSite; ctl: SurfaceControls; fall: FallU; /** hover above the clouds to watch the sky or the weather */ hold: boolean; shake: number }) {
    const camera = useThree(s => s.camera);
    const path = useMemo(() => makeFall(site.id, site.gravity), [site]);
    const flakes = useRef<Points>(null);
    const N = 420, BOX = 9;
    const geo = useMemo(() => {
        const r = rng(9), a = new Float32Array(N * 3);
        for (let i = 0; i < a.length; i++) a[i] = (r() - 0.5) * 2 * BOX;
        const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(a, 3)); return g;
    }, []);
    const s = useRef({
        t: 0, c: 0, dt: 1 / 60, frames: 0, report: 1, done: false, looked: false, ...newGaze(site),
    }).current;
    useEffect(() => { camera.rotation.order = 'YXZ'; }, [camera]);
    useFrame((_, rawDt) => {
        if (s.frames < 4) { s.frames++; if (s.frames === 4) ctl.onReady?.(); rawDt = 0; }
        s.dt += (Math.min(rawDt, 0.1) - s.dt) * 0.25;
        const dt = rawDt === 0 ? 0 : s.dt;
        if (ctl.dx || ctl.dy || ctl.aim || hold) s.looked = true;
        // Until you look around yourself, your gaze slowly sinks toward what is coming
        if (!s.looked && s.t > 3) s.toPitch += (-0.42 - s.toPitch) * (1 - Math.exp(-0.45 * dt));
        gaze(s, ctl, camera as PerspectiveCamera, dt);
        if (!s.done && !hold) s.t += dt;
        const q = path.at(s.t);

        // Which cloud deck comes next, and how far below (km)
        const km = q.depth / 1000, thick = 4.5 * site.clouds!.relief;
        let i = path.decks.findIndex(d => km < d / 1000 + thick);
        const none = i < 0; if (none) i = path.decks.length;
        const gap = none ? 1e4 : path.decks[i] / 1000 - km;
        const pass = path.decks.reduce((m, d) => Math.max(m, 1 - MathUtils.smoothstep(Math.abs(d / 1000 - km), thick * 0.45, thick)), 0);
        fall.deckY.value = none ? -4000 : -gap - 1.5;
        fall.white.value = pass;
        const past = path.decks.reduce((n, d) => n + MathUtils.smoothstep(km, d / 1000 - 1, d / 1000 + 2), 0);
        fall.cover.value = Math.min(1, past);
        fall.dim.value = Math.pow(0.62, past) * Math.exp(-Math.pow(Math.max(0, q.p - 1) / 8.5, 1.35)) * (hold ? 1 : MathUtils.clamp(s.t / 0.6, 0.2, 1));

        s.c += dt; const T = hold ? s.c : s.t, buffet = hold ? 0.0035 * shake : 0.004 + 0.009 * pass;
        camera.position.set(0, 0, 0);
        camera.rotation.set(s.pitch + buffet * Math.sin(T * 3.1) + buffet * 0.5 * Math.sin(T * 7.3), s.yaw + buffet * Math.sin(T * 2.3 + 1), (hold ? 0 : 0.05) * Math.sin(s.t * 0.4) + buffet * Math.sin(T * 4.7));

        // Ice crystals and droplets streaming up past the visor
        const f = flakes.current;
        if (f) f.visible = !hold;
        if (f && !hold) {
            const p = f.geometry.attributes.position as BufferAttribute, up = 9 * dt;
            for (let n = 0; n < N; n++) { let y = p.getY(n) + up * (0.8 + (n % 7) * 0.07); if (y > BOX) y -= 2 * BOX; p.setY(n, y); }
            p.needsUpdate = true;
            (f.material as unknown as { opacity: number }).opacity = (0.16 + 0.5 * pass) * Math.min(1, fall.dim.value * 1.4);
        }
        if (Math.abs(s.t - s.report) > 0.1) { s.report = s.t; ctl.onFall?.(q); }
        if (!s.done && s.t >= path.seconds) { s.done = true; ctl.onFallEnd?.(); }
    }, -1);
    return <points ref={flakes} geometry={geo} frustumCulled={false}><pointsMaterial size={0.035} color="#ffffff" transparent opacity={0.2} depthWrite={false} /></points>;
}

/** Fine dust drifting on the wind */
function Motes() {
    const ref = useRef<Points>(null);
    const geo = useMemo(() => {
        const r = rng(4), a = new Float32Array(360 * 3);
        for (let i = 0; i < a.length; i++) a[i] = r() * 24;
        const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(a, 3)); return g;
    }, []);
    useFrame(({ camera, clock }) => {
        const m = ref.current; if (!m) return;
        const p = geo.attributes.position as BufferAttribute, w = (v: number) => ((v % 24) + 24) % 24 - 12, r = rng(4), t = clock.elapsedTime;
        for (let i = 0; i < p.count; i++) {
            const x = r() * 24, y = r() * 24, z = r() * 24;
            p.setXYZ(i, camera.position.x + w(x + t * 1.6 - camera.position.x), camera.position.y + w(y + Math.sin(t * 0.7 + i) * 0.4 - camera.position.y) * 0.35, camera.position.z + w(z + t * 0.5 - camera.position.z));
        }
        p.needsUpdate = true;
    });
    return <points ref={ref} geometry={geo} frustumCulled={false}><pointsMaterial size={0.018} color="#e9c7a2" transparent opacity={0.4} depthWrite={false} /></points>;
}

/** First-person body: descent, looking, walking and jumping under the world's own gravity */
function Walker({ site, height, ctl, instant }: {
    site: SurfaceSite; height: (x: number, z: number) => number; ctl: SurfaceControls; instant: boolean;
}) {
    const camera = useThree(s => s.camera);
    const faster = Math.max(1, Math.round(2 * JUMP_SPEED / site.gravity / 13));   // on tiny moons a jump lasts for minutes
    const s = useRef({
        t: instant ? DESCENT_S : 0, landed: false, x: 0, z: 0, vx: 0, vz: 0, y: 0, vy: 0, air: false,
        ground: height(0, 0), dip: 0, dipV: 0, stride: 0, frames: 0, dt: 1 / 60, ...newGaze(site), clock: 0, report: 0,
    }).current;

    useEffect(() => { camera.rotation.order = 'YXZ'; }, [camera]);

    useFrame((_, rawDt) => {
        // The first frames compile shaders and upload the terrain: wait behind the fade
        if (s.frames < 4) { s.frames++; if (s.frames === 4) ctl.onReady?.(); rawDt = 0; }
        // Even out small timing jitter so steady motion looks steady
        s.dt += (Math.min(rawDt, 0.1) - s.dt) * 0.25;
        const dt = rawDt === 0 ? 0 : s.dt;
        const ease = (rate: number) => 1 - Math.exp(-rate * dt);
        s.clock += dt;

        // Looking: the view glides after the pointer
        gaze(s, ctl, camera as PerspectiveCamera, dt);

        if (!s.landed) {
            s.t += dt;
            const k = Math.min(1, s.t / DESCENT_S);
            const left = Math.pow(1 - k, 2.6);                  // braking: slower and slower
            const alt = DESCENT_FROM * left;
            camera.position.set(0, EYE + s.ground + alt, 0);
            camera.rotation.set(s.pitch - (1 - Math.pow(k, 1.6)) * 0.55, s.yaw, 0);
            if (s.clock - s.report > 0.05) { s.report = s.clock; ctl.onAltitude?.(alt); }
            if (k >= 1) { s.landed = true; s.clock = 0; ctl.jump = false; ctl.onAltitude?.(0); ctl.onStepOut?.(); }
            return;
        }

        // Walking: speed builds up and fades out; in the air you keep your momentum
        const drag = site.id === 'venus' ? 0.6 : 1;          // air as thick as soup
        const speed = (ctl.run ? 4.6 : 2.1) * drag;
        const len = Math.max(1, Math.hypot(ctl.forward, ctl.strafe));
        const f = ctl.forward / len * speed, r = ctl.strafe / len * speed;
        const wantX = -Math.sin(s.yaw) * f + Math.cos(s.yaw) * r;
        const wantZ = -Math.cos(s.yaw) * f - Math.sin(s.yaw) * r;
        const grip = ease(s.air ? 0.6 : (ctl.forward || ctl.strafe) ? 5 : 7);
        s.vx += (wantX - s.vx) * grip;
        s.vz += (wantZ - s.vz) * grip;
        const ox = s.x, oz = s.z;
        s.x += s.vx * dt; s.z += s.vz * dt;
        const lake = site.terrain?.lake;                       // stop at the water's edge
        if (lake && height(s.x, s.z) < lake.level + 0.1) { s.x = ox; s.z = oz; s.vx = s.vz = 0; }

        // Slide around the craft and along the edge of the area instead of stopping dead
        const px = s.x - PROP[0], pz = s.z - PROP[1], pd = Math.hypot(px, pz);
        if (pd < PROP_R) { s.x = PROP[0] + px / pd * PROP_R; s.z = PROP[1] + pz / pd * PROP_R; }
        const far = Math.hypot(s.x, s.z);
        if (far > WALK_LIMIT) { s.x *= WALK_LIMIT / far; s.z *= WALK_LIMIT / far; }

        // Feet follow the ground softly
        s.ground += (height(s.x, s.z) - s.ground) * ease(9);

        if (!s.air && ctl.jump) { s.air = true; s.vy = JUMP_SPEED; s.y = 0; if (faster > 1) ctl.onLift?.(faster); }
        ctl.jump = false;
        if (s.air) {
            const jt = dt * faster;
            s.y += s.vy * jt - 0.5 * site.gravity * jt * jt;
            s.vy -= site.gravity * jt;
            if (s.y <= 0) {
                s.y = 0; s.air = false; s.dipV = -0.75; ctl.onStep?.(1.4);
                for (const left of [true, false]) body.steps.push({ x: s.x, z: s.z, yaw: s.yaw, left });         // knees give a little
                ctl.onJump?.(site.planet ? jumpOf(site).h : (JUMP_SPEED * JUMP_SPEED) / (2 * site.gravity));
            }
        }
        s.dipV += (-s.dip * 130 - s.dipV * 17) * Math.min(dt, 0.04);
        s.dip += s.dipV * Math.min(dt, 0.04);

        const v = Math.hypot(s.vx, s.vz);
        const before = Math.floor(s.stride * 2 / Math.PI);
        if (!s.air) s.stride += v * dt * 2.3;
        const after = Math.floor(s.stride * 2 / Math.PI);
        if (after !== before) { ctl.onStep?.(Math.min(1, 0.5 + v / 6)); body.steps.push({ x: s.x, z: s.z, yaw: Math.atan2(-s.vx, -s.vz), left: after % 2 === 0 }); }
        body.x = s.x; body.z = s.z; body.lift = s.y;
        const bob = s.air ? 0 : Math.sin(s.stride * 2) * 0.016 * Math.min(1, v / 2);
        camera.position.set(s.x, s.ground + EYE + s.y + s.dip + bob, s.z);
        camera.rotation.set(s.pitch, s.yaw, 0);
    }, -1);
    return null;
}

/** Where the lander / ger stands, relative to the visitor */
const NONE: Fx = {};
let PROP: [number, number] = [0, 0];
const PROP_R = 3.6;

export function SurfaceScene({ site, ctl, instant, showCraft, night, sky, fx, onFlash }: {
    site: SurfaceSite; ctl: SurfaceControls; instant: boolean; showCraft: boolean; night: boolean; sky: NightState; /** chosen weather; null above the clouds means falling */ fx: Fx | null; onFlash?: () => void;
}) {
    const scene = useThree(s => s.scene);
    const light = useRef<DirectionalLight>(null), fillLight = useRef<HemisphereLight>(null);
    const lamp = useMemo(() => { const l = nightLamp(site); return { ...l, day: new Color(site.sun.color), tint: new Color(l.color), fogDay: new Color(site.sky.horizon), fogNight: new Color(DARK[site.id]?.[1] ?? '#000') }; }, [site]);
    const shadowAt = useRef({ x: NaN, z: NaN, warm: 0 });
    const turn = useRef({ k: 0, show: 99, seen: 0, flash: 2, age: 9, redraw: 0 }).current;
    const sun = useMemo(() => new Vector3(...azEl(site.sun.az, site.sun.el)), [site]);
    const fall = useMemo(() => makeFallU(site), [site]);
    const height = useMemo(() => site.terrain ? makeHeight(site.terrain, site.radiusKm) : () => 0, [site]);
    const rock = site.kind === 'rock';

    const prop = useMemo(() => {
        const [dx, , dz] = azEl(site.view.az + (site.id === 'mercury' || site.id === 'mars' ? 10 : 17), 0);
        const d = site.id === 'earth' ? 21 : 13;
        const p: [number, number, number] = [dx * d, 0, dz * d];
        p[1] = height(p[0], p[2]);
        PROP = [p[0], p[2]];
        return p;
    }, [site, height]);
    const face = Math.atan2(-prop[0], -prop[2]) + 0.45;
    const feather = useMemo<[number, number]>(() => { const [x, , z] = azEl(site.view.az - 9, 0); return [x * 3.4, z * 3.4]; }, [site]);

    // Day turns into night: the Sun really goes down, everything else follows from where it stands
    useFrame((_, raw) => {
        const dt = Math.min(raw, 0.1), air = site.fogKm > 0, secs = instant ? 0.01 : site.id === 'mars' ? 12 : air ? 7 : 4.5;
        const want = night ? 1 : 0, moving = turn.k !== want;
        turn.k = MathUtils.clamp(turn.k + Math.sign(want - turn.k) * dt / secs, 0, 1); if (Math.abs(turn.k - want) < 1e-4) turn.k = want;
        const e = turn.k * turn.k * (3 - 2 * turn.k), facing = site.id === 'moon' ? 262 : site.planet ? 180 : null;
        let az = site.sun.az, el = MathUtils.lerp(site.sun.el, -34, e);
        if (facing !== null) az += (MathUtils.euclideanModulo(facing + 180 - site.sun.az + 180, 360) - 180) * e;
        // Mercury: about eight Earth days of the Sun standing still and going back, in sixteen seconds
        if (ctl.sunShow.current !== turn.seen) { turn.seen = ctl.sunShow.current; turn.show = 0; }
        const showing = turn.show < 16;
        if (showing) { turn.show += dt; const q = turn.show, f = (x: number) => x * 1.15 - 6.2 * Math.sin(x * Math.PI * 2 / 16) * 0.9; const env = MathUtils.smoothstep(16 - q, 0, 3); el += f(q) * 0.9 * env + 4 * env * (q / 16); az += f(q) * 0.5 * env; }
        sun.set(...azEl(az, el));
        fall.night.value = 1 - (air ? MathUtils.smoothstep(sun.y, -0.2, 0.05) : MathUtils.smoothstep(sun.y, -0.05, 0.02));
        const n = fall.night.value, l = light.current, h = fillLight.current;
        if (l) {
            const up = sun.y > 0;
            l.userData.dir = up ? sun : lamp.dir;
            l.userData.up = up; l.intensity = (up ? 1 - fall.shade.value : 1) * (up ? site.sun.intensity * (site.sun.visible ? MathUtils.smoothstep(sun.y, 0, 0.13) : 1 - n) : lamp.power * n * n);
            l.color.copy(up ? lamp.day : lamp.tint);
        }
        if (h) { h.intensity = site.fill * MathUtils.lerp(1, lamp.fill, n) * (1 - 0.35 * fall.shade.value) + fall.bolt.value * 1.6; if (site.id === 'venus') h.color.set('#d4923c').lerp(HOT, n); }
        const fog = scene.fog as FogExp2 | null; if (fog) fog.color.copy(lamp.fogDay).lerp(lamp.fogNight, n);
        turn.redraw -= dt; if ((moving || showing) && turn.redraw <= 0) { turn.redraw = 0.12; shadowAt.current.warm = 5; }

        // Jupiter: a storm somewhere below flickers every few seconds
        if (site.id === 'jupiter' && !fx?.bolt) {
            turn.flash -= dt; turn.age += dt;
            if (turn.flash < 0) { turn.flash = 1.4 + Math.random() * 3.2; turn.age = 0; const a = MathUtils.degToRad(site.view.az) + (Math.random() - 0.5) * 2.2, d = 28 + Math.random() * 95; fall.flash.value.set(Math.sin(a) * d, -Math.cos(a) * d, 0); }
            const b = Math.exp(-turn.age * 5) * (0.55 + 0.45 * Math.sin(turn.age * 70)) * (1 - fall.cover.value); fall.flash.value.z = b * 2.6; fall.bolt.value = b * (0.25 + 0.75 * n);
        }
    }, -2);

    useEffect(() => {
        scene.fog = rock && site.fogKm ? new FogExp2(site.sky.horizon, 1.5 / (site.fogKm * 1000)) : null;
        return () => { scene.fog = null; };
    }, [scene, site, rock]);

    // Sharp shadows near the visitor. The Sun and the rocks don't move, so the shadow map
    // is redrawn only when the visitor has walked a few metres or the scene changes.
    const gl = useThree(s => s.gl);
    useEffect(() => { gl.shadowMap.autoUpdate = false; }, [gl]);
    useEffect(() => { shadowAt.current.warm = 0; }, [showCraft]);
    useFrame(({ camera }) => {
        const l = light.current;
        if (!l) return;
        const x = Math.round(camera.position.x / 4) * 4, z = Math.round(camera.position.z / 4) * 4;
        l.target.position.set(x, 0, z);
        l.position.set(x, 0, z).addScaledVector((l.userData.dir as Vector3) ?? sun, 200);
        l.target.updateMatrixWorld();
        const at = shadowAt.current;
        if (at.x !== x || at.z !== z || at.warm < 6) { at.x = x; at.z = z; at.warm++; gl.shadowMap.needsUpdate = true; }
    });

    return (
        <>
            {rock ? <Walker site={site} height={height} ctl={ctl} instant={instant} /> : <Faller site={site} ctl={ctl} fall={fall} hold={night || !!fx} shake={fx?.shake ?? 0} />}
            {night && !fx?.over && clarity(site.id) > 0 && <NightSky id={site.id} night={fall.night} s={sky} />}
            <Suspense fallback={null}>
                {site.id === 'saturn' ? <RingedSky site={site} sun={sun} fall={fall} /> : <Sky site={site} sun={sun} fall={fall} />}
                {site.id === 'moon' && <EarthInSky sun={sun} />}
                {site.planet && <PlanetInSky planet={site.planet} sun={sun} />}
                {site.plume && <Plume plume={site.plume} sun={sun} />}
            </Suspense>
            {rock ? (
                <>
                    <directionalLight
                        ref={light} color={site.sun.color} intensity={site.sun.intensity} castShadow={site.sun.visible}
                        shadow-mapSize={[2048, 2048]} shadow-bias={-0.0006} shadow-normalBias={0.06}
                        shadow-camera-left={-55} shadow-camera-right={55} shadow-camera-top={55} shadow-camera-bottom={-55}
                        shadow-camera-near={1} shadow-camera-far={420}
                    />
                    <hemisphereLight ref={fillLight} args={[site.fogKm ? site.sky.horizon : '#8a8a90', site.terrain!.colorB, site.fill]} />
                    <Ground site={site} height={height} />
                    <Rocks site={site} height={height} />
                    {site.terrain!.lake && <Nature site={site} height={height} prop={prop} sun={sun} lamp={lamp.dir} night={fall.night} air={fall} />}
                    {site.id === 'mars' && <><Motes />{(!fx || !fx.over) && <DustDevils height={height} night={fall.night} />}</>}
                    {site.id === 'venus' && <HeatHaze strength={night ? 0.7 : fx?.melt ? 1.25 : 0.7} />}
                    {site.id === 'moon' && showCraft && <HammerFeather at={feather} height={height} gravity={site.gravity} drop={ctl.drop} />}
                    {showCraft && site.terrain!.prints > 0 && <Footprints strength={site.terrain!.prints} height={height} />}
                    {showCraft && site.sun.visible && <MyShadow sun={sun} height={height} astronaut={site.id !== 'earth'} />}
                    {showCraft && (site.id === 'earth'
                        ? <Ger position={prop} rotation={face} />
                        : <Lander position={prop} rotation={face} />)}
                </>
            ) : <><CloudSea site={site} sun={sun} fall={fall} />{fx?.hail && <Hail hold />}</>}
            <WeatherLayer site={site} fx={fx ?? NONE} air={fall} height={height} onFlash={onFlash} />
        </>
    );
}
