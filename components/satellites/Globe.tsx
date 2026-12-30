"use client";

import { MutableRefObject, Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, useTexture } from '@react-three/drei';
import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, Line, LineBasicMaterial, Mesh, PerspectiveCamera, ShaderMaterial, SRGBColorSpace, Vector3 } from 'three';
import { gstime } from 'satellite.js';
import { eci, GROUPS, observer, Sat, sunDir } from '@/lib/satellites';
import { equatorial } from '@/lib/horizon';
import { starTint, useStars } from '@/lib/stars';
import type { Lang } from '@/lib/store';

export const PANEL_W = 400, PANEL_H = 0.46;
interface Props { sats: Sat[]; clock: MutableRefObject<number>; selected: Sat | null; onPick: (id: string | null) => void; lang: Lang; ub: string; hidden: Set<string> }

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
                    c += texture2D(night, vUv).rgb * vec3(1.0, 0.78, 0.5) * (1.0 - lit) * 1.5 + d * vec3(0.05, 0.07, 0.12) * (1.0 - lit);
                    float rim = pow(1.0 - max(dot(N, V), 0.0), 3.5); c += vec3(0.28, 0.52, 1.0) * rim * (0.1 + 0.9 * smoothstep(-0.3, 0.5, l)) * 0.7;
                    gl_FragColor = vec4(c, 1.0);
                    #include <colorspace_fragment>
                }`,
        });
    }, [day, night, clouds, gl]);
    useFrame(() => { const w = new Date(clock.current); if (ref.current) ref.current.rotation.y = gstime(w); sunDir(w, mat.uniforms.sun.value); });
    return <mesh ref={ref} material={mat}><sphereGeometry args={[1, 96, 64]} /></mesh>;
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

function Swarm({ sats, clock, selected, onPick, lang, ub, hidden, host }: Props & { host: MutableRefObject<HTMLDivElement | null> }) {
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
            const on = x === selected, big = x.group === 'station' || x.group === 'mongolia' || x.group === 'telescope';
            s.setX(i, hidden.has(x.group) && !on ? 0 : on ? 20 : big ? 13 : 8);
            const col = new Color(GROUPS[x.group].color); if (selected && !on) col.multiplyScalar(0.5); c.setXYZ(i, col.r, col.g, col.b);
        });
        s.needsUpdate = c.needsUpdate = true;
    }, [geo, sats, selected, hidden]);

    // one lap of the chosen satellite
    const orbit = useMemo(() => {
        if (!selected) return null;
        const pts: Vector3[] = [], t0 = clock.current;
        for (let i = 0; i <= 240; i++) { const p = eci(selected, new Date(t0 + selected.periodMin * 60_000 * i / 240)); if (p) pts.push(p); }
        const l = new Line(new BufferGeometry().setFromPoints(pts), new LineBasicMaterial({ color: GROUPS[selected.group].color, transparent: true, opacity: 0.8 }));
        l.frustumCulled = false;
        return l;
    }, [selected, clock]);

    const tag = useRef<HTMLSpanElement | null>(null), home = useRef<HTMLSpanElement | null>(null);
    useEffect(() => {
        const h = host.current; if (!h) return;
        const a = document.createElement('span'), z = document.createElement('span');
        a.className = 'sky-tag sat-name'; a.textContent = selected?.name[lang] ?? ''; z.className = 'sky-tag sat-home'; z.textContent = ub;
        h.replaceChildren(a, z); tag.current = a; home.current = z;
        return () => h.replaceChildren();
    }, [selected, lang, ub, host]);

    const v = useMemo(() => new Vector3(), []);
    const hiddenBehind = (p: Vector3) => { const c = camera.position, d = p.clone().sub(c), L = d.length(); d.divideScalar(L); const b = c.dot(d), q = b * b - (c.lengthSq() - 0.998); return q > 0 && -b - Math.sqrt(q) > 0 && -b - Math.sqrt(q) < L - 0.01; };
    useFrame(() => {
        mat.uniforms.px.value = gl.getPixelRatio();
        const w = new Date(clock.current), pos = where.current;
        sats.forEach((s, i) => { if (eci(s, w, v)) v.toArray(pos, i * 3); else pos.fill(0, i * 3, i * 3 + 3); });
        geo.attributes.position.needsUpdate = true;
        const put = (e: HTMLElement | null, p: Vector3 | null) => {
            if (!e) return;
            if (!p || hiddenBehind(p)) { e.style.opacity = '0'; return; }
            const q = p.clone().project(camera);
            e.style.opacity = q.z < 1 ? '1' : '0';
            e.style.transform = `translate(${((q.x + 1) / 2 * size.width).toFixed(1)}px, ${((1 - q.y) / 2 * size.height).toFixed(1)}px)`;
        };
        put(tag.current, selected ? eci(selected, w, new Vector3()) : null);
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
                p.project(camera); const q = Math.hypot((p.x + 1) / 2 * r.width - x, (1 - p.y) / 2 * r.height - y);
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
    return <><points geometry={geo} material={mat} frustumCulled={false} />{orbit && <primitive object={orbit} />}</>;
}

/** Starts above Mongolia; pulls back when a far orbit is chosen */
function Rig({ clock, selected }: Pick<Props, 'clock' | 'selected'>) {
    const { camera } = useThree(), want = useRef<number | null>(null), shift = useRef([0, 0]), began = useRef(false);
    useEffect(() => { if (selected) { const p = eci(selected, new Date(clock.current)); if (p) want.current = Math.min(75, Math.max(3.6, p.length() * 2.9)); } }, [selected, clock]);
    useFrame(({ size }, dt) => {
        const cam = camera as PerspectiveCamera, narrow = size.width < 768, k = 1 - Math.exp(-Math.min(dt, 0.1) * 2.5);
        if (!began.current) { began.current = true; const o = observer(new Date(clock.current)); cam.position.copy(o.normalize()).add(new Vector3(0, 0.1, 0)).setLength(narrow ? 6.6 : 4); }
        if (want.current) { const L = cam.position.length(), n = L * Math.pow(want.current * (narrow ? 1.7 : 1) / L, k); cam.position.setLength(n); if (Math.abs(n / (want.current * (narrow ? 1.7 : 1)) - 1) < 0.01) want.current = null; }
        const sh = shift.current; sh[0] += ((!narrow ? PANEL_W / 2 / size.width : 0) - sh[0]) * k; sh[1] += ((narrow ? PANEL_H / 2 - 0.02 : 0) - sh[1]) * k;
        cam.setViewOffset(size.width, size.height, sh[0] * size.width, sh[1] * size.height, size.width, size.height); cam.updateProjectionMatrix();
    });
    return <OrbitControls enablePan={false} enableDamping dampingFactor={0.08} rotateSpeed={0.5} minDistance={1.5} maxDistance={80} onStart={() => { want.current = null; }} />;
}

export default function Globe(p: Props) {
    const host = useRef<HTMLDivElement | null>(null);
    return (
        <div className="absolute inset-0 overflow-hidden bg-black">
            <Canvas dpr={[1, 2]} camera={{ fov: 42, near: 0.05, far: 900 }} gl={{ antialias: true }}>
                <Rig clock={p.clock} selected={p.selected} />
                <Sky /><Suspense fallback={null}><Earth clock={p.clock} /></Suspense><Air clock={p.clock} />
                <Swarm {...p} host={host} />
            </Canvas>
            <div ref={host} className="absolute inset-0 pointer-events-none" />
        </div>
    );
}
