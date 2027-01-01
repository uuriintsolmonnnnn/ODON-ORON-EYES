"use client";

import { ElementRef, MutableRefObject, Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, useTexture } from '@react-three/drei';
import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, DoubleSide, Line, LineBasicMaterial, Mesh, PerspectiveCamera, RingGeometry, ShaderMaterial, SphereGeometry, SRGBColorSpace, Vector3 } from 'three';
import { gstime } from 'satellite.js';
import { GROUPS, Mover, observer, sunDir } from '@/lib/satellites';
import { equatorial } from '@/lib/horizon';
import { starTint, useStars } from '@/lib/stars';
import { bodyMatrix, sunFrom, World } from '@/lib/worlds';
import { SOLAR_SYSTEM_DATA } from '@/lib/data';
import type { Lang } from '@/lib/store';
import { craftR, Fleet, Hero, Light, moonR, Moons } from './Bodies';

interface Props { sats: Mover[]; world: World | null; clock: MutableRefObject<number>; selected: Mover | null; onPick: (id: string | null) => void; lang: Lang; ub: string; hidden: Set<string>; /** coming in to land on the chosen moon */ dive?: boolean; /** where the map's camera was, in planet radii: this view takes over from there */ enter?: Vector3 | null; onReady?: () => void }

function Earth({ clock }: { clock: MutableRefObject<number> }) {
    const ref = useRef<Mesh>(null);
    const [day, night, clouds] = useTexture(['/textures/earth.jpg', '/textures/earth_lights.png', '/textures/earth_clouds.png']);
    const gl = useThree(s => s.gl);
    const mat = useMemo(() => {
        [day, night, clouds].forEach(t => { t.colorSpace = SRGBColorSpace; t.anisotropy = gl.capabilities.getMaxAnisotropy(); t.needsUpdate = true; });
        return new ShaderMaterial({
            uniforms: { day: { value: day }, night: { value: night }, clouds: { value: clouds }, sun: { value: new Vector3(1, 0, 0) } },
            vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vP; void main() { vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
            fragmentShader: `
                uniform sampler2D day, night, clouds; uniform vec3 sun; varying vec2 vUv; varying vec3 vN; varying vec3 vP;
                void main() {
                    vec3 N = normalize(vN), V = normalize(cameraPosition - vP); float l = dot(N, sun), lit = smoothstep(-0.1, 0.25, l);
                    vec3 d = texture2D(day, vUv).rgb; float cl = texture2D(clouds, vUv).a;
                    vec3 c = mix(d * 1.25, vec3(0.95), cl * 0.75) * (0.02 + 1.05 * lit * (0.35 + 0.65 * max(l, 0.0)));
                    vec3 city = texture2D(night, vUv).rgb; c += city * smoothstep(0.022, 0.09, dot(city, vec3(0.3, 0.59, 0.11))) * vec3(1.0, 0.78, 0.5) * (1.0 - lit) * 1.5 + d * vec3(0.05, 0.07, 0.12) * (1.0 - lit) * mix(1.0, 0.16, smoothstep(0.3, 0.7, dot(d, vec3(0.3, 0.59, 0.11))));
                    float rim = pow(1.0 - max(dot(N, V), 0.0), 3.5); c += vec3(0.28, 0.52, 1.0) * rim * (0.1 + 0.9 * smoothstep(-0.3, 0.5, l)) * 0.7;
                    gl_FragColor = vec4(c, 1.0);
                    #include <colorspace_fragment>
                }`,
        });
    }, [day, night, clouds, gl]);
    useFrame(() => { const w = new Date(clock.current); if (ref.current) ref.current.rotation.y = gstime(w); sunDir(w, mat.uniforms.sun.value); });
    return <mesh ref={ref} material={mat}><sphereGeometry args={[1, 96, 64]} /></mesh>;
}

/** Any other planet: real pole and spin, real sunlight */
function Planet({ world, clock }: { world: World; clock: MutableRefObject<number> }) {
    const b = SOLAR_SYSTEM_DATA[world.id], ref = useRef<Mesh>(null), ring = b.ring;
    const tex = useTexture(b.textureUrl!), gl = useThree(s => s.gl);
    const [mat, geo] = useMemo(() => {
        tex.colorSpace = SRGBColorSpace; tex.anisotropy = gl.capabilities.getMaxAnisotropy(); tex.needsUpdate = true;
        const g = new SphereGeometry(1, 96, 64); g.scale(1, b.flattening ?? 1, 1); g.computeVertexNormals();
        return [new ShaderMaterial({
            uniforms: { map: { value: tex }, sun: { value: new Vector3(1, 0, 0) }, air: { value: new Color(b.atmosphere?.color ?? '#000') }, k: { value: b.atmosphere ? 0.5 : 0 } },
            vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vP; void main() { vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
            fragmentShader: `uniform sampler2D map; uniform vec3 sun, air; uniform float k; varying vec2 vUv; varying vec3 vN; varying vec3 vP;
                void main() { vec3 N = normalize(vN); float l = dot(N, sun), lit = smoothstep(-0.06, 0.18, l); vec3 c = texture2D(map, vUv).rgb * (0.045 + 1.15 * lit * (0.3 + 0.7 * max(l, 0.0)));
                c += air * pow(1.0 - max(dot(N, normalize(cameraPosition - vP)), 0.0), 3.5) * smoothstep(-0.2, 0.5, l) * k; gl_FragColor = vec4(c, 1.0);
                #include <colorspace_fragment>
                }`,
        }), g];
    }, [tex, gl, b]);
    useFrame(() => {
        const w = new Date(clock.current); if (!ref.current) return;
        ref.current.matrixAutoUpdate = false; bodyMatrix(world, w, ref.current.matrix); ref.current.matrixWorldNeedsUpdate = true;
        sunFrom(world.id, w, mat.uniforms.sun.value);
    }, -1);
    return <mesh ref={ref} material={mat} geometry={geo}>{ring?.textureUrl && <Ring inner={ring.innerRadius / b.radius} outer={ring.outerRadius / b.radius} url={ring.textureUrl} top={!!ring.textureOuterAtTop} opacity={ring.opacity ?? 0.95} />}</mesh>;
}

function Ring({ inner, outer, url, top, opacity }: { inner: number; outer: number; url: string; top: boolean; opacity: number }) {
    const tex = useTexture(url);
    const geo = useMemo(() => {
        tex.colorSpace = SRGBColorSpace; tex.needsUpdate = true;
        const g = new RingGeometry(inner, outer, 160, 1), p = g.attributes.position, uv = g.attributes.uv, v = new Vector3();
        for (let i = 0; i < p.count; i++) { const t = (v.fromBufferAttribute(p, i).length() - inner) / (outer - inner); uv.setXY(i, t, top ? t : 1 - t); }
        return g;
    }, [tex, inner, outer, top]);
    return <mesh geometry={geo} rotation={[-Math.PI / 2, 0, 0]}><meshBasicMaterial map={tex} side={DoubleSide} transparent opacity={opacity} depthWrite={false} color="#d8d2c6" /></mesh>;
}

function Air({ clock }: { clock: MutableRefObject<number> }) {
    const mat = useMemo(() => new ShaderMaterial({
        uniforms: { sun: { value: new Vector3(1, 0, 0) } },
        vertexShader: 'varying vec3 vN; varying vec3 vP; void main() { vN = normalize(normal); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform vec3 sun; varying vec3 vN; varying vec3 vP; void main() { float g = pow(clamp(-dot(normalize(vN), normalize(cameraPosition - vP)) * 2.1, 0.0, 1.0), 2.4); gl_FragColor = vec4(vec3(0.25, 0.5, 1.0) * g * smoothstep(-0.35, 0.5, dot(normalize(vN), sun)) * 0.75, 1.0); }',
        side: BackSide, blending: AdditiveBlending, transparent: true, depthWrite: false,
    }), []);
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
    useFrame(() => { mat.uniforms.px.value = gl.getPixelRatio(); });
    return stars ? <points geometry={geo} material={mat} frustumCulled={false} /> : null;
}

/** A point of the lap that follows from the state nearest to now */
function orbitPoint(x: Mover, t0: number, dt: number) {
    const st = x.states!, step = st.length > 1 ? st[1][0] - st[0][0] : 1, i = Math.max(0, Math.min(st.length - 1, Math.round((t0 - st[0][0]) / step)));
    return x.from!(st[i], t0 + dt);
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
        const pts: Vector3[] = [], t0 = clock.current, lap = Number.isFinite(x.periodMin) ? x.periodMin * 60_000 : 0;
        // from one state, so the loop closes
        for (let i = 0; i <= 360 && lap; i++) { const p = x.states ? orbitPoint(x, t0, lap * i / 360) : x.at(new Date(t0 + lap * i / 360)); if (p) pts.push(p.clone()); }
        const l = new Line(new BufferGeometry().setFromPoints(pts), new LineBasicMaterial({ color: GROUPS[x.group].color, transparent: true, opacity: x === selected ? (x.group === 'moon' ? 0.1 : 0.85) : selected ? 0.16 : 0.32 }));
        l.frustumCulled = false;
        return l;
    }), [sats, selected, clock]);

    const tag = useRef<{ e: HTMLElement; x: Mover }[]>([]), home = useRef<HTMLSpanElement | null>(null);
    useEffect(() => {
        const h = host.current; if (!h) return;
        const z = document.createElement('span'); z.className = 'sky-tag sat-home'; z.textContent = ub;
        tag.current = sats.filter(x => x === selected || x.label).map(x => {
            const e = document.createElement(x.label ? 'button' : 'span');
            e.className = `sky-tag sat-name ${x.label && x !== selected ? 'sat-other' : ''}`; e.textContent = x.name[lang];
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
        const put = (e: HTMLElement | null, p: Vector3 | null, taken?: [number, number][], lift = 0) => {
            if (!e) return;
            if (!p || hiddenBehind(p)) { e.style.opacity = '0'; return; }
            const q = p.clone().project(camera);
            let y = (1 - q.y) / 2 * size.height - lift; const x = (q.x + 1) / 2 * size.width;
            // names that would cover each other step down a line
            if (taken) { for (let n = 0; n < 5 && taken.some(([a, b]) => Math.abs(a - x) < 90 && Math.abs(b - y) < 17); n++) y += 17; taken.push([x, y]); }
            // keep clear of the words on the left, the menu and the row of planets
            const free = q.z < 1 && y > 88 && y < size.height - 118 && (size.width < 768 || x > size.width * 0.45);
            e.style.opacity = free ? '1' : '0'; e.style.pointerEvents = free && e.tagName === 'BUTTON' ? 'auto' : 'none';
            e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        };
        const taken: [number, number][] = [];
        // names of things hidden by the chosen moon are left out
        const front = selected?.at(w, new Vector3()), disc = front && selected ? px(selected, front) : 0, eye = camera.position;
        const covered = (p: Vector3) => !!front && selected?.group === 'moon' && p.distanceTo(eye) > front.distanceTo(eye) && p.clone().sub(eye).angleTo(front.clone().sub(eye)) * size.height / (42 * Math.PI / 180) < disc + 20;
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

/** Starts above Mongolia; flies to whatever is chosen and then travels along with it */
function Rig({ clock, selected, world, dive, enter, onReady }: Pick<Props, 'clock' | 'selected' | 'world' | 'dive' | 'enter' | 'onReady'>) {
    const frames = useRef(0);
    const { camera } = useThree(), controls = useRef<ElementRef<typeof OrbitControls>>(null), shift = useRef([0, 0]), began = useRef(false);
    const s = useRef({ t: 1, long: 1.9, from: new Vector3(), off: new Vector3(), goal: new Vector3(), at: new Vector3(), last: new Vector3(), home: new Vector3() }).current;
    /** where the camera should end up, relative to its target */
    const aim = (narrow: boolean) => {
        const w = new Date(clock.current), p = selected?.at(w);
        if (!selected || !p) { s.goal.copy(s.home); return; }
        const sun = world ? sunFrom(world.id, w) : sunDir(w), out = p.clone().normalize(), up = new Vector3(0, 1, 0), moon = selected.group === 'moon' && world;
        // from the sunlit side, with the planet behind it when that is possible
        const side = new Vector3().crossVectors(up, out).normalize(); if (side.dot(sun) < 0) side.negate();
        // a moon that shows us its night side from there is seen from the Sun's side instead
        const day = moon ? 0.22 + 1.5 * Math.max(0, Math.min(1, 0.25 - out.dot(sun))) : 0.35;
        s.goal.copy(out).multiplyScalar(0.9).addScaledVector(sun, day).addScaledVector(side, moon ? 0.2 : 0.45).addScaledVector(up, moon ? 0.12 : 0.3).setLength((moon ? moonR(selected, world) * 5 : craftR(p) * 2.5) * (narrow ? 1.55 : 1));
    };
    const first = useRef(true);
    useEffect(() => { if (first.current) { first.current = false; if (!selected) return; } s.t = 0; s.long = 1.9; s.from.copy(s.at); s.off.copy(camera.position).sub(s.at); aim(window.innerWidth < 768); }, [selected]);   // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => { if (dive) { s.t = 0; s.long = 1.5; s.from.copy(s.at); s.off.copy(camera.position).sub(s.at); s.goal.copy(s.off).setLength(moonR(selected!, world!) * 1.04); } }, [dive]);   // eslint-disable-line react-hooks/exhaustive-deps
    useFrame(({ size }, dt) => {
        const cam = camera as PerspectiveCamera, narrow = size.width < 768, k = 1 - Math.exp(-Math.min(dt, 0.1) * 2.5), c = controls.current, w = new Date(clock.current);
        if (!began.current) {
            began.current = true;
            // other planets: from the sunny side, a little above the plane of the moons
            if (world) { const q = sunFrom(world.id, w), m = bodyMatrix(world, w), up = new Vector3().setFromMatrixColumn(m, 1), side = new Vector3().crossVectors(up, q).normalize(); cam.position.copy(q).multiplyScalar(0.75).addScaledVector(side, 0.6).addScaledVector(up, 0.42).setLength(Math.max(4.2, world.view * 0.44) * (narrow ? 1.5 : 1)); cam.up.set(0, 1, 0); }
            else { const o = observer(w); cam.position.copy(o.normalize()).add(new Vector3(0, 0.1, 0)).setLength(narrow ? 6.8 : 4.6); }
            s.home.copy(cam.position); s.off.copy(cam.position);
            // take over exactly where the map left off, then draw back until the moons come into view
            if (enter) { s.off.copy(enter); cam.position.copy(enter); if (!selected) { s.goal.copy(s.home); s.t = 0; s.long = 3.2; } }
        }
        if (!selected || !selected.at(w, s.last)) s.last.set(0, 0, 0);
        if (s.t < 1) {
            s.t = Math.min(1, s.t + Math.min(dt, 0.05) / s.long);
            const e = s.t * s.t * s.t * (s.t * (s.t * 6 - 15) + 10), a = s.off.length(), b = s.goal.length(), d = s.off.clone().divideScalar(a), g = s.goal.clone().divideScalar(b), ang = d.angleTo(g);
            if (ang > 0.001) d.applyAxisAngle(new Vector3().crossVectors(d, g).normalize(), ang * e);
            s.at.lerpVectors(s.from, s.last, 1 - Math.pow(1 - e, 2)); cam.position.copy(d).multiplyScalar(a * Math.pow(b / a, e)).add(s.at);
        } else { cam.position.add(s.last).sub(s.at); s.at.copy(s.last); }
        // never through the ground
        if (++frames.current === 3) onReady?.();
        const L = cam.position.length(), floor = 1.012; if (L < floor) cam.position.setLength(floor);
        const dist = cam.position.distanceTo(s.at), moon = selected && selected.group === 'moon' && world ? moonR(selected, world) : 0;
        if (c) { c.enabled = s.t >= 1; c.target.copy(s.at); c.minDistance = !selected ? 1.5 : moon ? moon * (dive ? 1.01 : 1.35) : craftR(s.last) * 0.8; c.maxDistance = selected ? Math.max(40, world ? world.view : 0) : 200; if (s.t >= 1) c.update(); else cam.lookAt(s.at); }
        cam.near = Math.max(2e-6, Math.min(0.05, (dist - moon) * 0.2, (L - 1) * 0.3 + 1e-4));
        const sh = shift.current; if (frames.current < 2) { sh[0] = narrow ? 0 : -0.17; sh[1] = narrow ? 0.19 : 0; }
        sh[0] += ((narrow ? 0 : -0.17) - sh[0]) * k; sh[1] += ((narrow ? 0.19 : 0) - sh[1]) * k;
        cam.setViewOffset(size.width, size.height, sh[0] * size.width, sh[1] * size.height, size.width, size.height); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    }, -1);
    return <OrbitControls ref={controls} enablePan={false} enableDamping dampingFactor={0.08} rotateSpeed={0.5} />;
}

export default function Globe(p: Props) {
    const host = useRef<HTMLDivElement | null>(null);
    return (
        <div className="absolute inset-0 overflow-hidden bg-black">
            <Canvas dpr={[1, 2]} camera={{ fov: 42, near: 0.05, far: 900 }} gl={{ antialias: true }}>
                <Rig clock={p.clock} selected={p.selected} world={p.world} dive={p.dive} enter={p.enter} onReady={p.onReady} />
                <Light world={p.world} clock={p.clock} selected={p.selected} />
                <Sky />{p.world ? <Suspense fallback={null}><Planet world={p.world} clock={p.clock} /></Suspense> : <><Suspense fallback={null}><Earth clock={p.clock} /></Suspense><Air clock={p.clock} /></>}
                {p.world && <Moons sats={p.sats} world={p.world} clock={p.clock} />}
                <Fleet sats={p.sats} world={p.world} clock={p.clock} selected={p.selected} hidden={p.hidden} />
                {p.selected && p.selected.group !== 'moon' && <Hero key={p.selected.id} m={p.selected} world={p.world} clock={p.clock} />}
                <Swarm {...p} host={host} />
            </Canvas>
            <div ref={host} className="absolute inset-0 pointer-events-none" />
        </div>
    );
}
