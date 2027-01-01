"use client";

/** The sights that belong to one world only: whirlwinds on Mars, the falling feather on the Moon, hail in Jupiter, diamonds in the ice giants */
import { MutableRefObject, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Group, IcosahedronGeometry, InstancedMesh, Mesh, MeshStandardMaterial, Object3D, OctahedronGeometry, PointLight, ShaderMaterial, Vector3 } from 'three';
import { azEl, rng } from '@/lib/surface';
import { NOISE } from './shaders';

type H = (x: number, z: number) => number;

/** Tall, slowly wandering columns of dust with small blue sparks inside */
export function DustDevils({ height, night }: { height: H; night: { value: number } }) {
    const list = useMemo(() => [{ az: 20, d: 190, h: 120, w: 13, s: 0 }, { az: 50, d: 1100, h: 430, w: 26, s: 4 }, { az: -4, d: 1900, h: 900, w: 70, s: 9 }], []);
    const refs = useRef<(Mesh | null)[]>([]), spark = useRef<PointLight>(null), next = useRef(2);
    const geo = useMemo(() => {
        const S = 40, V = 48, pos: number[] = [], uv: number[] = [], idx: number[] = [];
        for (let i = 0; i <= V; i++) for (let j = 0; j <= S; j++) { const y = i / V, a = j / S * 6.283185; pos.push(Math.cos(a), y, Math.sin(a)); uv.push(j / S, y); if (i < V && j < S) { const p = i * (S + 1) + j; idx.push(p, p + S + 1, p + 1, p + 1, p + S + 1, p + S + 2); } }
        const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx); return g;
    }, []);
    const mats = useMemo(() => list.map(l => new ShaderMaterial({
        transparent: true, depthWrite: false, side: DoubleSide, uniforms: { time: { value: l.s }, night, spark: { value: 0 }, seed: { value: l.s }, far: { value: l.d } },
        vertexShader: `uniform float time, seed; varying vec2 u; varying float edge; void main(){ u = uv; float y = uv.y, w = 0.30 + 0.9*pow(y, 1.5) + 0.35*exp(-y*22.0); vec3 p = position; p.xz *= w;
            p.x += (sin(y*3.2 + time*0.5 + seed)*0.55 + y*y*1.6)*y; p.z += cos(y*2.6 + time*0.4)*0.5*y; vec4 v = modelViewMatrix*vec4(p,1.0); vec3 n = normalize(normalMatrix*vec3(position.x, 0.0, position.z)); edge = abs(dot(n, normalize(-v.xyz))); gl_Position = projectionMatrix*v; }`,
        fragmentShader: `uniform float time, night, spark, seed, far; varying vec2 u; varying float edge; ${NOISE} void main(){ float y = u.y; vec2 q = vec2(u.x*9.0 + time*1.1 - y*5.0, y*9.0 - time*0.55); float n = vn(vec2(mod(q.x, 9.0), q.y))*0.6 + vn(q*2.3)*0.4;
            float a = smoothstep(0.0, 0.75, edge)*(0.25 + 0.9*n)*(1.0 - smoothstep(0.45, 1.0, y))*0.62 + exp(-y*26.0)*0.4*edge; a *= exp(-far/5200.0);
            vec3 c = mix(vec3(0.80,0.50,0.31), vec3(0.93,0.70,0.50), n); c *= mix(1.0, 0.05, night);
            float s = spark*smoothstep(0.985, 1.0, sin(y*60.0 + u.x*40.0 + seed*7.0 + floor(time*14.0)*2.1))*smoothstep(0.5, 0.05, y); c += vec3(0.6,0.75,1.0)*s*5.0;
            gl_FragColor = vec4(c, clamp(a + s, 0.0, 0.9));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
        }`,
    })), [list, night]);
    useFrame((_, raw) => {
        const dt = Math.min(raw, 0.1);
        next.current -= dt; const on = next.current < 0.35 ? 1 : 0; if (next.current < 0) next.current = 2.2 + Math.random() * 3.5;
        list.forEach((l, i) => {
            const m = refs.current[i], u = mats[i].uniforms; u.time.value += dt; u.spark.value = on; if (!m) return;
            const a = l.az + Math.sin(u.time.value * 0.03 + i) * 7, [x, , z] = azEl(a, 0), d = l.d * (1 + 0.1 * Math.sin(u.time.value * 0.05 + i * 2));
            m.position.set(x * d, height(x * d, z * d) - 1, z * d); m.scale.set(l.w, l.h, l.w);
            if (i === 0 && spark.current) { spark.current.position.set(x * d, 14, z * d); spark.current.intensity = on * (0.5 + Math.random()) * 9000 * (0.15 + night.value); }
        });
    });
    useEffect(() => () => { geo.dispose(); mats.forEach(m => m.dispose()); }, [geo, mats]);
    return <>{list.map((_, i) => <mesh key={i} ref={e => { refs.current[i] = e; }} geometry={geo} material={mats[i]} frustumCulled={false} renderOrder={3} />)}<pointLight ref={spark} color="#9fbcff" intensity={0} distance={400} decay={2} /></>;
}

/** Galileo was right: dropped together, they land together. The button restarts the fall. */
export function HammerFeather({ at, height, gravity, drop }: { at: [number, number]; height: H; gravity: number; drop: MutableRefObject<number> }) {
    const ham = useRef<Group>(null), fea = useRef<Group>(null), s = useRef({ t: 99, seen: 0 }).current, y0 = height(at[0], at[1]), TOP = 1.55;
    const plume = useMemo(() => {
        const pos: number[] = [], idx: number[] = []; const N = 14;
        for (let i = 0; i <= N; i++) { const k = i / N, w = 0.035 * Math.sin(Math.PI * Math.min(1, k * 1.08)) ** 0.7 + 0.002, y = (k - 0.5) * 0.3, b = 0.03 * k * k; pos.push(-w, y, b, 0, y, b - 0.006, w, y, b); if (i < N) { const p = i * 3; idx.push(p, p + 1, p + 3, p + 1, p + 4, p + 3, p + 1, p + 2, p + 4, p + 2, p + 5, p + 4); } }
        const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
    }, []);
    useFrame((_, dt) => {
        if (drop.current !== s.seen) { s.seen = drop.current; s.t = -1.1; }
        s.t += Math.min(dt, 0.05);
        const fall = Math.max(0, s.t), y = s.seen ? Math.max(0.03, TOP - 0.5 * gravity * fall * fall) : TOP;      // the same number for both
        if (ham.current) { ham.current.position.set(at[0] - 0.28, y0 + y, at[1]); ham.current.rotation.z = Math.PI / 2; }
        if (fea.current) { fea.current.position.set(at[0] + 0.28, y0 + y, at[1]); fea.current.rotation.set(0.2, 0.6, 1.2); }
    });
    return <>
        <group ref={ham}><mesh castShadow><cylinderGeometry args={[0.016, 0.019, 0.36, 10]} /><meshStandardMaterial color="#c9ccd2" metalness={0.5} roughness={0.35} /></mesh><mesh position={[0, 0.18, 0]} rotation={[0, 0, Math.PI / 2]} castShadow><boxGeometry args={[0.05, 0.18, 0.05]} /><meshStandardMaterial color="#8d939c" metalness={0.8} roughness={0.3} /></mesh></group>
        <group ref={fea}><mesh geometry={plume} castShadow><meshStandardMaterial color="#efe9dc" side={DoubleSide} roughness={0.9} /></mesh><mesh><cylinderGeometry args={[0.002, 0.003, 0.34, 5]} /><meshStandardMaterial color="#b9ab92" /></mesh></group>
    </>;
}

/** Balls of ammonia slush, tumbling past as you fall */
export function Hail({ hold }: { hold: boolean }) {
    const ref = useRef<InstancedMesh>(null), N = 340, B = 11;
    const geo = useMemo(() => { const g = new IcosahedronGeometry(1, 2), p = g.attributes.position as BufferAttribute, v = new Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(0.9 + 0.14 * Math.sin(v.x * 7) * Math.sin(v.y * 6 + 1) * Math.sin(v.z * 8)); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; }, []);
    const mat = useMemo(() => new MeshStandardMaterial({ color: '#eef2f2', roughness: 0.35, transparent: true, opacity: 0.94 }), []);
    const st = useMemo(() => { const r = rng(61); return Array.from({ length: N }, () => ({ x: (r() - 0.5) * 2 * B, y: (r() - 0.5) * 2 * B, z: (r() - 0.5) * 2 * B, q: 0.025 + Math.pow(r(), 3) * 0.1, s: 3 + r() * 5, a: r() * 6 })); }, []);
    const o = useMemo(() => new Object3D(), []);
    useFrame((_, raw) => {
        const m = ref.current; if (!m) return; const dt = Math.min(raw, 0.1);
        st.forEach((p, i) => { p.y -= p.s * dt * (hold ? 1.6 : 0.9); p.a += dt * 2; if (p.y < -B) p.y += 2 * B; if (Math.hypot(p.x, p.z) < 1.1) p.x += 1.6; o.position.set(p.x, p.y, p.z); o.rotation.set(p.a, p.a * 0.7, 0); o.scale.setScalar(p.q); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
        m.instanceMatrix.needsUpdate = true;
    });
    return <><instancedMesh ref={ref} args={[geo, mat, N]} frustumCulled={false} /><hemisphereLight args={['#fff4e0', '#d9b690', 2.6]} /></>;
}

/** Brilliant-cut glitter: each stone breaks the light into colours as it turns */
export function Diamonds({ k }: { k: { value: number } }) {
    const ref = useRef<InstancedMesh>(null), N = 260, B = 9;
    const geo = useMemo(() => { const g = new OctahedronGeometry(1, 0).toNonIndexed(); const p = g.attributes.position as BufferAttribute; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * (p.getY(i) > 0 ? 0.62 : 1.15)); g.computeVertexNormals(); return g; }, []);
    const mat = useMemo(() => new ShaderMaterial({
        transparent: true, depthWrite: false, side: DoubleSide, uniforms: { show: { value: 0 }, time: { value: 0 } },
        vertexShader: 'varying vec3 n, v; varying float id; void main(){ id = float(gl_InstanceID); vec4 w = modelViewMatrix*instanceMatrix*vec4(position,1.0); n = normalize(normalMatrix*mat3(instanceMatrix)*normal); v = normalize(-w.xyz); gl_Position = projectionMatrix*w; }',
        fragmentShader: `uniform float show, time; varying vec3 n, v; varying float id; void main(){ vec3 N = normalize(n), R = reflect(-v, N); float f = pow(1.0 - abs(dot(N, v)), 2.2), g = pow(max(0.0, sin(R.x*9.0 + R.y*13.0 + id)), 12.0);
            vec3 fire = 0.55 + 0.45*cos(6.283*(vec3(0.0,0.33,0.67) + R.x*0.8 + R.y*1.3 + id*0.13)); float dark = smoothstep(-0.5, 0.9, sin(R.y*7.0 + R.x*5.0 + id)); vec3 c = mix(vec3(0.03,0.07,0.16), vec3(0.42,0.62,0.85), dark*0.7) + vec3(0.7,0.88,1.0)*f*0.55 + fire*g*1.1 + vec3(1.0)*pow(max(0.0, R.y), 40.0)*2.5; gl_FragColor = vec4(c, show*(0.72 + 0.28*f + 0.3*g));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
        }`,
    }), []);
    const st = useMemo(() => { const r = rng(7); return Array.from({ length: N }, () => ({ x: (r() - 0.5) * 2 * B, y: (r() - 0.5) * 2 * B, z: -0.9 - r() * B, q: 0.02 + Math.pow(r(), 3) * 0.17, s: 1.6 + r() * 2.2, a: r() * 6, b: r() * 2 - 1 })); }, []);
    const o = useMemo(() => new Object3D(), []);
    useFrame((_, raw) => {
        const m = ref.current; if (!m) return; const dt = Math.min(raw, 0.1), x = k.value, show = Math.min(1, Math.max(0, (x - 0.43) / 0.05)) * (1 - Math.min(1, Math.max(0, (x - 0.86) / 0.08)));
        m.visible = show > 0.01; mat.uniforms.show.value = show; mat.uniforms.time.value += dt; if (!m.visible) return;
        st.forEach((p, i) => { p.y -= p.s * dt; p.a += dt * (1 + p.b); if (p.y < -B) p.y += 2 * B; o.position.set(p.x, p.y, p.z); o.rotation.set(p.a, p.a * 1.3, p.b * 3); o.scale.setScalar(p.q); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
        m.instanceMatrix.needsUpdate = true;
    });
    useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);
    return <instancedMesh ref={ref} args={[geo, mat, N]} frustumCulled={false} renderOrder={5} />;
}
