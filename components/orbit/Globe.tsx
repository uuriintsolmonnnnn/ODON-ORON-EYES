"use client";

import { ElementRef, MutableRefObject, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, PerformanceMonitor } from '@react-three/drei';
import { mapOf, prime, useTex } from '@/lib/tex';
import { frameBounds } from '@/lib/quality';
import { useBoot } from '@/lib/boot';
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DataTexture, Group, InstancedMesh, Line, LineBasicMaterial, LineSegments, Mesh, MeshStandardMaterial, Object3D, PerspectiveCamera, Points, RingGeometry, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import { gstime } from 'satellite.js';
import { GROUPS, Mover, observer, sunDir } from '@/lib/satellites';
import { equatorial } from '@/lib/horizon';
import { starTint, useStars } from '@/lib/stars';
import { bodyMatrix, sunFrom, World } from '@/lib/worlds';
import { airMaterial, earthMaterial, homeView, planetMaterial, ringMaterial, toClose, UPRIGHT } from '@/lib/globe';
import { flying, viewFrom } from '@/components/engine/CameraRig';
import { SOLAR_SYSTEM_DATA } from '@/lib/data';
import type { Lang } from '@/lib/store';
import { craftR, Fleet, Hero, Light, moonMaterial, moonR, Moons, reveal, SmallMoon } from './Bodies';

/** One colour for the paths of moons, another for everything people have launched */
export const PATH = { moon: '#8fb4ff', craft: '#efe2c4' };
/** label boxes already used this frame; positions of the small moons, for clicking */
const boxes: [number, number][] = [];
const spots = { list: [] as Mover[], at: new Float32Array(0) };

interface Props { sats: Mover[]; world: World | null; clock: MutableRefObject<number>; selected: Mover | null; onPick: (id: string | null) => void; lang: Lang; ub: string; hidden: Set<string>; /** coming in to land on the chosen moon */ dive?: boolean; /** takes over from the map's camera */ enter?: boolean; onReady?: () => void; minor: Mover[]; wide: boolean }

function Earth({ clock }: { clock: MutableRefObject<number> }) {
    const ref = useRef<Mesh>(null);
    const [day, night, clouds] = useTex(['/textures/earth.jpg', '/textures/earth_lights.png', '/textures/earth_clouds.png']);
    const mat = useMemo(() => earthMaterial(day, night, clouds), [day, night, clouds]);
    useFrame(() => { const w = new Date(clock.current); if (ref.current) ref.current.rotation.y = gstime(w); sunDir(w, mat.uniforms.sun.value); });
    return <mesh ref={ref} material={mat}><sphereGeometry args={[1, 96, 64]} /></mesh>;
}

/** Any other planet: real pole and spin, real sunlight */
function Planet({ world, clock }: { world: World; clock: MutableRefObject<number> }) {
    const b = SOLAR_SYSTEM_DATA[world.id], ref = useRef<Mesh>(null), ring = b.ring?.textureUrl ? b.ring : null;
    const [tex, rings] = useTex([mapOf(b.textureUrl!), ring?.textureUrl ?? mapOf(b.textureUrl!)]);
    const [mat, geo] = useMemo(() => {
        const g = new SphereGeometry(1, 96, 64); g.scale(1, b.flattening ?? 1, 1); g.computeVertexNormals();
        return [planetMaterial(tex, b, 1, ring ? rings : null), g];
    }, [tex, rings, ring, b]);
    const [ringMat, ringGeo] = useMemo(() => {
        if (!ring) return [null, null];
        const inner = ring.innerRadius / b.radius, outer = ring.outerRadius / b.radius, g = new RingGeometry(inner, outer, 160, 1), p = g.attributes.position, uv = g.attributes.uv, v = new Vector3();
        for (let i = 0; i < p.count; i++) { const t = (v.fromBufferAttribute(p, i).length() - inner) / (outer - inner); uv.setXY(i, t, ring.textureOuterAtTop ? t : 1 - t); }
        return [ringMaterial(rings, ring.opacity ?? 1, 1), g];
    }, [ring, rings, b]);
    useFrame(() => {
        const w = new Date(clock.current); if (!ref.current) return;
        ref.current.matrixAutoUpdate = false; bodyMatrix(world, w, ref.current.matrix); ref.current.matrixWorldNeedsUpdate = true;
        sunFrom(world.id, w, mat.uniforms.sun.value); ringMat?.uniforms.sun.value.copy(mat.uniforms.sun.value);
    }, -1);
    return <mesh ref={ref} material={mat} geometry={geo}>{ringGeo && ringMat && <mesh geometry={ringGeo} material={ringMat} rotation={[-Math.PI / 2, 0, 0]} />}</mesh>;
}

function Air({ clock }: { clock: MutableRefObject<number> }) {
    const mat = useMemo(airMaterial, []);
    useFrame(() => { sunDir(new Date(clock.current), mat.uniforms.sun.value); });
    return <mesh material={mat}><sphereGeometry args={[1.06, 64, 48]} /></mesh>;
}

const dotMaterial = () => new ShaderMaterial({
    uniforms: { px: { value: 1 } },
    vertexShader: 'uniform float px; attribute float size; attribute vec3 tint; varying vec3 c; void main() { c = tint; gl_PointSize = size * px; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 c; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(0.55, 0.25, d) + pow(max(0.0, 1.0 - d), 2.5) * 0.5; gl_FragColor = vec4(c * a, 1.0); }',
    blending: AdditiveBlending, transparent: true, depthWrite: false,
});

function Sky() {
    const stars = useStars(), mat = useMemo(dotMaterial, []), gl = useThree(s => s.gl);
    const geo = useMemo(() => {
        const g = new BufferGeometry(); if (!stars) return g;
        const pos: number[] = [], size: number[] = [], tint: number[] = [];
        stars.forEach(s => { const v = equatorial(s.ra, s.dec), m = Math.pow(10, -0.2 * (s.mag - 1)); pos.push(v.x * 400, v.z * 400, -v.y * 400); size.push(1.6 + 4 * Math.min(1.5, m)); starTint(s.bv).forEach(c => tint.push(c * Math.min(0.9, 0.14 + 0.6 * m))); });
        g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('size', new BufferAttribute(new Float32Array(size), 1)); g.setAttribute('tint', new BufferAttribute(new Float32Array(tint), 3));
        return g;
    }, [stars]);
    const ref = useRef<Group>(null);
    useFrame(({ camera }) => { mat.uniforms.px.value = gl.getPixelRatio(); ref.current?.position.copy(camera.position); });
    return stars ? <group ref={ref} scale={22}><points geometry={geo} material={mat} frustumCulled={false} /></group> : null;
}

/** A point of the lap that follows from the state nearest to now */
function orbitPoint(x: Mover, t0: number, dt: number) {
    const st = x.states!, step = st.length > 1 ? st[1][0] - st[0][0] : 1, i = Math.max(0, Math.min(st.length - 1, Math.round((t0 - st[0][0]) / step)));
    return x.from!(st[i], t0 + dt);
}

/** A closed path with more points where the orbit bends close to its planet, so that long thin orbits stay smooth */
function smoothLap(at: (dt: number) => Vector3 | null, lap: number, base: number, fine: number) {
    const pts: Vector3[] = [];
    const add = (a: number, p: Vector3, b: number, q: Vector3, depth: number) => {
        if (depth && p.distanceTo(q) > fine * Math.min(p.length(), q.length())) {
            const m = (a + b) / 2, r = at(m)?.clone();
            if (r) { add(a, p, m, r, depth - 1); add(m, r, b, q, depth - 1); return; }
        }
        pts.push(q);
    };
    let last = at(0)?.clone() ?? null; if (last) pts.push(last);
    for (let i = 1; i <= base; i++) { const q = at(lap * i / base)?.clone(); if (!q) continue; if (last) add(lap * (i - 1) / base, last, lap * i / base, q, 8); else pts.push(q); last = q; }
    return pts;
}

function Swarm({ sats, world, clock, selected, onPick, lang, ub, hidden, host }: Props & { host: MutableRefObject<HTMLDivElement | null> }) {
    const { camera, gl, size } = useThree();
    const mat = useMemo(dotMaterial, []);
    const where = useRef<Float32Array>(new Float32Array(0));
    const geo = useMemo(() => {
        const g = new BufferGeometry(), n = sats.length;
        where.current = new Float32Array(n * 3);
        g.setAttribute('position', new BufferAttribute(where.current, 3)); g.setAttribute('size', new BufferAttribute(new Float32Array(n), 1)); g.setAttribute('tint', new BufferAttribute(new Float32Array(n * 3), 3));
        return g;
    }, [sats]);
    useEffect(() => {
        const s = geo.attributes.size as BufferAttribute, c = geo.attributes.tint as BufferAttribute;
        sats.forEach((x, i) => {
            const on = x === selected, moon = x.group === 'moon';
            s.setX(i, on || (hidden.has(x.group)) ? 0 : moon ? 11 : 6);
            const col = new Color(GROUPS[x.group].color); if (!moon) col.multiplyScalar(0.6); c.setXYZ(i, col.r, col.g, col.b);
        });
        s.needsUpdate = c.needsUpdate = true;
    }, [geo, sats, selected, hidden]);

    // one lap of the chosen satellite; around other planets, of everything
    const orbits = useMemo(() => sats.filter(x => x === selected || x.label).map(x => {
        const t0 = clock.current, lap = Number.isFinite(x.periodMin) ? x.periodMin * 60_000 : 0;
        // from one state, so the loop closes
        const pts = lap ? smoothLap(dt => x.states ? orbitPoint(x, t0, dt) : x.at(new Date(t0 + dt)), lap, 360, 0.04) : [];
        const l = new Line(new BufferGeometry().setFromPoints(pts), new LineBasicMaterial({ color: PATH[x.group === 'moon' ? 'moon' : 'craft'], transparent: true, opacity: 0 }));
        l.userData.full = x === selected ? (x.group === 'moon' ? 0.08 : 0.9) : selected ? 0.16 : x.group === 'moon' ? 0.5 : 0.62;
        l.frustumCulled = false;
        return l;
    }), [sats, selected, clock]);

    const tag = useRef<{ e: HTMLElement; x: Mover }[]>([]), home = useRef<HTMLSpanElement | null>(null);
    useEffect(() => {
        const h = host.current; if (!h) return;
        const z = document.createElement('span'); z.className = 'sky-tag sat-home'; z.textContent = ub;
        tag.current = sats.filter(x => x === selected || x.label).map(x => {
            const e = document.createElement(x.label ? 'button' : 'span');
            e.className = `sky-tag sat-name ${x.label && x !== selected ? 'sat-other' : ''} ${x.group === 'moon' ? 'sat-moon' : 'sat-craft'}`; e.textContent = x.name[lang];
            if (x.label) e.addEventListener('click', () => pick.current(x.id));
            return { e, x };
        });
        h.replaceChildren(...tag.current.map(t => t.e), ...(ub ? [z] : [])); home.current = ub ? z : null;
        return () => h.replaceChildren();
    }, [sats, selected, lang, ub, host]);

    /** radius on the screen, in pixels */
    const px = (m: Mover, p: Vector3) => (m.group === 'moon' && world ? moonR(m, world) : m === selected ? craftR(p) * 0.55 : 0) / p.distanceTo(camera.position) * size.height / 2 / Math.tan((camera as PerspectiveCamera).fov * Math.PI / 360);
    const pick = useRef(onPick); pick.current = onPick;
    const v = useMemo(() => new Vector3(), []);
    const hiddenBehind = (p: Vector3) => { const c = camera.position, d = p.clone().sub(c), L = d.length(); d.divideScalar(L); const b = c.dot(d), q = b * b - (c.lengthSq() - 0.998); return q > 0 && -b - Math.sqrt(q) > 0 && -b - Math.sqrt(q) < L - 0.01; };
    useFrame(() => {
        mat.uniforms.px.value = gl.getPixelRatio();
        const w = new Date(clock.current), pos = where.current;
        const dot = geo.attributes.size as BufferAttribute;
        sats.forEach((s, i) => {
            if (s.at(w, v)) v.toArray(pos, i * 3); else pos.fill(0, i * 3, i * 3 + 3);
            if (s.group === 'moon') { const r = px(s, v), on = s === selected; dot.setX(i, hidden.has(s.group) ? 0 : on ? 0 : Math.max(0, 11 - Math.max(0, r - 1.5) * 4)); }
        });
        geo.attributes.position.needsUpdate = dot.needsUpdate = true;
        // from very far away the large moons sit on top of their planet: then their names stay out of the way
        const hub = world && !selected ? new Vector3().project(camera) : null, hx = hub ? (hub.x + 1) / 2 * size.width : 0, hy = hub ? (1 - hub.y) / 2 * size.height : 0;
        const put = (e: HTMLElement | null, p: Vector3 | null, taken?: [number, number][], lift = 0) => {
            if (!e) return;
            if (!p || hiddenBehind(p)) { e.style.opacity = '0'; return; }
            const q = p.clone().project(camera);
            let y = (1 - q.y) / 2 * size.height - lift; const x = (q.x + 1) / 2 * size.width;
            if (hub && Math.hypot(x - hx, y - hy) < 30) { e.style.opacity = '0'; e.style.pointerEvents = 'none'; return; }
            // names that would cover each other step down a line
            if (taken) { for (let n = 0; n < 5 && taken.some(([a, b]) => Math.abs(a - x) < 90 && Math.abs(b - y) < 17); n++) y += 17; taken.push([x, y]); }
            // keep clear of the words on the left, the menu and the row of planets
            const free = q.z < 1 && y > 88 && y < size.height - 118 && (size.width < 768 || x > size.width * 0.45);
            e.style.opacity = free ? '1' : '0'; e.style.pointerEvents = free && e.tagName === 'BUTTON' ? 'auto' : 'none';
            e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        };
        orbits.forEach(o => { (o.material as LineBasicMaterial).opacity = o.userData.full * reveal.value; });
        if (host.current) host.current.style.opacity = String(Math.max(0, reveal.value * 1.6 - 0.6));
        boxes.length = 0; const taken = boxes;
        // names of things hidden by the chosen moon are left out
        const front = selected?.at(w, new Vector3()), disc = front && selected ? px(selected, front) : 0, eye = camera.position;
        const covered = (p: Vector3) => !!front && selected?.group === 'moon' && p.distanceTo(eye) > front.distanceTo(eye) && p.clone().sub(eye).angleTo(front.clone().sub(eye)) * size.height / (45 * Math.PI / 180) < disc + 20;
        tag.current.forEach(({ e, x }) => { let p = x.at(w, new Vector3()); if (p && x !== selected && covered(p)) p = null; put(e, p, taken, p ? Math.min(size.height * 0.3, px(x, p)) : 0); });
        put(home.current, observer(w, new Vector3()).multiplyScalar(1.002));
    });

    // Click the nearest dot
    useEffect(() => {
        const el = gl.domElement; let d: [number, number] | null = null;
        const near = (e: PointerEvent, max: number) => {
            const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best = max, id: string | null = null;
            sats.forEach((s, i) => {
                if (hidden.has(s.group) && s !== selected) return;
                const p = new Vector3().fromArray(where.current, i * 3); if (p.lengthSq() < 1 || hiddenBehind(p)) return;
                const big = px(s, p); p.project(camera); if (p.z > 1) return; const q = Math.max(0, Math.hypot((p.x + 1) / 2 * r.width - x, (1 - p.y) / 2 * r.height - y) - big);
                if (q < best) { best = q; id = s.id; }
            });
            best = Math.min(best, max * 0.7);
            spots.list.forEach((s, i) => { const p = new Vector3().fromArray(spots.at, i * 3); if (p.lengthSq() < 1 || hiddenBehind(p)) return; p.project(camera); if (p.z > 1) return; const q = Math.hypot((p.x + 1) / 2 * r.width - x, (1 - p.y) / 2 * r.height - y); if (q < best) { best = q; id = s.id; } });
            return id;
        };
        const down = (e: PointerEvent) => { d = [e.clientX, e.clientY]; };
        const up = (e: PointerEvent) => { if (d && Math.hypot(e.clientX - d[0], e.clientY - d[1]) < 6) { const id = near(e, e.pointerType === 'touch' ? 30 : 18); if (id) onPick(id); } d = null; };
        const move = (e: PointerEvent) => { if (!e.buttons && e.pointerType === 'mouse') el.style.cursor = near(e, 18) ? 'pointer' : 'grab'; };
        el.addEventListener('pointerdown', down); el.addEventListener('pointerup', up); el.addEventListener('pointermove', move);
        return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointerup', up); el.removeEventListener('pointermove', move); };
    });
    return <><points geometry={geo} material={mat} frustumCulled={false} />{orbits.map((o, i) => <primitive key={`${sats.length}-${selected?.id}-${i}`} object={o} />)}</>;
}

/** Follows the map's camera on the way in, so that the moons grow together with the planet; then flies to whatever is chosen and then travels along with it */
function Rig({ clock, selected, world, dive, enter, wide, minor, here }: Pick<Props, 'clock' | 'selected' | 'world' | 'dive' | 'enter' | 'wide' | 'minor'> & { here: { current: number } }) {
    const frames = useRef(0);
    /** far enough back to take in almost every moon */
    const all = useMemo(() => { const a = minor.map(m => m.minor!.aKm / (world ? SOLAR_SYSTEM_DATA[world.id].radiusKm : 6378)).sort((x, y) => x - y); return a.length ? Math.min(3600, a[Math.floor((a.length - 1) * 0.9)] * 2.5) : 0; }, [minor, world]);
    const { camera } = useThree(), controls = useRef<ElementRef<typeof OrbitControls>>(null), shift = useRef([0, 0]), began = useRef(false);
    const s = useRef({ t: 1, long: 1.9, from: new Vector3(), off: new Vector3(), goal: new Vector3(), at: new Vector3(), last: new Vector3(), home: new Vector3(), tied: true }).current, v = useMemo(() => new Vector3(), []);
    /** where the camera should end up, relative to its target */
    const aim = (narrow: boolean) => {
        const w = new Date(clock.current), p = selected?.at(w);
        if (!selected || !p) { s.goal.copy(s.home); if (wide && all) s.goal.setLength(all * (narrow ? 1.5 : 1)); return; }
        const sun = world ? sunFrom(world.id, w) : sunDir(w), out = p.clone().normalize(), up = new Vector3(0, 1, 0), moon = selected.group === 'moon' && world;
        // from the sunlit side, with the planet behind it when that is possible
        const side = new Vector3().crossVectors(up, out).normalize(); if (side.dot(sun) < 0) side.negate();
        // a moon that shows us its night side from there is seen from the Sun's side instead
        const day = moon ? 0.22 + 1.5 * Math.max(0, Math.min(1, 0.25 - out.dot(sun))) : 0.35;
        s.goal.copy(out).multiplyScalar(0.9).addScaledVector(sun, day).addScaledVector(side, moon ? 0.2 : 0.45).addScaledVector(up, moon ? 0.12 : 0.3).setLength((moon ? moonR(selected, world) * 5 : craftR(p) * 2.5) * (narrow ? 1.55 : 1));
    };
    const first = useRef(true);
    useEffect(() => { if (first.current) { first.current = false; if (!selected) return; } s.t = 0; s.long = 1.9; s.from.copy(s.at); s.off.copy(camera.position).sub(s.at); aim(window.innerWidth < 768); }, [selected]);   // eslint-disable-line react-hooks/exhaustive-deps
    const calm = useRef(true);
    useEffect(() => { if (calm.current) { calm.current = false; return; } if (selected) return; s.t = 0; s.long = 2.8; s.from.copy(s.at); s.off.copy(camera.position).sub(s.at); aim(window.innerWidth < 768); }, [wide]);   // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => { if (dive) { s.t = 0; s.long = 1.5; s.from.copy(s.at); s.off.copy(camera.position).sub(s.at); s.goal.copy(s.off).setLength(moonR(selected!, world!) * 1.04); } }, [dive]);   // eslint-disable-line react-hooks/exhaustive-deps
    useFrame(({ size }, dt) => {
        const cam = camera as PerspectiveCamera, narrow = size.width < 768, k = 1 - Math.exp(-Math.min(dt, 0.1) * 2.5), c = controls.current, w = new Date(clock.current);
        const mine = enter && flying.id === (world?.id ?? 'earth');          // not when the map is already on its way to another planet
        if (!began.current) {
            began.current = true;
            s.home.copy(homeView(world?.id ?? 'earth', w, narrow)); cam.position.copy(enter ? toClose(viewFrom, v) : s.home); s.off.copy(cam.position); if (!selected) s.goal.copy(s.home);
        }
        if (!selected || !selected.at(w, s.last)) s.last.set(0, 0, 0);
        if (!enter || selected) s.tied = false;
        // one more look at the map after its flight has ended: on a slow device the whole flight can pass between two frames here
        if (mine && s.tied && !selected) { if (!flying.now) s.tied = false; toClose(viewFrom, cam.position); s.off.copy(cam.position); s.at.set(0, 0, 0); cam.lookAt(0, 0, 0); }
        else if (s.t < 1) {
            s.t = Math.min(1, s.t + Math.min(dt, 0.05) / s.long);      // hold still while the two views blend
            const e = s.t * s.t * s.t * (s.t * (s.t * 6 - 15) + 10), a = s.off.length(), b = s.goal.length(), d = s.off.clone().divideScalar(a), g = s.goal.clone().divideScalar(b), ang = d.angleTo(g);
            if (ang > 0.001) d.applyAxisAngle(new Vector3().crossVectors(d, g).normalize(), ang * e);
            s.at.lerpVectors(s.from, s.last, 1 - Math.pow(1 - e, 2)); cam.position.copy(d).multiplyScalar(a * Math.pow(b / a, e)).add(s.at);
        } else { cam.position.add(s.last).sub(s.at); s.at.copy(s.last); }
        // never through the ground
        frames.current++; if (here.current >= 0 && (!mine || flying.near)) here.current += Math.min(dt, 0.1);
        { const q = enter ? Math.min(1, Math.max(0, here.current / 1.1)) : 1; reveal.value = q * q * (3 - 2 * q); }
        const L = cam.position.length(), floor = 1.012; if (L < floor) cam.position.setLength(floor);
        const dist = cam.position.distanceTo(s.at), moon = selected && selected.group === 'moon' && world ? moonR(selected, world) : 0;
        if (c) { c.enabled = s.t >= 1 && !(mine && flying.now); c.target.copy(s.at); c.minDistance = !selected ? 1.5 : moon ? moon * (dive ? 1.01 : 1.35) : craftR(s.last) * 0.8; c.maxDistance = selected ? Math.max(40, world ? world.view : 0) : Math.max(200, all * 1.6); if (c.enabled) c.update(); else cam.lookAt(s.at); }
        cam.near = Math.max(2e-6, Math.min(Math.max(0.05, L * 0.002), (dist - moon) * 0.2, (L - 1) * 0.3 + 1e-4));
        const sh = shift.current; if (frames.current < 2) { sh[0] = narrow ? 0 : -0.17; sh[1] = narrow ? 0.19 : 0; }
        sh[0] += ((narrow ? 0 : -0.17) - sh[0]) * k; sh[1] += ((narrow ? 0.19 : 0) - sh[1]) * k;
        cam.setViewOffset(size.width, size.height, sh[0] * size.width, sh[1] * size.height, size.width, size.height); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    }, -1);
    return <OrbitControls ref={controls} enablePan={false} enableDamping dampingFactor={0.08} rotateSpeed={0.5} />;
}

/** The crowd of small moons: a point and a path for each, and as many names as fit without touching */
function Crowd({ minor, world, clock, selected, lang, onPick, host }: Props & { host: MutableRefObject<HTMLDivElement | null> }) {
    const { camera, gl, size } = useThree(), mat = useMemo(dotMaterial, []), tags = useRef<HTMLDivElement | null>(null);
    const R = world ? SOLAR_SYSTEM_DATA[world.id].radiusKm : 6378;
    const [dots, paths] = useMemo(() => {
        const n = minor.length, at = new Float32Array(n * 3), g = new BufferGeometry(), c = new Color(PATH.moon), S = 120;
        spots.list = minor; spots.at = at;
        g.setAttribute('position', new BufferAttribute(at, 3)); g.setAttribute('size', new BufferAttribute(new Float32Array(minor.map(m => Math.min(10, 4.6 + Math.log10(Math.max(1, m.size!)) * 1.6))), 1));
        g.setAttribute('tint', new BufferAttribute(new Float32Array(minor.flatMap(() => [c.r * 0.9, c.g * 0.9, c.b * 0.9])), 3));
        const pos = new Float32Array(n * S * 6), col = new Float32Array(n * S * 6), crowd = n > 60 ? 0.13 : n > 20 ? 0.22 : 0.42;
        minor.forEach((m, j) => { const p = m.minor!.path(S), k = m.minor!.aKm / R < 30 ? 0.3 : crowd; for (let i = 0; i < S; i++) { p[i].toArray(pos, (j * S + i) * 6); p[i + 1].toArray(pos, (j * S + i) * 6 + 3); for (let q = 0; q < 2; q++) { col[(j * S + i) * 6 + q * 3] = c.r * k; col[(j * S + i) * 6 + q * 3 + 1] = c.g * k; col[(j * S + i) * 6 + q * 3 + 2] = c.b * k; } } });
        const l = new BufferGeometry(); l.setAttribute('position', new BufferAttribute(pos, 3)); l.setAttribute('color', new BufferAttribute(col, 3));
        const lines = new LineSegments(l, new LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false })); lines.frustumCulled = false;
        return [g, lines] as const;
    }, [minor, R]);
    useEffect(() => () => { dots.dispose(); paths.geometry.dispose(); (paths.material as LineBasicMaterial).dispose(); spots.list = []; }, [dots, paths]);
    const pick = useRef(onPick); pick.current = onPick;
    const els = useRef<HTMLElement[]>([]), on = useRef(new Set<number>()), tick = useRef(0), v = useMemo(() => new Vector3(), []), d = useMemo(() => new Vector3(), []);
    useEffect(() => {
        const parent = host.current?.parentElement; if (!parent) return;
        const box = document.createElement('div'); box.className = 'absolute inset-0 pointer-events-none'; parent.appendChild(box); tags.current = box;
        els.current = minor.map(m => { const e = document.createElement('button'); e.className = 'sky-tag sat-name sat-other sat-moon sat-small'; e.textContent = m.name[lang]; e.style.display = 'none'; e.addEventListener('click', () => pick.current(m.id)); box.appendChild(e); return e; });
        on.current.clear();
        return () => { box.remove(); };
    }, [minor, lang, host]);
    useFrame(() => {
        mat.uniforms.px.value = gl.getPixelRatio() * Math.max(0.001, reveal.value);
        (paths.material as LineBasicMaterial).opacity = reveal.value * (selected ? 0.35 : 1);
        if (tags.current) tags.current.style.opacity = String(Math.max(0, reveal.value * 2 - 1));
        const w = new Date(clock.current), choose = tick.current++ % 15 === 0, max = size.width < 768 ? 9 : 30, c = camera.position;
        const place = (i: number) => {
            v.fromArray(spots.at, i * 3); d.copy(v).sub(c); const L = d.length(); d.divideScalar(L); const b = c.dot(d), q = b * b - (c.lengthSq() - 1);
            const behind = q > 0 && -b > 0 && -b - Math.sqrt(q) < L; v.project(camera);
            return { x: (v.x + 1) / 2 * size.width, y: (1 - v.y) / 2 * size.height, ok: !behind && v.z < 1 };
        };
        minor.forEach((m, i) => { m.at(w, v); v.toArray(spots.at, i * 3); });
        dots.attributes.position.needsUpdate = true;
        if (choose) {
            const taken = boxes.slice(), next = new Set<number>(), order = [...Array.from(on.current), ...minor.map((_, i) => i).filter(i => !on.current.has(i)).sort((a, b) => Number(minor[a].minor!.unnamed) - Number(minor[b].minor!.unnamed))];
            const sel = minor.findIndex(m => m === selected), eye = camera.position, f = selected?.at(w, new Vector3());
            const disc = f && selected!.group === 'moon' && world ? moonR(selected!, world) * 1.25 / f.distanceTo(eye) * size.height / 2 / Math.tan((camera as PerspectiveCamera).fov * Math.PI / 360) : 0, fq = f?.project(camera), fx = fq ? (fq.x + 1) / 2 * size.width : 0, fy = fq ? (1 - fq.y) / 2 * size.height : 0;
            for (const i of order) {
                if (next.size >= max) break; if (next.has(i) || i === sel) continue;
                const p = place(i); if (disc && Math.hypot(p.x - fx, p.y - fy) < disc + 30) continue; if (!p.ok || p.y < 96 || p.y > size.height - 124 || p.x > size.width - 90 || (size.width >= 768 ? p.x < size.width * 0.45 : p.x < 4 || p.y > size.height * 0.46)) continue;
                if (taken.some(([a, b]) => Math.abs(a - p.x) < 104 && Math.abs(b - p.y) < 22)) continue;
                next.add(i); taken.push([p.x, p.y]);
            }
            els.current.forEach((e, i) => { const s = next.has(i); if (s !== on.current.has(i)) { e.style.display = s ? '' : 'none'; } });
            on.current = next;
        }
        on.current.forEach(i => { const p = place(i), e = els.current[i]; if (e) e.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`; });
    });
    return <><points geometry={dots} material={mat} frustumCulled={false} /><primitive object={paths} /></>;
}

/** Around Earth: the faint cage of paths of everything up there */
function Lanes({ sats, hidden, selected, clock }: Pick<Props, 'sats' | 'hidden' | 'selected' | 'clock'>) {
    const group = useRef<Group>(null), todo = useRef<Mover[]>([]), mat = useMemo(() => new LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }), []), few = useRef(false);
    const clear = () => { const g = group.current; if (g) [...g.children].forEach(c => { g.remove(c); (c as LineSegments).geometry.dispose(); }); };
    useEffect(() => { clear(); todo.current = sats.filter(s => !hidden.has(s.group)); few.current = todo.current.length < 40; return clear; }, [sats, hidden]);
    useFrame(() => {
        mat.opacity = reveal.value * (selected ? 0.3 : 1);
        const part = todo.current.splice(0, 10), g = group.current; if (!part.length || !g) return;       // ten paths a frame, so that no frame has to wait
        const pos: number[] = [], col: number[] = [], c = new Color(PATH.craft), t = clock.current;
        part.forEach(s => { const lap = s.periodMin * 60_000, k = few.current ? 0.42 : s.group === 'station' || s.group === 'telescope' ? 0.3 : 0.05, p = smoothLap(dt => s.at(new Date(t + dt)), lap, 96, 0.1); for (let i = 0; i + 1 < p.length; i++) { pos.push(p[i].x, p[i].y, p[i].z, p[i + 1].x, p[i + 1].y, p[i + 1].z); for (let n = 0; n < 2; n++) col.push(c.r * k, c.g * k, c.b * k); } });
        const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); geo.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
        const l = new LineSegments(geo, mat); l.frustumCulled = false; g.add(l);
    });
    return <group ref={group} />;
}

/** Sits beside the planet: says so once its picture has loaded and been drawn */
function Loaded({ here, onReady }: { here: { current: number }; onReady?: () => void }) {
    const n = useRef(0);
    useFrame(() => { if (++n.current === 3) { here.current = 0; onReady?.(); } });
    return null;
}

/** Everything this view draws, tried out once in a corner nobody sees, so that the first planet does not have to wait for it */
function Ready({ busy }: { busy: MutableRefObject<boolean> }) {
    const gl = useThree(s => s.gl), ref = useRef<Group>(null), n = useRef(0);
    const parts = useMemo(() => {
        const t = new DataTexture(new Uint8Array([90, 90, 90, 255]), 1, 1); t.needsUpdate = true;
        const ball = new SphereGeometry(1, 6, 4), tint = new BufferAttribute(new Float32Array(ball.attributes.position.count * 3).fill(0.5), 3), seen = ball.clone(); seen.setAttribute('color', tint);
        const dots = ball.clone(); dots.setAttribute('size', new BufferAttribute(new Float32Array(tint.count).fill(1), 1)); dots.setAttribute('tint', tint);
        const sat = SOLAR_SYSTEM_DATA.saturn, line = { transparent: true, depthWrite: false } as const, out: Object3D[] = [
            new Mesh(ball, earthMaterial(t, t, t)), new Mesh(ball, airMaterial()), new Mesh(ball, planetMaterial(t, sat, 1, t)), new Mesh(ball, ringMaterial(t, 1, 1)), new Mesh(ball, moonMaterial(t, 1, false)), new Points(dots, dotMaterial()),
            new LineSegments(seen, new LineBasicMaterial({ ...line, vertexColors: true, blending: AdditiveBlending })), new Line(ball, new LineBasicMaterial({ transparent: true })), new InstancedMesh(seen, new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1 }), 1)];
        out.forEach(o => { o.frustumCulled = false; }); return out;
    }, []);
    useFrame(() => { if (ref.current && ++n.current > 3) ref.current.visible = false; });
    useEffect(() => {
        const wait = () => busy.current || flying.now, far = ['jupiter', 'saturn', 'mars', 'uranus', 'neptune'].map(k => mapOf(SOLAR_SYSTEM_DATA[k].textureUrl!));
        // In the dark: the programs and the Earth. The other planets follow quietly while people read.
        void prime(gl, ['/textures/earth.jpg', '/textures/earth_lights.png', '/textures/earth_clouds.png'], () => false, 30).then(() => {
            useBoot.setState({ close: true });
            if (window.innerWidth >= 768) setTimeout(() => void prime(gl, [...far, '/textures/saturn_rings.png'], wait, 220), 900);
        });
    }, [gl, busy]);
    return <group ref={ref} scale={1e-6}>{parts.map((o, i) => <primitive key={i} object={o} />)}</group>;
}

/** One view for all planets. It stays in the page: making a new one for every planet froze the picture each time. */
export default function Globe(p: Props & { /** the planet on show; null while the view rests */ at: string | null }) {
    const here = useRef(-1), host = useRef<HTMLDivElement | null>(null), done = useBoot(s => s.close), [warm, setWarm] = useState(true), [judge, setJudge] = useState(false), [sharp, setSharp] = useState(1.75), busy = useRef(false); busy.current = !!p.at;
    useEffect(() => { if (!done) return; const h = setTimeout(() => setWarm(false), 200), j = setTimeout(() => setJudge(true), 4000); return () => { clearTimeout(h); clearTimeout(j); }; }, [done]);
    const last = useRef<string | null>(null); if (last.current !== p.at) { last.current = p.at; here.current = -1; reveal.value = 0; }
    const ready = <Loaded here={here} onReady={p.onReady} />;
    return (
        <div className="absolute inset-0 overflow-hidden bg-black">
            <Canvas frameloop={p.at || warm ? 'always' : 'never'} dpr={[Math.min(1, sharp), sharp]} camera={{ fov: 45, near: 0.05, far: 12000, up: UPRIGHT }} gl={{ antialias: true }} onCreated={({ gl }) => { gl.debug.checkShaderErrors = false; }}>
                {p.at && judge && <PerformanceMonitor key={p.at} bounds={frameBounds} onDecline={() => setSharp(s => Math.max(1, s - 0.25))} />}
                <Light world={p.world} clock={p.clock} selected={p.selected} />
                <Sky /><Ready busy={busy} />
                {p.at && <group key={p.at} dispose={null}>
                    <Rig clock={p.clock} selected={p.selected} world={p.world} dive={p.dive} enter={p.enter} wide={p.wide} minor={p.minor} here={here} />
                    {p.world ? <Suspense fallback={null}><Planet world={p.world} clock={p.clock} />{ready}</Suspense> : <><Suspense fallback={null}><Earth clock={p.clock} />{ready}</Suspense><Air clock={p.clock} /></>}
                    {p.world && <Moons sats={p.sats} world={p.world} clock={p.clock} selected={p.selected} />}
                    <Fleet sats={p.sats} world={p.world} clock={p.clock} selected={p.selected} hidden={p.hidden} />
                    {p.world && p.selected?.minor && <SmallMoon key={p.selected.id} m={p.selected} world={p.world} clock={p.clock} />}
                    {!p.world && <Lanes sats={p.sats} hidden={p.hidden} selected={p.selected} clock={p.clock} />}
                    {p.selected && p.selected.group !== 'moon' && <Hero key={p.selected.id} m={p.selected} world={p.world} clock={p.clock} />}
                    <Swarm {...p} host={host} />
                    {p.minor.length > 0 && <Crowd {...p} host={host} />}
                </group>}
            </Canvas>
            <div ref={host} className="absolute inset-0 pointer-events-none" />
        </div>
    );
}
