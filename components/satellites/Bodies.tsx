"use client";

import { MutableRefObject, Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { useSharpTexture } from '@/lib/texture';
import { BackSide, AdditiveBlending, Box3, BufferAttribute, BufferGeometry, Color, DirectionalLight, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PerspectiveCamera, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import { Mover, sunDir } from '@/lib/satellites';
import { sunFrom, World } from '@/lib/worlds';
import { SOLAR_SYSTEM_DATA } from '@/lib/data';
import { MOON_FILE } from '@/lib/moonFiles';
import { kindOf, NASA, shapeOf } from '@/lib/craft';

type Clock = MutableRefObject<number>;
const sunAt = (world: World | null, w: Date, out: Vector3) => world ? sunFrom(world.id, w, out) : sunDir(w, out);
/** Is a point behind the planet, out of the sunlight? */
const shaded = (p: Vector3, sun: Vector3) => { const a = p.dot(sun); return a < 0 && p.lengthSq() - a * a < 1; };

/** Radius of a moon in planet radii */
export const moonR = (m: Mover, world: World) => (m.size ?? 0) / 2 / SOLAR_SYSTEM_DATA[world.id].radiusKm;
/** Spacecraft are drawn far larger than life, or nobody would see them (planet radii, longest side) */
export const craftR = (p: Vector3) => Math.min(0.06, Math.max(0.012, (p.length() - 1) * 1.1));

/* ---- Moons: true size, true face, true place ---- */

/** Phobos and Deimos are as dark as coal: their maps are lifted so that the craters can be seen */
const GAIN: Record<string, number> = { '401': 4.4, '402': 3, '702': 1.15 };

const VERT = 'varying vec2 vUv; varying vec3 vN; varying vec3 vP; void main() { vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const FRAG = `uniform sampler2D map; uniform vec3 sun, air; uniform float gain, k, light; varying vec2 vUv; varying vec3 vN; varying vec3 vP;
    void main() { vec3 N = normalize(vN); float l = dot(N, sun), lit = smoothstep(-0.03 - k * 0.2, 0.1 + k * 0.3, l);
    vec3 c = texture2D(map, vUv).rgb * gain * (0.035 + 1.1 * light * lit * (0.28 + 0.72 * max(l, 0.0)));
    c += air * pow(1.0 - max(dot(N, normalize(cameraPosition - vP)), 0.0), 2.6) * smoothstep(-0.3, 0.5, l) * k * light; gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
    }`;

/** The real, lumpy shapes measured by spacecraft (Ernst et al. 2023), in km */
function useLump(file: string) {
    const { scene } = useGLTF(`/models/${file}.glb`, false, false);
    return useMemo(() => {
        const src = (scene.getObjectByProperty('isMesh', true) as Mesh); scene.updateMatrixWorld(true);
        const g = new BufferGeometry(), p = src.geometry.attributes.position, uv = src.geometry.attributes.uv, a = new Float32Array(p.count * 3), t = new Float32Array(p.count * 2), v = new Vector3();
        // the file's prime meridian points along −X: turn it to ours
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(src.matrixWorld); a.set([-v.x, v.y, -v.z], i * 3); t.set([uv.getX(i), 1 - uv.getY(i)], i * 2); }
        g.setAttribute('position', new BufferAttribute(a, 3)); g.setAttribute('uv', new BufferAttribute(t, 2)); g.setIndex(src.geometry.index); g.computeVertexNormals();
        return g;
    }, [scene]);
}

function Moon({ m, world, clock, geo, scale, near }: { m: Mover; world: World; clock: Clock; geo: BufferGeometry; scale: number; near: boolean }) {
    const ref = useRef<Mesh>(null), tex = useSharpTexture(`/textures/moons/small/${MOON_FILE[m.id]}.webp`, `/textures/moons/${MOON_FILE[m.id]}.webp`, near), titan = m.id === '606';
    const mat = useMemo(() => {
        return new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { map: { value: null }, sun: { value: new Vector3(1, 0, 0) }, gain: { value: GAIN[m.id] ?? 1 }, light: { value: 1 }, air: { value: new Color('#e8a860') }, k: { value: titan ? 0.6 : 0 } } });
    }, [m, titan]);
    mat.uniforms.map.value = tex;
    const t = useMemo(() => ({ p: new Vector3(), q: new Vector3(), up: new Vector3(), x: new Vector3(), z: new Vector3() }), []);
    useFrame(() => {
        const mesh = ref.current, w = new Date(clock.current); if (!mesh || !m.at(w, t.p) || !m.at(new Date(clock.current + 600_000), t.q)) return;
        // They all keep one face to their planet, like our Moon: X points at the planet, Y is the pole of the orbit
        t.up.crossVectors(t.p, t.q).normalize(); t.x.copy(t.p).normalize().negate(); t.z.crossVectors(t.x, t.up);
        mesh.matrixAutoUpdate = false; mesh.matrix.makeBasis(t.x, t.up, t.z).scale(t.q.setScalar(scale)).setPosition(t.p); mesh.matrixWorldNeedsUpdate = true;
        sunAt(world, w, mat.uniforms.sun.value); mat.uniforms.light.value = shaded(t.p, mat.uniforms.sun.value) ? 0.05 : 1;
    }, -1);
    return <mesh ref={ref} geometry={geo} material={mat} frustumCulled={false}>{titan && <Haze sun={mat.uniforms.sun.value} />}</mesh>;
}
/** Titan's thick orange air */
function Haze({ sun }: { sun: Vector3 }) {
    const mat = useMemo(() => new ShaderMaterial({
        uniforms: { sun: { value: sun } }, vertexShader: VERT, side: BackSide, blending: AdditiveBlending, transparent: true, depthWrite: false,
        fragmentShader: 'uniform vec3 sun; varying vec3 vN; varying vec3 vP; void main() { float g = pow(clamp(-dot(normalize(vN), normalize(cameraPosition - vP)) * 1.9, 0.0, 1.0), 2.2); gl_FragColor = vec4(vec3(0.62, 0.5, 0.62) * g * smoothstep(-0.4, 0.5, dot(normalize(vN), sun)), 1.0); }',
    }), [sun]);
    return <mesh material={mat}><sphereGeometry args={[1.09, 48, 32]} /></mesh>;
}
const Lumpy = (p: { m: Mover; world: World; clock: Clock; near: boolean }) => <Moon {...p} geo={useLump(MOON_FILE[p.m.id])} scale={1 / SOLAR_SYSTEM_DATA[p.world.id].radiusKm} />;

export function Moons({ sats, world, clock, selected }: { sats: Mover[]; world: World; clock: Clock; selected: Mover | null }) {
    const ball = useMemo(() => new SphereGeometry(1, 96, 64), []);
    return <>{sats.filter(m => m.group === 'moon' && MOON_FILE[m.id]).map(m => (
        <Suspense key={m.id} fallback={null}>{world.id === 'mars' ? <Lumpy m={m} world={world} clock={clock} near={m === selected} /> : <Moon m={m} world={world} clock={clock} geo={ball} scale={moonR(m, world)} near={m === selected} />}</Suspense>
    ))}</>;
}

/* ---- Spacecraft ---- */

const X = new Vector3(), Y = new Vector3(), Z = new Vector3(), A = new Vector3(), S = new Vector3();
const planes = new WeakMap<Mover, { t: number; n: Vector3 }>();
/** How a craft stands: nose along its flight, top away from the planet. Juno points at the Sun and Earth; spent rockets tumble. */
function stand(m: Mover, kind: string, when: number, world: World | null, p: Vector3, out: Matrix4) {
    if (!m.at(new Date(when), p)) return false;
    // the plane of the orbit hardly turns: work it out once a minute, not on every frame
    let q = planes.get(m);
    if (!q || Math.abs(when - q.t) > 60_000) { if (!m.at(new Date(when + 20_000), A)) return false; q = { t: when, n: A.clone().sub(p).cross(p).normalize() }; planes.set(m, q); }
    Y.copy(p).normalize(); Z.copy(q.n); X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y);
    if (kind === 'juno') { sunAt(world, new Date(when), Y); X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y); const a = when / 30_000 * Math.PI * 2; A.copy(X); X.multiplyScalar(Math.cos(a)).addScaledVector(Z, Math.sin(a)); Z.crossVectors(X, Y); }
    if (kind === 'rocket') { const a = when / 47_000 * Math.PI * 2 + Number(m.id) % 7; A.copy(X); X.multiplyScalar(Math.cos(a)).addScaledVector(Y, Math.sin(a)); Y.crossVectors(Z, X); }
    out.makeBasis(X, Y, Z);
    return true;
}

/** Every spacecraft in its own shape, at a readable size on the screen */
export function Fleet({ sats, world, clock, selected, hidden }: { sats: Mover[]; world: World | null; clock: Clock; selected: Mover | null; hidden: Set<string> }) {
    const kinds = useMemo(() => { const k = new Map<string, Mover[]>(); sats.forEach(m => { if (m.group !== 'moon') { const n = kindOf(m); k.set(n, [...(k.get(n) ?? []), m]); } }); return Array.from(k); }, [sats]);
    const mat = useMemo(() => new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1 }), []);
    const refs = useRef<Record<string, InstancedMesh | null>>({});
    const { camera, size } = useThree(), M = useMemo(() => new Matrix4(), []), p = useMemo(() => new Vector3(), []), near = useMemo(() => new Vector3(), []);
    useFrame(() => {
        const t = clock.current, view = 2 * Math.tan((camera as PerspectiveCamera).fov * Math.PI / 360) / size.height;
        if (selected) selected.at(new Date(t), near);
        kinds.forEach(([kind, list]) => {
            const mesh = refs.current[kind]; if (!mesh) return;
            list.forEach((m, i) => {
                const off = m === selected || (hidden.has(m.group)) || !stand(m, kind, t, world, p, M) || (selected && selected.group !== 'moon' && p.distanceTo(near) < 0.02);
                const px = m.group === 'station' && (kind === 'iss' || kind === 'tiangong') ? 44 : m.group === 'telescope' || m.label ? 36 : 22;
                mesh.setMatrixAt(i, off ? M.makeScale(0, 0, 0) : M.scale(S.setScalar(px * view * p.distanceTo(camera.position))).setPosition(p));
            });
            mesh.instanceMatrix.needsUpdate = true;
        });
    });
    return <>{kinds.map(([kind, list]) => <instancedMesh key={`${kind}-${list.length}`} ref={e => { refs.current[kind] = e; }} args={[shapeOf(kind), mat, list.length]} frustumCulled={false} />)}</>;
}

function Model({ kind }: { kind: string }) {
    const { file, turn } = NASA[kind], { scene } = useGLTF(`/models/${file}.glb`, false, false);
    const node = useMemo(() => {
        const o = scene.clone(true), g = new Group(), h = new Group();
        o.traverse(c => { const m = (c as Mesh).material as MeshStandardMaterial | undefined; if (m?.isMeshStandardMaterial) { const n = m.clone(); n.metalness = Math.min(0.25, n.metalness); n.roughness = Math.max(0.5, n.roughness); (c as Mesh).material = n; } });
        const b = new Box3().setFromObject(o), c = b.getCenter(new Vector3()), s = b.getSize(new Vector3());
        o.position.sub(c); h.add(o); h.scale.setScalar(1 / Math.max(s.x, s.y, s.z)); if (turn) h.rotation.set(...turn); g.add(h);
        return g;
    }, [scene, turn]);
    return <primitive object={node} />;
}
const Simple = ({ kind }: { kind: string }) => <mesh geometry={shapeOf(kind)}><meshStandardMaterial vertexColors roughness={0.55} metalness={0.1} /></mesh>;

/** The chosen spacecraft, close up */
export function Hero({ m, world, clock }: { m: Mover; world: World | null; clock: Clock }) {
    const ref = useRef<Group>(null), kind = kindOf(m), p = useMemo(() => new Vector3(), []);
    useFrame(() => {
        const g = ref.current; if (!g) return;
        g.matrixAutoUpdate = false; g.visible = stand(m, kind, clock.current, world, p, g.matrix);
        g.matrix.scale(S.setScalar(craftR(p))).setPosition(p); g.matrixWorldNeedsUpdate = true;
    }, -1);
    return <group ref={ref}>{NASA[kind] ? <Suspense fallback={<Simple kind={kind} />}><Model kind={kind} /></Suspense> : <Simple kind={kind} />}</group>;
}

/** Sunlight for the spacecraft; the chosen one goes dark in the planet's shadow */
export function Light({ world, clock, selected }: { world: World | null; clock: Clock; selected: Mover | null }) {
    const ref = useRef<DirectionalLight>(null), p = useMemo(() => new Vector3(), []), s = useMemo(() => new Vector3(), []);
    useFrame(() => {
        const l = ref.current, w = new Date(clock.current); if (!l) return;
        sunAt(world, w, s); l.position.copy(s).multiplyScalar(50);
        l.intensity = selected && selected.group !== 'moon' && selected.at(w, p) && shaded(p, s) ? 0.35 : 3.4;
    });
    return <><directionalLight ref={ref} /><ambientLight intensity={0.75} color="#c8d6ee" /></>;
}
