"use client";

/** The real night sky, the same stars from every world, with their Mongolian names and figures */
import { MutableRefObject, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
    AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, CubeTexture, Group, Line, LineBasicMaterial, LineDashedMaterial, Matrix3, Matrix4, PerspectiveCamera, ShaderMaterial, Vector3,
} from 'three';
import { skyRotation } from '@/components/engine/StarField';
import { starTint, useStars } from '@/lib/stars';
import { FIGURES } from '@/lib/mongolSky';
import { equatorial } from '@/lib/horizon';
import { loadSky } from '@/lib/tex';
import { NAMES } from '@/lib/events';
import { dateToDays } from '@/lib/kepler';
import { clarity, figureAt, localSky, localToScene, wanderers } from '@/lib/localSky';
import type { Lang } from '@/lib/store';

const R = 20000, D = Math.PI / 180;
const COLORS: Record<string, string> = { mercury: '#e9ddcc', venus: '#fff6df', earth: '#9cc8ff', mars: '#ff9d6e', jupiter: '#ffe6c4', saturn: '#f3dfae', uranus: '#bff0f0', neptune: '#9db8ff' };
export interface NightState { hour: number; evening: number; selected: string | null; onPick: (id: string) => void; host: MutableRefObject<HTMLDivElement | null>; lang: Lang }

const pointMat = (fade: { value: number }) => new ShaderMaterial({
    uniforms: { px: { value: 1 }, zoom: { value: 1 }, fade },
    vertexShader: 'uniform float px, zoom; attribute float size; attribute vec3 tint; varying vec3 vT; varying float vS; void main(){ vT = tint; vS = size; gl_PointSize = size*px*zoom; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform float fade; varying vec3 vT; varying float vS; void main(){ float d = length(gl_PointCoord-0.5)*2.0; float core = smoothstep(0.5,0.05,d), halo = pow(max(0.0,1.0-d),2.6)*0.6;
        gl_FragColor = vec4(mix(vT, vec3(1.0), core*0.22)*(core+halo)*fade, 1.0); }`,
    transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false,
});

export function NightSky({ id, night, s }: { id: string; night: { value: number }; s: NightState }) {
    const stars = useStars(), gl = useThree(x => x.gl), group = useRef<Group>(null), sky = useRef<Group>(null);
    const clear = clarity(id), fade = useMemo(() => ({ value: 0 }), []), milky = useMemo(() => ({ value: 0 }), []);
    const m = useMemo(() => localSky(id, s.hour, s.evening), [id, s.hour, s.evening]);
    const mat = useMemo(() => pointMat(fade), [fade]);
    const t = id === 'earth' ? dateToDays(s.evening + s.hour * 3_600_000) : dateToDays(s.evening);
    const others = useMemo(() => wanderers(id, t), [id, t]);

    const geo = useMemo(() => {
        const g = new BufferGeometry(); if (!stars) return g;
        const n = stars.length + others.length, pos = new Float32Array(n * 3), size = new Float32Array(n), tint = new Float32Array(n * 3), v = new Vector3(), c = new Color();
        const put = (i: number, mag: number, rgb: number[]) => { v.multiplyScalar(R).toArray(pos, i * 3); const q = Math.pow(10, -0.2 * (mag - 1)); size[i] = Math.min(34, 3.2 + 13 * q); rgb.forEach((x, k) => { tint[i * 3 + k] = x * Math.min(1.1, 0.32 + 1.15 * q); }); };
        stars.forEach((x, i) => { equatorial(x.ra, x.dec, v); put(i, x.mag, starTint(x.bv).map(k => Math.pow(k, 2.2))); });
        others.forEach((x, i) => { v.copy(x.dir); put(stars.length + i, x.mag, c.set(COLORS[x.id]).toArray()); });
        g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('size', new BufferAttribute(size, 1)); g.setAttribute('tint', new BufferAttribute(tint, 3));
        return g;
    }, [stars, others]);

    // The photographed Milky Way, turned to its true place
    const band = useMemo(() => {
        return new ShaderMaterial({
            uniforms: { sky: { value: null as CubeTexture | null }, rot: { value: new Matrix3() }, fade: milky }, side: BackSide, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false,
            vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
            fragmentShader: `uniform samplerCube sky; uniform mat3 rot; uniform float fade; varying vec3 d; void main(){ vec3 n = normalize(d), c = rot*n; vec3 k = textureCube(sky, vec3(-c.x, c.y, c.z)).rgb; float l = dot(k, vec3(0.3,0.59,0.11));
                k = l*mix(vec3(0.88,0.95,1.1), vec3(1.1,1.0,0.88), smoothstep(0.05, 0.45, l))*pow(l, 0.66)*3.4; gl_FragColor = vec4(k*fade*smoothstep(-0.02, 0.16, n.y), 1.0);
                #include <colorspace_fragment>
            }`,
        });
    }, [milky]);
    const [haze, setHaze] = useState(false);
    useEffect(() => { let on = true; loadSky().then(t => { if (on) { band.uniforms.sky.value = t; setHaze(true); } }).catch(() => { /* the stars are enough */ }); return () => { on = false; }; }, [band]);
    useEffect(() => { band.uniforms.rot.value.copy(skyRotation()).multiply(localToScene(m)); }, [band, m]);

    const lines = useMemo(() => FIGURES.flatMap(f => f.lines.map(([a, b, dotted]) => {
        const A = equatorial(f.stars[a].ra, f.stars[a].dec), B = equatorial(f.stars[b].ra, f.stars[b].dec), gap = Math.min(0.28, (f.fov * 0.011) / (A.angleTo(B) / D) + 0.02);
        const pts = Array.from({ length: 25 }, (_, i) => A.clone().lerp(B, gap + (1 - 2 * gap) * i / 24).normalize().multiplyScalar(R * 0.99));
        const q = dotted ? new LineDashedMaterial({ color: '#f3c98a', dashSize: R * 0.007, gapSize: R * 0.011 }) : new LineBasicMaterial({ color: '#f3c98a' });
        q.transparent = true; q.opacity = 0; q.depthWrite = false; q.fog = false; q.toneMapped = false;
        const line = new Line(new BufferGeometry().setFromPoints(pts), q); line.computeLineDistances(); line.frustumCulled = false; line.renderOrder = -2;
        return { id: f.id, dotted, line, q };
    })), []);
    useEffect(() => () => { mat.dispose(); band.dispose(); lines.forEach(l => { l.line.geometry.dispose(); l.q.dispose(); }); }, [mat, band, lines]);

    /* names, placed every frame */
    const { selected, lang, onPick, host } = s;
    const tags = useMemo(() => {
        const out: { text: string; cls: string; id?: string; dir: Vector3; fixed?: boolean }[] = [];
        if (id === 'earth') FIGURES.forEach(f => {
            if (f.id !== selected) { const c = f.id === 'burkhan' ? equatorial(183, 58) : f.id === 'maral' ? equatorial(84.05, -1.2) : new Vector3(); if (!c.length()) { (f.centre ?? f.stars.map((_, i) => i)).forEach(i => c.add(equatorial(f.stars[i].ra, f.stars[i].dec))); c.normalize(); } out.push({ text: f.name[lang], cls: 'sky-figure', id: f.id, dir: c }); }
            else f.stars.forEach(x => { if (x.label) out.push({ text: x.label[lang], cls: 'sky-star', dir: equatorial(x.ra, x.dec) }); });
        });
        others.filter(x => x.mag < 4.5).forEach(x => out.push({ text: NAMES[x.id][lang], cls: 'sky-planet', dir: x.dir }));
        return out;
    }, [selected, lang, others, id]);
    const els = useRef<HTMLElement[]>([]), pick = useRef(onPick); pick.current = onPick;
    useEffect(() => {
        const h = host.current; if (!h || !clear) return;
        els.current = tags.map(t => { const e = document.createElement(t.id ? 'button' : 'span'); e.textContent = t.text; e.className = `sky-tag ${t.cls}`; e.style.opacity = '0'; e.style.pointerEvents = 'none'; if (t.id) e.addEventListener('click', () => pick.current(t.id!)); return e; });
        h.replaceChildren(...els.current);
        return () => h.replaceChildren();
    }, [tags, host, clear]);

    const v = useMemo(() => new Vector3(), []), M = useMemo(() => new Matrix4(), []);
    useFrame(({ camera, size }, dt) => {
        const g = group.current; if (!g) return;
        const n = Math.max(0, (night.value - 0.45) / 0.55) * clear; fade.value = n; milky.value = n * n * (id === 'earth' || clear === 1 ? 1 : 0.75);
        g.visible = n > 0.004; g.position.copy(camera.position);
        if (sky.current) { sky.current.matrixAutoUpdate = false; sky.current.matrix.copy(m); sky.current.matrixWorldNeedsUpdate = true; }
        const cam = camera as PerspectiveCamera;
        mat.uniforms.px.value = gl.getPixelRatio(); mat.uniforms.zoom.value = Math.min(1.8, Math.pow(62 / cam.fov, 0.35));
        lines.forEach(({ id: f, dotted, q }) => { const want = id !== 'earth' ? 0 : (selected === f ? (dotted ? 0.75 : 0.95) : dotted ? 0 : selected ? 0.12 : 0.42) * n; q.opacity += (want - q.opacity) * (1 - Math.exp(-dt * 4)); });
        const boxes: [number, number, number][] = [];
        M.copy(m);
        tags.forEach((t, i) => {
            const e = els.current[i]; if (!e) return;
            v.copy(t.dir).applyMatrix4(M); const up = v.y; v.multiplyScalar(R).add(camera.position).project(camera);
            const x = (v.x + 1) / 2 * size.width, y = (1 - v.y) / 2 * size.height, w = t.text.length * 8 + 22;
            let show = n > 0.5 && v.z < 1 && Math.abs(v.x) < 1.02 && Math.abs(v.y) < 1.02 && up > 0.05 && y > 96 && y < size.height - 190;
            if (show && boxes.some(([bx, by, bw]) => Math.abs(bx - x) < (bw + w) / 2 && Math.abs(by - y) < 20)) show = false;
            if (show) boxes.push([x, y, w]);
            e.style.opacity = show ? '1' : '0'; e.style.pointerEvents = show && t.id ? 'auto' : 'none'; e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        });
    });
    if (!clear) return null;
    return (
        <group ref={group} visible={false}>
            <mesh visible={haze} material={band} frustumCulled={false} renderOrder={-4}><sphereGeometry args={[R * 1.05, 48, 32]} /></mesh>
            <group ref={sky}><points geometry={geo} material={mat} frustumCulled={false} renderOrder={-3} />{lines.map((l, i) => <primitive key={i} object={l.line} />)}</group>
        </group>
    );
}
export { figureAt };
