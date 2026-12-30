"use client";

import { MutableRefObject, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Line, LineBasicMaterial, LineDashedMaterial, PerspectiveCamera, ShaderMaterial, Vector3 } from 'three';
import { starTint, useStars } from '@/lib/stars';
import { FIGURES } from '@/lib/mongolSky';
import { altAz, NAMES } from '@/lib/events';
import { equatorial, horizontal, skyMatrix, altitude, azimuth } from '@/lib/horizon';
import type { Lang } from '@/lib/store';

const R = 100, D = Math.PI / 180;
const PLANETS: [string, string, number][] = [['moon', '#f4f1e8', 15], ['venus', '#fff6df', 9], ['jupiter', '#ffe6c4', 8], ['mars', '#ff9d6e', 6.5], ['saturn', '#f3dfae', 6], ['mercury', '#e9ddcc', 5]];

export interface Aim { az: number; alt: number; fov: number }
/** Width of the story panel on a wide screen, and its share of the height on a phone */
export const PANEL_W = 460, PANEL_H = 0.52;
interface Props { time: MutableRefObject<number>; aim: MutableRefObject<Aim>; goal: MutableRefObject<Aim | null>; selected: string | null; lang: Lang; onPick: (id: string) => void }

/** Middle of a figure on the equatorial sphere */
export function figureCentre(id: string) {
    const f = FIGURES.find(x => x.id === id)!;
    const c = new Vector3();
    (f.centre ?? f.stars.map((_, i) => i)).forEach(i => c.add(equatorial(f.stars[i].ra, f.stars[i].dec)));
    return c.normalize();
}

/** Where a figure stands over Ulaanbaatar at time t */
export function figureAltAz(id: string, t: number) {
    const v = figureCentre(id).applyMatrix4(skyMatrix(t));
    return { alt: altitude(v), az: azimuth(v) };
}

function starMaterial() {
    return new ShaderMaterial({
        uniforms: { px: { value: 1 }, zoom: { value: 1 }, day: { value: 0 } },
        vertexShader: `
            uniform float px; uniform float zoom; attribute float size; attribute vec3 tint; varying vec3 vT; varying float vS;
            void main() { vT = tint; vS = size; gl_PointSize = size * px * zoom; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
            uniform float day; varying vec3 vT; varying float vS;
            void main() {
                float d = length(gl_PointCoord - 0.5) * 2.0;
                float core = smoothstep(0.5, 0.05, d), halo = pow(max(0.0, 1.0 - d), 2.6) * 0.6;
                gl_FragColor = vec4(mix(vT, vec3(1.0), core * 0.22) * (core + halo) * (1.0 - day), 1.0);
            }`,
        transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending,
    });
}

function Stars({ time }: { time: MutableRefObject<number> }) {
    const stars = useStars();
    const mat = useMemo(starMaterial, []);
    const gl = useThree(s => s.gl);
    const geo = useMemo(() => {
        const g = new BufferGeometry();
        if (!stars) return g;
        const pos = new Float32Array(stars.length * 3), size = new Float32Array(stars.length), tint = new Float32Array(stars.length * 3), v = new Vector3();
        stars.forEach((s, i) => {
            equatorial(s.ra, s.dec, v).multiplyScalar(R).toArray(pos, i * 3);
            const m = Math.pow(10, -0.4 * (s.mag - 1) * 0.5);
            size[i] = Math.min(30, 3.4 + 14 * m);
            const k = Math.min(1.08, 0.34 + 1.2 * m);
            starTint(s.bv).forEach((c, j) => { tint[i * 3 + j] = Math.pow(c, 2.2) * k; });
        });
        g.setAttribute('position', new BufferAttribute(pos, 3));
        g.setAttribute('size', new BufferAttribute(size, 1));
        g.setAttribute('tint', new BufferAttribute(tint, 3));
        return g;
    }, [stars]);
    useFrame(({ camera }) => {
        mat.uniforms.px.value = gl.getPixelRatio();
        mat.uniforms.zoom.value = Math.min(1.9, Math.pow(62 / (camera as PerspectiveCamera).fov, 0.35));
        mat.uniforms.day.value = daylight(time.current) * 0.96;
    });
    if (!stars) return null;
    return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={2} />;
}

/** 0 at night, 1 in full daylight */
export const daylight = (t: number) => { const a = altAz('sun', t).alt, k = Math.min(1, Math.max(0, (a + 14) / 16)); return k * k * (3 - 2 * k); };

function Lines({ selected }: { selected: string | null }) {
    const items = useMemo(() => FIGURES.flatMap(f => f.lines.map(([a, b, dotted]) => {
        // stop short of the stars, so they stay clear
        const A = equatorial(f.stars[a].ra, f.stars[a].dec), B = equatorial(f.stars[b].ra, f.stars[b].dec);
        const gap = Math.min(0.28, (f.fov * 0.011) / (A.angleTo(B) / D) * 1.0 + 0.02);
        const at = (k: number) => A.clone().lerp(B, k).normalize().multiplyScalar(R * 0.99);
        const pts = Array.from({ length: 25 }, (_, i) => at(gap + (1 - 2 * gap) * i / 24));
        const mat = dotted ? new LineDashedMaterial({ color: '#f3c98a', dashSize: 0.7, gapSize: 1.1 }) : new LineBasicMaterial({ color: '#f3c98a' });
        mat.transparent = true; mat.depthTest = false;
        const line = new Line(new BufferGeometry().setFromPoints(pts), mat);
        line.computeLineDistances(); line.renderOrder = 3; line.frustumCulled = false;
        return { id: f.id, dotted, line, mat };
    })), []);
    useFrame((_, dt) => {
        items.forEach(({ id, dotted, mat }) => {
            const want = selected === id ? (dotted ? 0.75 : 0.95) : dotted ? 0 : selected ? 0.14 : 0.42;
            mat.opacity += (want - mat.opacity) * (1 - Math.exp(-dt * 4));
        });
    });
    return <>{items.map((x, i) => <primitive key={i} object={x.line} />)}</>;
}

function Planets({ time }: { time: MutableRefObject<number> }) {
    const mat = useMemo(starMaterial, []), gl = useThree(s => s.gl);
    const geo = useMemo(() => {
        const g = new BufferGeometry(), n = PLANETS.length, tint = new Float32Array(n * 3);
        PLANETS.forEach(([, c], i) => new Color(c).toArray(tint, i * 3));
        g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3));
        g.setAttribute('size', new BufferAttribute(new Float32Array(PLANETS.map(p => p[2] * 3)), 1));
        g.setAttribute('tint', new BufferAttribute(tint, 3));
        return g;
    }, []);
    useFrame(() => {
        const pos = geo.attributes.position as BufferAttribute, v = new Vector3();
        PLANETS.forEach(([id], i) => { const p = altAz(id, time.current); horizontal(p.az, p.alt, v).multiplyScalar(R); pos.setXYZ(i, v.x, v.y, v.z); });
        pos.needsUpdate = true;
        mat.uniforms.px.value = gl.getPixelRatio();
    });
    return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={4} />;
}

/** Sky colour (deep blue overhead, a little lighter at the horizon) and the dark line of the hills */
function Backdrop({ time }: { time: MutableRefObject<number> }) {
    const mat = useMemo(() => new ShaderMaterial({
        uniforms: { day: { value: 0 }, sun: { value: new Vector3() } },
        vertexShader: 'varying vec3 v; void main() { v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `
            uniform float day; uniform vec3 sun; varying vec3 v;
            void main() {
                vec3 d = normalize(v); float h = max(d.y, 0.0);
                vec3 night = mix(vec3(0.0085, 0.0135, 0.029), vec3(0.0008, 0.0012, 0.0032), pow(h, 0.5));
                vec3 blue = mix(vec3(0.50, 0.66, 0.84), vec3(0.12, 0.30, 0.62), pow(h, 0.5));
                float glow = pow(max(dot(normalize(vec3(d.x, d.y * 0.4, d.z)), normalize(vec3(sun.x, 0.0, sun.z))), 0.0), 5.0) * (1.0 - h) * (1.0 - h);
                vec3 c = mix(night, blue, day * day) + vec3(0.62, 0.27, 0.10) * glow * day * (1.0 - day) * 2.4;
                gl_FragColor = vec4(c, 1.0);
                #include <colorspace_fragment>
            }`,
        side: BackSide, depthWrite: false, depthTest: false,
    }), []);
    const hills = useMemo(() => {
        const n = 720, pos: number[] = [], idx: number[] = [];
        const h = (a: number) => 1.5 + 0.9 * Math.sin(a * 3 + 1) + 0.7 * Math.sin(a * 7 + 2.4) + 0.38 * Math.sin(a * 17 + 0.6) + 0.16 * Math.sin(a * 41) + 0.07 * Math.sin(a * 97 + 1);
        for (let i = 0; i <= n; i++) {
            const a = i / n * Math.PI * 2, top = Math.max(0.35, h(a)) * D;
            pos.push(Math.sin(a) * 80, Math.tan(top) * 80, -Math.cos(a) * 80, Math.sin(a) * 80, -160, -Math.cos(a) * 80);
            if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
        }
        const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); return g;
    }, []);
    useFrame(() => { mat.uniforms.day.value = daylight(time.current); const s = altAz('sun', time.current); horizontal(s.az, s.alt, mat.uniforms.sun.value); });
    return (
        <>
            <mesh material={mat} renderOrder={0} frustumCulled={false}><sphereGeometry args={[150, 48, 32]} /></mesh>
            <mesh geometry={hills} renderOrder={10} frustumCulled={false}><meshBasicMaterial color="#020305" side={DoubleSide} depthTest={false} transparent /></mesh>
        </>
    );
}

/** Drag to look, wheel or pinch to zoom, glide to a chosen figure */
function Look({ aim, goal, selected }: Pick<Props, 'aim' | 'goal' | 'selected'>) {
    const shift = useRef([0, 0]);
    const { camera, gl } = useThree();
    useEffect(() => {
        const el = gl.domElement, ptr = new Map<number, [number, number]>();
        let spread = 0;
        const clampFov = (f: number) => Math.min(85, Math.max(5, f));
        const down = (e: PointerEvent) => { ptr.set(e.pointerId, [e.clientX, e.clientY]); el.setPointerCapture(e.pointerId); spread = 0; };
        const move = (e: PointerEvent) => {
            const p = ptr.get(e.pointerId);
            if (!p) return;
            const a = aim.current;
            if (ptr.size === 1) {
                const k = a.fov / el.clientHeight, dx = e.clientX - p[0], dy = e.clientY - p[1];
                if (Math.abs(dx) + Math.abs(dy) > 1) goal.current = null;
                a.az = (a.az - dx * k / Math.max(0.25, Math.cos(a.alt * D)) + 360) % 360;
                a.alt = Math.min(88, Math.max(-4, a.alt + dy * k));
            }
            ptr.set(e.pointerId, [e.clientX, e.clientY]);
            if (ptr.size === 2) {
                const [q, r] = Array.from(ptr.values()), s = Math.hypot(q[0] - r[0], q[1] - r[1]);
                if (spread) { goal.current = null; a.fov = clampFov(a.fov * spread / s); }
                spread = s;
            }
        };
        const up = (e: PointerEvent) => { ptr.delete(e.pointerId); spread = 0; };
        const wheel = (e: WheelEvent) => { e.preventDefault(); goal.current = null; aim.current.fov = clampFov(aim.current.fov * Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.0022)); };
        el.style.touchAction = 'none'; el.style.cursor = 'grab';
        el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
        el.addEventListener('wheel', wheel, { passive: false });
        return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('wheel', wheel); };
    }, [gl, aim, goal]);
    useFrame(({ size }, dt) => {
        const a = aim.current, g = goal.current, k = 1 - Math.exp(-Math.min(dt, 0.1) * 2.4);
        if (g) {
            a.az = (a.az + ((g.az - a.az + 540) % 360 - 180) * k + 360) % 360;
            a.alt += (g.alt - a.alt) * k;
            a.fov *= Math.pow(g.fov / a.fov, k);
        }
        const cam = camera as PerspectiveCamera;
        // slide the picture so the figure sits in the part of the screen the words leave free
        const wide = size.width >= 768, sh = shift.current;
        sh[0] += ((selected && wide ? PANEL_W / 2 / size.width : 0) - sh[0]) * k;
        sh[1] += ((selected && !wide ? PANEL_H / 2 - 0.02 : 0) - sh[1]) * k;
        cam.fov = a.fov;
        cam.setViewOffset(size.width, size.height, sh[0] * size.width, sh[1] * size.height, size.width, size.height);
        cam.updateProjectionMatrix();
        cam.position.set(0, 0, 0); cam.up.set(0, 1, 0);
        cam.lookAt(horizontal(a.az, a.alt));
    }, -2);
    return null;
}

interface Tag { key: string; text: string; kind: 'figure' | 'star' | 'planet' | 'compass'; id?: string; dir: (t: number, m: ReturnType<typeof skyMatrix>) => Vector3 }

/** Names over the sky, placed every frame */
function Labels({ time, selected, lang, onPick, host }: Props & { host: MutableRefObject<HTMLDivElement | null> }) {
    const tags = useMemo<Tag[]>(() => {
        const out: Tag[] = [];
        FIGURES.forEach(f => {
            if (f.id !== selected) { const c = f.id === 'burkhan' ? equatorial(183, 58) : f.id === 'maral' ? equatorial(84.05, -1.2) : figureCentre(f.id); out.push({ key: f.id, text: f.name[lang], kind: 'figure', id: f.id, dir: (_, m) => c.clone().applyMatrix4(m) }); }
            else f.stars.forEach((s, i) => { if (s.label) { const v = equatorial(s.ra, s.dec); out.push({ key: `${f.id}${i}`, text: s.label[lang], kind: 'star', dir: (_, m) => v.clone().applyMatrix4(m) }); } });
        });
        PLANETS.forEach(([id]) => out.push({ key: id, text: NAMES[id][lang], kind: 'planet', dir: t => { const p = altAz(id, t); return horizontal(p.az, p.alt); } }));
        const C: [string, string, number][] = [['Хойд', 'North', 0], ['Зүүн', 'East', 90], ['Өмнө', 'South', 180], ['Баруун', 'West', 270]];
        C.forEach(([mn, en, az]) => out.push({ key: en, text: lang === 'mn' ? mn : en, kind: 'compass', dir: () => horizontal(az, 0.2) }));
        return out;
    }, [selected, lang]);
    const els = useRef<Record<string, HTMLElement>>({});
    useEffect(() => {
        const h = host.current;
        if (!h) return;
        h.replaceChildren(); els.current = {};
        tags.forEach(t => {
            const e = document.createElement(t.kind === 'figure' ? 'button' : 'span');
            e.textContent = t.text;
            e.className = `sky-tag sky-${t.kind}`;
            if (t.kind === 'figure') e.addEventListener('click', () => onPick(t.id!));
            h.appendChild(e); els.current[t.key] = e;
        });
        return () => h.replaceChildren();
    }, [tags, host, onPick]);
    useFrame(({ camera, size }) => {
        const m = skyMatrix(time.current), day = daylight(time.current);
        const boxes: [number, number, number][] = [];
        tags.forEach(t => {
            const e = els.current[t.key];
            if (!e) return;
            const v = t.dir(time.current, m), up = v.y;
            v.multiplyScalar(R).project(camera);
            let show = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 && (t.kind === 'compass' || up > 0.03) && !(day > 0.55 && t.kind !== 'compass' && t.key !== 'moon');
            const x = (v.x + 1) / 2 * size.width, y = (1 - v.y) / 2 * size.height, w = t.text.length * 8 + 22;
            // the three deer stand close together: one name is enough where they would overlap
            if (show && boxes.some(([bx, by, bw]) => Math.abs(bx - x) < (bw + w) / 2 && Math.abs(by - y) < 20)) show = false;
            if (show) boxes.push([x, y, w]);
            e.style.opacity = show ? '1' : '0';
            e.style.pointerEvents = show && t.kind === 'figure' ? 'auto' : 'none';
            e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        });
    });
    return null;
}

function Sphere({ time, selected }: { time: MutableRefObject<number>; selected: string | null }) {
    const ref = useRef<Group>(null);
    useFrame(() => { if (ref.current) { ref.current.matrixAutoUpdate = false; skyMatrix(time.current, ref.current.matrix); ref.current.matrixWorldNeedsUpdate = true; } }, -1);
    return <group ref={ref}><Stars time={time} /><Lines selected={selected} /></group>;
}

export default function SkyScene(props: Props) {
    const host = useRef<HTMLDivElement | null>(null);
    return (
        <div className="absolute inset-0 overflow-hidden bg-black">
            <Canvas dpr={[1, 2]} camera={{ fov: props.aim.current.fov, near: 0.1, far: 400 }} gl={{ antialias: true }}>
                <Look aim={props.aim} goal={props.goal} selected={props.selected} />
                <Backdrop time={props.time} />
                <Sphere time={props.time} selected={props.selected} />
                <Planets time={props.time} />
                <Labels {...props} host={host} />
            </Canvas>
            <div ref={host} className="absolute inset-0 pointer-events-none" />
        </div>
    );
}
