"use client";

/** Rain, snow, dust, lightning and heat after landing */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, FogExp2, Group, HalfFloatType, LineSegments, MathUtils, Mesh, MeshStandardMaterial, OrthographicCamera, PerspectiveCamera, PlaneGeometry, Points, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderTarget } from 'three';
import { azEl, rng, SurfaceSite } from '@/lib/surface';
import type { Fx } from '@/lib/weather';
import { frost, NOISE } from './shaders';

type U = { value: number };
/** how much thicker the air is than on a clear day */
export const fogK: U = { value: 1 };
/** shared with the sky, the clouds and the light */
export interface AirU { night: U; over: U; overCol: { value: Color }; acid: U; shade: U; drift: U; bolt: U; flash: { value: Vector3 } }

/* ---------- things that fall or fly past ---------- */

const MOVE = /* glsl */`
uniform vec3 eye, vel, box; uniform float time, sway; attribute vec4 seed;
vec3 place(float back){
    vec3 p = position*box + vel*(time*(0.8 + 0.4*seed.x) - back);
    p.x += sin(time*(0.7 + seed.y) + seed.z*40.0)*sway; p.z += cos(time*(0.6 + seed.w) + seed.y*40.0)*sway;
    return mod(p - eye + box*0.5, box) - box*0.5;
}`;

function seeds(n: number, twice: boolean) {
    const r = rng(77), k = twice ? 2 : 1, pos = new Float32Array(n * 3 * k), seed = new Float32Array(n * 4 * k), end = new Float32Array(n * k);
    for (let i = 0; i < n; i++) { const p = [r(), r(), r()], s = [r(), r(), r(), r()]; for (let j = 0; j < k; j++) { pos.set(p, (i * k + j) * 3); seed.set(s, (i * k + j) * 4); end[i * k + j] = j; } }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('seed', new BufferAttribute(seed, 4)); g.setAttribute('end', new BufferAttribute(end, 1)); return g;
}

/** Streaks: rain, or dust carried by a storm */
function Streaks({ n, col, vel, len, box, alpha }: { n: number; col: string; vel: [number, number, number]; len: number; box: [number, number, number]; alpha: number }) {
    const ref = useRef<LineSegments>(null), on = useRef(0), key = vel.join();
    const geo = useMemo(() => seeds(n, true), [n]);
    const mat = useMemo(() => new ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { eye: { value: new Vector3() }, vel: { value: new Vector3(...vel) }, box: { value: new Vector3(...box) }, time: { value: 0 }, sway: { value: 0 }, len: { value: len }, col: { value: new Color(col) }, k: { value: 0 } },
        vertexShader: `${MOVE} attribute float end; uniform float len; varying float a; void main(){ vec3 d = place(0.0); vec3 p = d - normalize(vel)*len*end*(0.6 + 0.8*seed.z); float r = length(d)/(box.x*0.5); a = (1.0 - end*0.85)*smoothstep(1.0, 0.55, r)*smoothstep(0.03, 0.14, r)*(0.4 + 0.6*seed.w); gl_Position = projectionMatrix*viewMatrix*vec4(eye + p, 1.0); }`,
        fragmentShader: `uniform vec3 col; uniform float k; varying float a; void main(){ gl_FragColor = vec4(col, a*k);
            #include <colorspace_fragment>
        }`,
    }), [key, col, len]);   // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);
    useFrame(({ camera }, dt) => { const d = Math.min(dt, 0.1); on.current = Math.min(1, on.current + d / 2.2); mat.uniforms.time.value += d; mat.uniforms.k.value = alpha * on.current; mat.uniforms.eye.value.copy(camera.position); });
    return <lineSegments ref={ref} geometry={geo} material={mat} frustumCulled={false} renderOrder={6} />;
}

/** Flakes: water snow, or the cube-shaped snow of Mars */
function Flakes({ n, col, speed, size, drift, cube, plain }: NonNullable<Fx['snow']>) {
    const ref = useRef<Points>(null), on = useRef(0), gl = useThree(s => s.gl), geo = useMemo(() => seeds(n, false), [n]);
    const mat = useMemo(() => new ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { eye: { value: new Vector3() }, vel: { value: new Vector3(drift, -speed, drift * 0.4) }, box: { value: new Vector3(22, 14, 22) }, time: { value: 0 }, sway: { value: cube ? 0.12 : 0.4 }, size: { value: size }, px: { value: 800 }, col: { value: new Color(col) }, k: { value: 0 }, cube: { value: cube ? 1 : plain ? -1 : 0 } },
        vertexShader: `${MOVE} uniform float size, px; varying float a, s, turn; void main(){ vec3 d = place(0.0); float r = length(d)/11.0; vec4 v = viewMatrix*vec4(eye + d, 1.0); s = size*(0.6 + 0.9*seed.z)*px/max(0.3, -v.z); turn = seed.x*6.28 + time*(seed.y - 0.5)*3.0; a = smoothstep(1.0, 0.6, r)*smoothstep(0.03, 0.1, r)*min(1.0, s/1.6); gl_PointSize = clamp(s, 1.6, 46.0); gl_Position = projectionMatrix*v; }`,
        fragmentShader: `uniform vec3 col; uniform float k, cube; varying float a, s, turn; void main(){ vec2 p = gl_PointCoord - 0.5; float c = cos(turn), n = sin(turn); p = mat2(c, n, -n, c)*p; float r = length(p), m;
            if (cube > 0.5) { float q = max(abs(p.x), abs(p.y)); m = smoothstep(0.36, 0.30, q)*(0.72 + 0.28*step(p.x, p.y)); }
            else if (cube > -0.5 && s > 9.0) { float t = atan(p.y, p.x), arm = pow(abs(cos(t*3.0)), 14.0); m = smoothstep(0.5, 0.42, r)*max(arm, smoothstep(0.2, 0.1, r)*0.8); m = max(m, 0.35*smoothstep(0.42, 0.1, r)); }
            else m = smoothstep(0.5, 0.12, r);
            gl_FragColor = vec4(col, m*a*k);
            #include <colorspace_fragment>
        }`,
    }), [col, speed, size, drift, cube, plain]);
    useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);
    useFrame(({ camera, size: S }, dt) => { const d = Math.min(dt, 0.1), u = mat.uniforms; on.current = Math.min(1, on.current + d / 2.5); u.time.value += d; u.k.value = on.current * 0.95; u.eye.value.copy(camera.position); u.px.value = S.height * gl.getPixelRatio() / 2 / Math.tan((camera as PerspectiveCamera).fov * Math.PI / 360); });
    return <points ref={ref} geometry={geo} material={mat} frustumCulled={false} renderOrder={6} />;
}

/* ---------- lightning ---------- */

function Lightning({ kind, often, site, air, onFlash }: { kind: 'near' | 'glow'; often: number; site: SurfaceSite; air: AirU; onFlash?: () => void }) {
    const ref = useRef<Mesh>(null), rock = site.kind === 'rock', s = useRef({ wait: 1.2, age: 9, show: false }).current;
    const mat = useMemo(() => new ShaderMaterial({
        transparent: true, depthWrite: false, depthTest: rock, side: DoubleSide, blending: AdditiveBlending, toneMapped: false, fog: false,
        uniforms: { k: { value: 0 }, seed: { value: 1 } },
        vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: `uniform float k, seed; varying vec2 u; ${NOISE}
            float path(float y, float q){ return (vn(vec2(y*5.0, q))-0.5)*0.34 + (vn(vec2(y*17.0, q+9.0))-0.5)*0.11 + (vn(vec2(y*53.0, q+4.0))-0.5)*0.035; }
            void main(){ float y = u.y, x = u.x - 0.5, m = path(y, seed) - path(1.0, seed), d = abs(x - m), g = 0.0015/(d + 0.0012) + 0.05*exp(-d*26.0);
            for (int i = 0; i < 4; i++) { float f = float(i), y0 = 0.86 - f*0.19 + 0.08*h21(vec2(f, seed)), dir = h21(vec2(seed, f)) > 0.5 ? 1.0 : -1.0, t = (y0 - y); if (t > 0.0 && t < 0.28) { float b = path(y0, seed) - path(1.0, seed) + dir*t*(0.5 + 0.5*h21(vec2(f, seed + 3.0))) + (vn(vec2(y*40.0, f + seed))-0.5)*0.05*min(1.0, t*8.0); g += 0.0006/(abs(x - b) + 0.0011)*(1.0 - t/0.28); } }
            g *= smoothstep(0.5, 0.36, abs(x))*smoothstep(1.0, 0.93, y); gl_FragColor = vec4(vec3(0.74,0.82,1.0)*g*k, 1.0); }`,
    }), [rock]);
    useEffect(() => () => { mat.dispose(); air.bolt.value = 0; air.flash.value.z = 0; }, [mat, air]);
    useFrame(({ camera }, raw) => {
        const dt = Math.min(raw, 0.1); s.wait -= dt; s.age += dt;
        if (s.wait < 0) {
            s.wait = often * (0.4 + Math.random() * 1.2); s.age = 0; s.show = kind === 'near' && Math.random() < (rock ? 0.85 : 0.55);
            const near = camera.rotation.y, a = -near + (Math.random() - 0.5) * 1.1, x = Math.sin(a), z = -Math.cos(a), D = rock ? 1300 + Math.random() * 900 : 34 + Math.random() * 60, H = rock ? 760 : 20;
            air.flash.value.set(x * D, z * D, 0); mat.uniforms.seed.value = Math.random() * 90;
            const m = ref.current; if (m) { m.position.set(camera.position.x + x * D, rock ? H / 2 - 30 : -3, camera.position.z + z * D); m.scale.set(H * 1.1, H, 1); m.rotation.y = Math.atan2(-x, -z); }
            if (kind === 'near') onFlash?.();
        }
        const f = Math.exp(-s.age * 5.5) * (0.6 + 0.4 * Math.sin(s.age * 64)); air.bolt.value = f * (kind === 'glow' ? 0.9 : 1.5); if (!rock) air.flash.value.z = f * 3.2;
        mat.uniforms.k.value = s.show ? Math.min(1, f * 1.5) * 1.3 : 0; if (ref.current) ref.current.visible = mat.uniforms.k.value > 0.01;
    }, -1.6);
    return <mesh ref={ref} material={mat} frustumCulled={false} renderOrder={4}><planeGeometry args={[1, 1]} /></mesh>;
}

/* ---------- Venus: lead melts, and the hot air bends the view ---------- */

function Lead({ height }: { height: (x: number, z: number) => number }) {
    const [x, , z] = useMemo(() => azEl(13, 0), []), at: [number, number] = [x * 3.1, z * 3.1], y = height(at[0], at[1]), bar = useRef<Mesh>(null), pool = useRef<Mesh>(null), t = useRef(-1.5);
    const mat = useMemo(() => new MeshStandardMaterial({ color: '#8d949e', metalness: 0.45, roughness: 0.42 }), []);
    useFrame((_, dt) => {
        t.current += Math.min(dt, 0.1); const k = MathUtils.smoothstep(t.current, 0, 9), sag = Math.pow(k, 1.6);
        if (bar.current) { bar.current.scale.set(1 + sag * 0.5, Math.max(0.001, 1 - sag), 1 + sag * 0.5); bar.current.position.y = y + 0.14 * (1 - sag) + 0.02; bar.current.visible = sag < 0.97; }
        if (pool.current) { const r = Math.sqrt(k) * 0.24; pool.current.scale.set(Math.max(0.001, r), 0.16, Math.max(0.001, r * 0.8)); pool.current.position.y = y - 0.16 * 1.9 * 0.847 + 0.01; }
        mat.roughness = 0.42 - 0.3 * k;
    });
    return <group position={[at[0], 0, at[1]]}>
        <mesh ref={bar} material={mat} rotation={[0, 0.5, 0]} castShadow><boxGeometry args={[0.52, 0.28, 0.26, 4, 4, 4]} /></mesh>
        <mesh ref={pool} material={mat} position={[0, y - 0.3, 0]}><sphereGeometry args={[1.9, 48, 14, 0, Math.PI * 2, 0, 0.56]} /></mesh>
    </group>;
}

/** Draws the scene once more through rippling air, strongest along the horizon */
export function HeatHaze({ strength }: { strength: number }) {
    const gl = useThree(s => s.gl), k = useRef(0);
    const q = useMemo(() => {
        const target = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4 });
        const mat = new ShaderMaterial({
            depthTest: false, depthWrite: false, uniforms: { map: { value: target.texture }, time: { value: 0 }, k: { value: 0 }, line: { value: 0.5 }, aspect: { value: 1.6 } },
            vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
            fragmentShader: `uniform sampler2D map; uniform float time, k, line, aspect; varying vec2 u; ${NOISE}
                void main(){ float d = u.y - line, m = exp(-abs(d)*(d > 0.0 ? 7.0 : 3.6)); vec2 p = vec2(u.x*aspect, u.y);
                float a = vn(vec2(p.x*16.0, p.y*44.0 - time*2.3)) + 0.6*vn(vec2(p.x*37.0 + 5.0, p.y*90.0 - time*4.1)) - 0.8, b = vn(vec2(p.x*20.0 + 40.0, p.y*36.0 - time*2.0)) - 0.5;
                vec2 o = vec2(a*0.0062, b*0.0085)*(m + 0.05)*k; gl_FragColor = texture2D(map, u + o); gl_FragColor.rgb += vec3(0.11,0.034,0.0)*m*k; gl_FragColor.a = 1.0;
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }`,
        });
        const scene = new Scene(); scene.add(new Mesh(new PlaneGeometry(2, 2), mat)); (scene.children[0] as Mesh).frustumCulled = false;
        return { target, mat, scene, cam: new OrthographicCamera(-1, 1, 1, -1, 0, 1), v: new Vector2() };
    }, []);
    useEffect(() => () => { q.target.dispose(); q.mat.dispose(); }, [q]);
    useFrame(({ scene, camera, size }, dt) => {
        gl.getDrawingBufferSize(q.v); if (q.target.width !== q.v.x || q.target.height !== q.v.y) q.target.setSize(q.v.x, q.v.y);
        k.current += (strength - k.current) * (1 - Math.exp(-Math.min(dt, 0.1) * 1.5)); const u = q.mat.uniforms, c = camera as PerspectiveCamera;
        u.time.value += Math.min(dt, 0.1); u.k.value = k.current; u.aspect.value = size.width / size.height; u.line.value = 0.5 - Math.tan(c.rotation.x) / 2 / Math.tan(c.fov * Math.PI / 360);
        gl.setRenderTarget(q.target); gl.render(scene, camera); gl.setRenderTarget(null); gl.render(q.scene, q.cam);
    }, 1);
    return null;
}

/* ---------- everything together ---------- */

export function WeatherLayer({ site, fx, air, height, onFlash }: { site: SurfaceSite; fx: Fx; air: AirU; height: (x: number, z: number) => number; onFlash?: () => void }) {
    const scene = useThree(s => s.scene), now = useRef({ see: 1, wind: -1 }).current, want = useMemo(() => new Color(fx.overCol ?? '#8a939c'), [fx]), calm = site.id === 'neptune' ? 0.55 : 0.16, group = useRef<Group>(null);
    useFrame((_, raw) => {
        const dt = Math.min(raw, 0.1), e = 1 - Math.exp(-dt * 1.5), go = (u: U, v: number) => { u.value += (v - u.value) * e; };
        if (fx.over) air.overCol.value.lerp(want, air.over.value < 0.05 ? 1 : e);
        go(air.over, fx.over ?? 0); go(air.acid, fx.acid ?? 0); go(air.shade, 1 - (fx.sun ?? 1)); go(frost, fx.frost ?? 0);
        now.see = Math.exp(MathUtils.lerp(Math.log(now.see), Math.log(fx.see ?? 1), e));
        if (now.wind < 0) now.wind = calm; now.wind += ((fx.wind ?? calm) - now.wind) * e; air.drift.value += now.wind * dt;
        const fog = scene.fog as FogExp2 | null; if (fog && site.fogKm) { fogK.value = 1 / now.see; fog.density = 1.5 / (site.fogKm * 1000 * now.see); fog.color.lerp(air.overCol.value, air.over.value * (1 - 0.85 * air.night.value)); }
    }, -1.5);
    useEffect(() => () => { frost.value = 0; }, []);
    const r = fx.rain, d = fx.dust, [ax, , az] = azEl(site.view.az + 68, 0);
    return <group ref={group}>
        {r && <Streaks key={`r${r.speed}${r.slant}`} n={r.n} col={r.col} vel={[r.speed * r.slant, -r.speed, r.speed * r.slant * 0.5]} len={r.size} box={[26, 18, 26]} alpha={0.5} />}
        {d && <Streaks key={`d${d.speed}`} n={d.n} col={d.col} vel={[ax * d.speed, -0.4, az * d.speed]} len={site.kind === 'rock' ? 0.5 : 2.4} box={[30, 16, 30]} alpha={site.kind === 'rock' ? 0.42 : 0.3} />}
        {fx.snow && <Flakes key={`s${fx.snow.size}`} {...fx.snow} />}
        {fx.bolt && <Lightning key={fx.bolt + fx.often} kind={fx.bolt} often={fx.often ?? 3} site={site} air={air} onFlash={onFlash} />}
        {fx.melt && <Lead height={height} />}
    </group>;
}
