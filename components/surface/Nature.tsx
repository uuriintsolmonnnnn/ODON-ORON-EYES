"use client";

/** What only Earth has: grass, flowers, larch forest, open water and birds. The shore of Lake Khuvsgul, in summer. */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
    BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Group, InstancedMesh, MeshLambertMaterial, MeshStandardMaterial,
    Object3D, ShaderMaterial, SRGBColorSpace, Vector3,
} from 'three';
import { rng, SurfaceSite } from '@/lib/surface';
import { frost, NOISE } from './shaders';
import { AirU, fogK } from './Weather';

type H = (x: number, z: number) => number;
interface P { site: SurfaceSite; height: H; prop: [number, number, number] }
const small = () => typeof window !== 'undefined' && window.innerWidth < 768;
const D = Math.PI / 180;

/** Sway in the wind; `k` is how far the tips move, `foot` the height that stays still */
function windy(m: MeshLambertMaterial, k: number, time: { value: number }, extra = '') {
    m.onBeforeCompile = s => {
        s.uniforms.windT = time; s.uniforms.frost = frost;
        s.vertexShader = 'uniform float windT; varying float vTip;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
            vTip = position.y;
            { vec3 o = vec3(instanceMatrix[3]); float w = sin(windT*1.7 + o.x*0.35 + o.z*0.21) + 0.5*sin(windT*3.9 + o.x*1.3);
              transformed.x += w*${k.toFixed(3)}*position.y*position.y; transformed.z += w*${(k * 0.5).toFixed(3)}*position.y*position.y; }`);
        // leaves and blades are lit the same from both sides
        s.fragmentShader = 'varying float vTip; uniform float frost;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${extra}\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80,0.84,0.90), frost*0.8);`).replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
    };
    return m;
}

function bladeClump(seed: number) {
    const r = rng(seed), pos: number[] = [], nor: number[] = [], idx: number[] = [];
    for (let b = 0; b < 7; b++) {
        const a = r() * 6.28, d = r() * 0.42, x = Math.cos(a) * d, z = Math.sin(a) * d, t = r() * 6.28, h = 0.55 + r() * 0.45, w = 0.018 + r() * 0.014, lean = 0.1 + r() * 0.3;
        const cx = Math.cos(t), cz = Math.sin(t), i = pos.length / 3;
        const put = (k: number, s: number) => { const l = lean * k * k; pos.push(x + cx * w * s + cz * l, h * k, z + cz * w * s - cx * l); nor.push(cz * 0.3, 0.95, -cx * 0.3); };
        put(0, -1); put(0, 1); put(0.55, -0.75); put(0.55, 0.75); put(1, 0);
        idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2, i + 2, i + 3, i + 4);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setIndex(idx);
    return g;
}

function Grass({ site, height, prop, time }: P & { time: { value: number } }) {
    const ref = useRef<InstancedMesh>(null), N = small() ? 14000 : 38000, lake = site.terrain!.lake!;
    const geo = useMemo(() => bladeClump(5), []);
    const mat = useMemo(() => windy(new MeshLambertMaterial({ side: DoubleSide }), 0.16, time, 'diffuseColor.rgb *= mix(0.62, 1.3, clamp(vTip, 0.0, 1.0));'), [time]);
    useEffect(() => {
        const m = ref.current; if (!m) return;
        const r = rng(91), o = new Object3D(), c = new Color(), A = new Color('#74893f'), B = new Color('#b4b766');
        let n = 0;
        for (let i = 0; i < N * 1.6 && n < N; i++) {
            const a = r() * 6.283, d = 0.7 + Math.pow(r(), 1.05) * 72, x = Math.cos(a) * d, z = Math.sin(a) * d, y = height(x, z);
            if (y < lake.level + 0.75 || Math.hypot(x - prop[0], z - prop[2]) < 3.3) continue;
            o.position.set(x, y - 0.02, z); o.rotation.y = r() * 6.3; const q = (0.2 + r() * 0.24) * (0.8 + Math.sin(x * 0.21) * Math.sin(z * 0.17) * 0.35);
            o.scale.set(q * 1.7, q, q * 1.7); o.updateMatrix(); m.setMatrixAt(n, o.matrix);
            m.setColorAt(n, c.copy(A).lerp(B, Math.min(1, r() * 0.75 + 0.25 * Math.sin(x * 0.11 + z * 0.07)))); n++;
        }
        m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }, [N, height, lake, prop]);
    useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);
    return <instancedMesh ref={ref} args={[geo, mat, N]} receiveShadow frustumCulled={false} />;
}

/** Edelweiss, asters, poppies and globe flowers in loose drifts */
function Flowers({ site, height, prop, time }: P & { time: { value: number } }) {
    const ref = useRef<InstancedMesh>(null), N = small() ? 700 : 1700, lake = site.terrain!.lake!;
    const geo = useMemo(() => {
        const pos: number[] = [0, 1, 0], idx: number[] = [], nor: number[] = [0, 1, 0];
        for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, q = i % 2 ? 0.055 : 0.14; pos.push(Math.cos(a) * q, 1.03, Math.sin(a) * q); nor.push(0, 1, 0); idx.push(0, 1 + (i + 1) % 10, 1 + i); }
        const s = pos.length / 3; pos.push(-0.008, 0, 0, 0.008, 0, 0, 0, 1, 0); nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0); idx.push(s, s + 1, s + 2);
        const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setIndex(idx); return g;
    }, []);
    const mat = useMemo(() => windy(new MeshLambertMaterial({ side: DoubleSide }), 0.05, time, 'diffuseColor.rgb = mix(vec3(0.07,0.13,0.03), diffuseColor.rgb, step(0.97, vTip));'), [time]);
    useEffect(() => {
        const m = ref.current; if (!m) return;
        const r = rng(17), o = new Object3D(), c = new Color(), cols = ['#f6f4ea', '#b79be0', '#ffd34d', '#ff9a3c', '#8fb2f2'];
        let n = 0;
        for (let k = 0; k < 400 && n < N; k++) {
            const a = r() * 6.283, d = 2.5 + Math.pow(r(), 0.7) * 50, cx = Math.cos(a) * d, cz = Math.sin(a) * d, col = cols[Math.floor(r() * cols.length)];
            for (let i = 0; i < 9 && n < N; i++) {
                const x = cx + (r() - 0.5) * 3.4, z = cz + (r() - 0.5) * 3.4, y = height(x, z);
                if (y < lake.level + 0.9 || Math.hypot(x - prop[0], z - prop[2]) < 3.4) continue;
                const q = 0.2 + r() * 0.16; o.position.set(x, y, z); o.rotation.set((r() - 0.5) * 0.5, r() * 6, (r() - 0.5) * 0.5); o.scale.set(q * 1.3, q, q * 1.3); o.updateMatrix(); m.setMatrixAt(n, o.matrix); m.setColorAt(n, c.set(col)); n++;
            }
        }
        m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }, [N, height, lake, prop]);
    return <instancedMesh ref={ref} args={[geo, mat, N]} frustumCulled={false} />;
}

/** A spray of larch: a thin branch with tufts of soft needles */
function twig() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d')!, r = rng(3);
    g.lineCap = 'round';
    const branch = (x: number, y: number, a: number, len: number, w: number, deep: number) => {
        const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len;
        g.strokeStyle = '#4a3826'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke();
        for (let t = 0.12; t < 1; t += 0.055) {
            const px = x + (ex - x) * t, py = y + (ey - y) * t;
            for (let i = 0; i < 9; i++) { const b = r() * 6.28, l = 6 + r() * 9; g.strokeStyle = `hsl(${70 + r() * 24}, ${26 + r() * 14}%, ${26 + r() * 26}%)`; g.lineWidth = 1.7; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(b) * l, py + Math.sin(b) * l); g.stroke(); }
        }
        if (deep) for (let t = 0.2; t < 0.95; t += 0.13) for (const s of [-1, 1]) branch(x + (ex - x) * t, y + (ey - y) * t, a + s * (0.75 + r() * 0.3), len * (1 - t) * 0.5 + 12, w * 0.5, deep - 1);
    };
    branch(4, 128, 0, 236, 5, 1);
    const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t;
}
/** The whole tree seen from afar */
function silhouette() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 256;
    const g = c.getContext('2d')!, r = rng(8);
    g.fillStyle = '#3d2f22'; g.fillRect(61, 30, 6, 226);
    for (let y = 8; y < 236; y += 3) { const w = Math.pow((y - 4) / 236, 0.8) * 50; for (let i = 0; i < 9; i++) { const x = 64 + (r() - 0.5) * 2 * w; g.fillStyle = `hsl(${78 + r() * 24}, ${24 + r() * 14}%, ${24 + r() * 20}%)`; g.beginPath(); g.ellipse(x, y + Math.abs(x - 64) * 0.22, 5 + r() * 5, 3.4, 0.3 * Math.sign(x - 64), 0, 7); g.fill(); } }
    const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}

function foliage(seed: number) {
    const r = rng(seed), pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
    const LV = 24;
    for (let l = 0; l < LV; l++) {
        const f = l / (LV - 1), y = 0.15 + 0.86 * f, len = 0.225 * Math.pow(1 - f, 0.85) + 0.038, n = 6, turn = r() * 6.28;
        for (let i = 0; i < n; i++) {
            const a = turn + i / n * 6.283 + (r() - 0.5) * 0.5, q = len * (0.75 + r() * 0.45), w = q * 0.42, droop = -q * (0.28 + r() * 0.2), ca = Math.cos(a), sa = Math.sin(a), yy = y + (r() - 0.5) * 0.025;
            for (const roll of [0.25, -0.9]) {
                const k = pos.length / 3, cr = Math.cos(roll) * w, sr = Math.sin(roll) * w;
                for (const [u, v] of [[0, -1], [1, -1], [1, 1], [0, 1]]) { pos.push(ca * q * u - sa * cr * v, yy + droop * u * u + sr * v, sa * q * u + ca * cr * v); nor.push(ca * 0.65, 0.72, sa * 0.65); uv.push(u, (v + 1) / 2); }
                idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
            }
        }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx);
    return g;
}

function Larches({ site, height, prop, time }: P & { time: { value: number } }) {
    const leaves = useRef<InstancedMesh>(null), trunks = useRef<InstancedMesh>(null), far = useRef<InstancedMesh>(null);
    const N = small() ? 150 : 300, F = small() ? 9000 : 30000, lake = site.terrain!.lake!;
    const geo = useMemo(() => ({ leaf: foliage(12), trunk: new CylinderGeometry(0.0012, 0.0135, 1, 7).translate(0, 0.5, 0), far: (() => {
        const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [];
        for (const a of [0, Math.PI / 2]) { const k = pos.length / 3, c = Math.cos(a) * 0.25, s = Math.sin(a) * 0.25; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { pos.push(c * (u * 2 - 1), v, s * (u * 2 - 1)); uv.push(u, v); nor.push(0, 1, 0); } idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }
        const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setIndex(idx); return g;
    })() }), []);
    const mat = useMemo(() => ({
        leaf: windy(new MeshLambertMaterial({ map: twig(), alphaTest: 0.42, side: DoubleSide }), 0.012, time),
        trunk: new MeshStandardMaterial({ color: '#6b5440', roughness: 1 }), far: new MeshLambertMaterial({ map: silhouette(), alphaTest: 0.4, side: DoubleSide }),
    }), [time]);
    useEffect(() => {
        const L = leaves.current, T = trunks.current, Q = far.current; if (!L || !T || !Q) return;
        const r = rng(29), o = new Object3D(), c = new Color(); let n = 0;
        const open = (x: number, z: number, d: number) => Math.abs(((Math.atan2(x, -z) / D - lake.az + 540) % 360) - 180) < (d < 60 ? 26 : 18) || (d < 120 && Math.abs(((Math.atan2(x, -z) / D - 140 + 540) % 360) - 180) < 26);   // keep the view of the lake
        for (let i = 0; i < 9000 && n < N; i++) {
            const a = r() * 6.283, d = 13 + Math.pow(r(), 0.8) * 250, x = Math.cos(a) * d, z = Math.sin(a) * d, y = height(x, z);
            if (y < lake.level + 1.3 || open(x, z, d) || Math.hypot(x - prop[0], z - prop[2]) < 8 || Math.sin(x * 0.045 + 1) + Math.sin(z * 0.06) + r() * 1.3 < 0.25) continue;
            const h = 8 + r() * 10; o.position.set(x, y - 0.1, z); o.rotation.set((r() - 0.5) * 0.05, r() * 6.3, (r() - 0.5) * 0.05); o.scale.set(h * (0.8 + r() * 0.35), h, h * (0.8 + r() * 0.35)); o.updateMatrix();
            L.setMatrixAt(n, o.matrix); T.setMatrixAt(n, o.matrix); L.setColorAt(n, c.setHSL(0.25 + r() * 0.05, 0.25, 0.78 + r() * 0.2)); n++;
        }
        L.count = T.count = n;
        let m = 0;
        for (let i = 0; i < 200000 && m < F; i++) {
            const a = r() * 6.283, d = 240 + Math.pow(r(), 0.7) * 3500, x = Math.cos(a) * d, z = Math.sin(a) * d, y = height(x, z);
            if (y < lake.level + 2 || y > 360 + r() * 120) continue;
            if (Math.sin(x * 0.0061 + 2) + Math.sin(z * 0.0083 + x * 0.002) + r() * 0.5 < -0.35) continue;
            const h = 14 + r() * 12; o.position.set(x, y - 0.5, z); o.rotation.set(0, r() * 3, 0); o.scale.set(h * 1.15, h, h * 1.15); o.updateMatrix(); Q.setMatrixAt(m, o.matrix); Q.setColorAt(m, c.setHSL(0.26, 0.15, 0.7 + r() * 0.3)); m++;
        }
        Q.count = m;
        for (const q of [L, T, Q]) { q.instanceMatrix.needsUpdate = true; if (q.instanceColor) q.instanceColor.needsUpdate = true; }
    }, [N, F, height, lake, prop]);
    useEffect(() => () => { Object.values(geo).forEach(g => g.dispose()); Object.values(mat).forEach(m => { (m as MeshLambertMaterial).map?.dispose(); m.dispose(); }); }, [geo, mat]);
    return <>
        <instancedMesh ref={leaves} args={[geo.leaf, mat.leaf, N]} castShadow receiveShadow frustumCulled={false} />
        <instancedMesh ref={trunks} args={[geo.trunk, mat.trunk, N]} castShadow receiveShadow frustumCulled={false} />
        <instancedMesh ref={far} args={[geo.far, mat.far, F]} frustumCulled={false} />
    </>;
}

/** Khuvsgul: clear turquoise by the shore, deep blue beyond, carrying the sky and the Sun's glitter */
function Water({ site, height, sun, night, time, lamp, air }: { air: AirU; site: SurfaceSite; height: H; sun: Vector3; night: { value: number }; time: { value: number }; lamp: Vector3 }) {
    const lake = site.terrain!.lake!;
    const geo = useMemo(() => {
        const R = 130, S = 220, pos: number[] = [], dep: number[] = [], idx: number[] = [];
        for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) { const q = 18 * Math.pow(5200 / 18, i / (R - 1)), a = j / S * 6.283185, x = Math.cos(a) * q, z = Math.sin(a) * q; pos.push(x, lake.level, z); dep.push(lake.level - height(x, z)); if (i < R - 1) { const n = (j + 1) % S, p = i * S + j, b = i * S + n; idx.push(p, b, p + S, b, b + S, p + S); } }
        const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('depth', new BufferAttribute(new Float32Array(dep), 1)); g.setIndex(idx); return g;
    }, [height, lake]);
    const mat = useMemo(() => new ShaderMaterial({
        transparent: true, depthWrite: false, side: DoubleSide,
        uniforms: { time, night, sunDir: { value: sun }, lamp: { value: lamp }, zenith: { value: new Color(site.sky.zenith) }, horizon: { value: new Color(site.sky.horizon) }, over: air.over, overCol: air.overCol, fogK },
        vertexShader: 'attribute float depth; varying float vD; varying vec3 vP; void main(){ vD = depth; vP = position; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.0); }',
        fragmentShader: `varying float vD; varying vec3 vP; uniform float time, night, over, fogK; uniform vec3 sunDir, lamp, zenith, horizon, overCol; ${NOISE}
            float wv(vec2 p){ return vn(p*0.55 + vec2(time*0.35, time*0.18))*0.55 + vn(p*1.5 - vec2(time*0.5, -time*0.3))*0.28 + vn(p*4.1 + time*0.9)*0.13; }
            void main(){
                if (vD < 0.0) discard;
                float d = length(cameraPosition - vP), e = 0.05 + d*0.003; vec2 q = vP.xz; float h = wv(q);
                vec2 g = vec2(wv(q+vec2(e,0.0))-h, wv(q+vec2(0.0,e))-h)/e * 0.20 * exp(-d/900.0);
                vec3 N = normalize(vec3(-g.x, 1.0, -g.y)), V = normalize(cameraPosition - vP), R = reflect(-V, N); R.y = abs(R.y);
                float F = 0.02 + 0.98*pow(1.0 - max(dot(N, V), 0.0), 5.0);
                vec3 day = mix(mix(horizon, zenith, pow(R.y, 0.5)), overCol*0.9, over);
                vec3 dark = mix(vec3(0.012,0.02,0.038), vec3(0.003,0.005,0.012), pow(R.y, 0.5));
                vec3 sky = mix(day, dark, night);
                float deep = smoothstep(0.0, 9.0, vD + 1.5*(vn(q*0.03)-0.5));
                vec3 body = mix(vec3(0.10,0.42,0.40), vec3(0.008,0.085,0.19), deep) * mix(vec3(1.0), vec3(0.42,0.34,0.30), over) * mix(1.0, 0.03, night);
                vec3 c = mix(body, sky, clamp(F*0.85, 0.0, 1.0));
                float gl = pow(max(dot(R, sunDir), 0.0), 420.0)*9.0*step(0.0, sunDir.y) + pow(max(dot(R, sunDir), 0.0), 40.0)*0.18*max(sunDir.y*3.0, 0.0);
                c += vec3(1.0,0.93,0.78)*gl*(1.0 - over) + vec3(0.6,0.7,0.9)*pow(max(dot(R, lamp), 0.0), 260.0)*0.9*night;
                float foam = smoothstep(0.22, 0.0, vD - 0.09*sin(time*0.9 + q.x*0.25)) * vn(q*3.0 + time*0.2);
                c += foam*0.5*mix(1.0, 0.06, night);
                c = mix(c, mix(mix(horizon, overCol*0.95, over), dark, night), 1.0 - exp(-pow(d/9000.0*mix(1.0, fogK, over), 1.3)));
                gl_FragColor = vec4(c, mix(smoothstep(0.0, 1.6, vD)*0.55 + 0.38, 1.0, max(F, smoothstep(0.5, 5.0, vD))));
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }`,
    }), [site, sun, lamp, night, time, air]);
    useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);
    return <mesh geometry={geo} material={mat} frustumCulled={false} renderOrder={1} />;
}

/** Cranes gliding over the water */
function Birds({ site, night }: { site: SurfaceSite; night: { value: number } }) {
    const ref = useRef<Group>(null), az = site.terrain!.lake!.az * D;
    const wing = useMemo(() => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, -0.25, 0, 0, 0.3, 1.5, 0, 0.18, 0, 0, -0.25, 1.5, 0, 0.18, 1.1, 0, -0.18]), 3)); return g; }, []);
    const flock = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ r: Math.ceil(i / 2) * 3.4, s: i % 2 ? 1 : -1, p: i * 1.7 })), []);
    useFrame(({ clock }) => {
        const g = ref.current; if (!g) return; g.visible = night.value < 0.6;
        const t = clock.elapsedTime, a = t * 0.035, R = 130;
        g.position.set(Math.sin(az) * 190 + Math.cos(a) * R, 34 + Math.sin(t * 0.2) * 3, -Math.cos(az) * 190 + Math.sin(a) * R); g.rotation.y = -a;
        g.children.forEach((b, i) => { const f = Math.sin(t * 4.2 + flock[i].p) * 0.5 * Math.max(0.25, Math.sin(t * 0.5 + i)); b.children[0].rotation.z = f; b.children[1].rotation.z = -f; });
    });
    const m = <meshBasicMaterial color="#39424a" side={DoubleSide} />;
    return <group ref={ref}>{flock.map((f, i) => <group key={i} position={[f.s * f.r, 0, -f.r * 1.1]}><mesh geometry={wing}>{m}</mesh><mesh geometry={wing} scale={[-1, 1, 1]}>{m}</mesh><mesh rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[0.12, 1.5, 5]} />{m}</mesh></group>)}</group>;
}

export function Nature(p: P & { sun: Vector3; lamp: Vector3; night: { value: number }; air: AirU }) {
    const time = useMemo(() => ({ value: 0 }), []);
    useFrame((_, dt) => { time.value += Math.min(dt, 0.1); });
    return <><Water {...p} time={time} /><Grass {...p} time={time} /><Flowers {...p} time={time} /><Larches {...p} time={time} /><Birds site={p.site} night={p.night} /></>;
}
