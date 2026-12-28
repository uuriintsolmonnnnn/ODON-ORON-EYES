"use client";

import { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import {
    BackSide, BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide, FogExp2, IcosahedronGeometry, InstancedMesh,
    MathUtils, MeshStandardMaterial, Object3D, ShaderMaterial, SRGBColorSpace, Texture, Vector3,
} from 'three';
import { azEl, JUMP_SPEED, makeHeight, rng, SurfaceSite } from '@/lib/surface';
import { CLOUD_FRAG, CLOUD_VERT, GROUND_COLOR, GROUND_DECL, GROUND_NORMAL, SKY_FRAG, SKY_VERT } from './shaders';

const EYE = 1.7;
const WALK_LIMIT = 110;           // metres from the landing spot
const DESCENT_S = 7;
const DESCENT_FROM = 900;         // metres

/** Live input + read-outs shared with the HTML overlay (no React re-renders) */
export interface SurfaceControls {
    forward: number; strafe: number; run: boolean; jump: boolean;
    dx: number; dy: number;
    onAltitude?: (m: number) => void;
    onStepOut?: () => void;
    onJump?: (m: number) => void;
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
        const g = polarGrid(250, 360, 0.6, 9000);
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
            });
            s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
            s.fragmentShader = GROUND_DECL + s.fragmentShader
                .replace('#include <color_fragment>', GROUND_COLOR)
                .replace('#include <normal_fragment_maps>', GROUND_NORMAL);
        };
        return m;
    }, [t]);
    useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);
    return <mesh geometry={geo} material={mat} receiveShadow castShadow />;
}

function Rocks({ site, height }: { site: SurfaceSite; height: (x: number, z: number) => number }) {
    const t = site.terrain!;
    const refs = useRef<(InstancedMesh | null)[]>([]);
    // Three different lumpy shapes so the field doesn't look stamped
    const shapes = useMemo(() => [1, 2, 3].map(k => {
        const g = new IcosahedronGeometry(1, 2), p = g.attributes.position as BufferAttribute, v = new Vector3();
        for (let i = 0; i < p.count; i++) {
            v.fromBufferAttribute(p, i);
            const n = Math.sin(v.x * 3.1 + k * 2) * Math.sin(v.y * 2.7 + k) * Math.sin(v.z * 3.3 + k * 5);
            const facet = Math.max(Math.abs(v.x * 0.9 + v.y * 0.4), Math.abs(v.z * 0.95 - v.y * 0.3), Math.abs(v.y));
            v.multiplyScalar((0.62 + 0.3 * n) / (0.45 + 0.55 * facet));
            p.setXYZ(i, v.x, v.y, v.z);
        }
        g.computeVertexNormals();
        return g;
    }), []);
    const per = Math.floor(t.rocks / 3);
    useEffect(() => {
        const r = rng(t.seed), o = new Object3D(), base = new Color(t.rockColor), c = new Color();
        refs.current.forEach(mesh => {
            if (!mesh) return;
            for (let i = 0; i < per; i++) {
                const a = r() * Math.PI * 2, d = 3.5 + Math.pow(r(), 1.7) * 190;
                const x = Math.cos(a) * d, z = Math.sin(a) * d;
                let s = 0.05 + Math.pow(r(), 7) * 1.5 + r() * 0.1;
                if (d < 12) s = Math.min(s, 0.16);
                o.position.set(x, height(x, z) + s * t.rockFlat * 0.1, z);
                o.rotation.set(r() * 0.5, r() * 6.3, r() * 0.5);
                o.scale.set(s * (0.8 + r() * 0.6), s * t.rockFlat * (0.8 + r() * 0.5), s * (0.8 + r() * 0.6));
                o.updateMatrix();
                mesh.setMatrixAt(i, o.matrix);
                mesh.setColorAt(i, c.copy(base).multiplyScalar(0.75 + r() * 0.5));
            }
            mesh.instanceMatrix.needsUpdate = true;
            if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
            mesh.computeBoundingSphere();
        });
    }, [t, per, height]);
    return <>
        {shapes.map((g, i) => (
            <instancedMesh key={i} ref={el => { refs.current[i] = el; }} args={[g, undefined, per]} castShadow receiveShadow>
                <meshStandardMaterial roughness={0.95} metalness={0} flatShading />
            </instancedMesh>
        ))}
    </>;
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

function Sky({ site, sun, ringMap }: { site: SurfaceSite; sun: Vector3; ringMap?: Texture }) {
    const mat = useMemo(() => new ShaderMaterial({
        side: BackSide, depthWrite: false, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG,
        uniforms: {
            zenith: { value: new Color(site.sky.zenith) }, horizon: { value: new Color(site.sky.horizon) },
            sunDir: { value: sun }, glow: { value: new Color(site.sun.glow) }, glowPower: { value: site.sun.glowPower },
            sunRad: { value: MathUtils.degToRad(0.2666 / site.au) }, sunOn: { value: site.sun.visible ? 1 : 0 },
            cirrus: { value: site.kind === 'clouds' ? 0.55 : site.id === 'earth' ? 0.8 : 0 },
            time: { value: 0 }, ringLat: { value: ringMap ? MathUtils.degToRad(24) : 0 }, ringMap: { value: ringMap ?? null },
        },
    }), [site, sun, ringMap]);
    useFrame((_, dt) => { mat.uniforms.time.value += dt; });
    useEffect(() => () => mat.dispose(), [mat]);
    return <mesh material={mat} frustumCulled={false} renderOrder={-5}><sphereGeometry args={[1, 48, 32]} /></mesh>;
}

function RingedSky({ site, sun }: { site: SurfaceSite; sun: Vector3 }) {
    const tex = useTexture('/textures/saturn_rings.png');
    if (tex.colorSpace !== SRGBColorSpace) { tex.colorSpace = SRGBColorSpace; tex.needsUpdate = true; }
    return <Sky site={site} sun={sun} ringMap={tex} />;
}

function CloudSea({ site, sun }: { site: SurfaceSite; sun: Vector3 }) {
    const c = site.clouds!;
    const geo = useMemo(() => polarGrid(230, 360, 0.25, 420), []);
    const mat = useMemo(() => new ShaderMaterial({
        vertexShader: CLOUD_VERT, fragmentShader: CLOUD_FRAG,
        uniforms: {
            low: { value: new Color(c.low) }, high: { value: new Color(c.high) }, deep: { value: new Color(c.deep) },
            horizon: { value: new Color(site.sky.horizon) }, sunDir: { value: sun },
            sunCol: { value: new Color(site.sun.color).multiplyScalar(site.sun.intensity * 0.55) }, glow: { value: new Color(site.sun.glow) },
            time: { value: 0 }, wind: { value: site.id === 'neptune' ? 0.55 : 0.16 }, relief: { value: c.relief },
            bands: { value: c.bands }, vis: { value: site.fogKm }, fill: { value: site.fill },
        },
    }), [site, c, sun]);
    useFrame((_, dt) => { mat.uniforms.time.value += Math.min(dt, 0.1); });
    useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);
    return <mesh geometry={geo} material={mat} frustumCulled={false} />;
}

/** First-person body: descent, looking, walking and jumping under the world's own gravity */
function Walker({ site, height, ctl, instant }: {
    site: SurfaceSite; height: (x: number, z: number) => number; ctl: SurfaceControls; instant: boolean;
}) {
    const camera = useThree(s => s.camera);
    const rock = site.kind === 'rock';
    const s = useRef({
        t: instant ? DESCENT_S : 0, landed: false, x: 0, z: 0, y: 0, vy: 0, air: false, peak: 0, step: 0,
        yaw: -MathUtils.degToRad(site.view.az), pitch: MathUtils.degToRad(site.view.pitch), clock: 0, report: 0,
    }).current;

    useEffect(() => { camera.rotation.order = 'YXZ'; }, [camera]);

    useFrame((_, rawDt) => {
        const dt = Math.min(rawDt, 0.05);
        s.clock += dt;
        s.yaw -= ctl.dx; ctl.dx = 0;
        s.pitch = MathUtils.clamp(s.pitch - ctl.dy, -1.4, 1.45); ctl.dy = 0;

        if (!s.landed) {
            s.t += dt;
            const k = Math.min(1, s.t / DESCENT_S);
            const left = Math.pow(1 - k, 2.4);                 // braking: slower and slower
            const alt = rock ? DESCENT_FROM * left : 60 * left; // m, or km above the clouds
            const pitch = s.pitch - left * 0.55;
            const shake = rock ? (1 - left) * 0.0016 * Math.sin(s.clock * 47) * (k < 0.99 ? 1 : 0) : 0;
            camera.position.set(0, (rock ? EYE + height(0, 0) : 3.2) + alt, rock ? 0 : 0);
            camera.rotation.set(pitch + shake, s.yaw + shake * 0.7, 0);
            if (s.clock - s.report > 0.08) { s.report = s.clock; ctl.onAltitude?.(alt); }
            if (k >= 1) { s.landed = true; ctl.jump = false; ctl.onAltitude?.(0); ctl.onStepOut?.(); }
            return;
        }

        if (!rock) { // floating
            camera.position.set(0, 3.2 + Math.sin(s.clock * 0.35) * 0.22, 0);
            camera.rotation.set(s.pitch, s.yaw, Math.sin(s.clock * 0.27) * 0.012);
            return;
        }

        const speed = ctl.run ? 4.2 : 1.9;
        const len = Math.hypot(ctl.forward, ctl.strafe) || 1;
        const f = ctl.forward / len, r = ctl.strafe / len;
        const moving = ctl.forward !== 0 || ctl.strafe !== 0;
        if (moving) {
            const nx = s.x + (-Math.sin(s.yaw) * f + Math.cos(s.yaw) * r) * speed * dt;
            const nz = s.z + (-Math.cos(s.yaw) * f - Math.sin(s.yaw) * r) * speed * dt;
            const [bx, bz] = PROP;
            if (Math.hypot(nx, nz) < WALK_LIMIT && Math.hypot(nx - bx, nz - bz) > 3.4) { s.x = nx; s.z = nz; }
            if (!s.air) s.step += dt * speed * 3.4;
        }
        const g = height(s.x, s.z);
        if (!s.air && ctl.jump) { s.air = true; s.vy = JUMP_SPEED; s.y = 0; s.peak = 0; }
        ctl.jump = false;
        if (s.air) {
            s.y += s.vy * dt - 0.5 * site.gravity * dt * dt;
            s.vy -= site.gravity * dt;
            s.peak = Math.max(s.peak, s.y);
            if (s.y <= 0) { s.y = 0; s.air = false; ctl.onJump?.((JUMP_SPEED * JUMP_SPEED) / (2 * site.gravity)); }
        }
        const bob = s.air ? 0 : Math.abs(Math.sin(s.step)) * 0.045;
        const ty = g + EYE + s.y + bob;
        camera.position.set(s.x, ty, s.z);
        camera.rotation.set(s.pitch, s.yaw, 0);
    }, -1);
    return null;
}

/** Where the lander / ger stands, relative to the visitor */
let PROP: [number, number] = [0, 0];

export function SurfaceScene({ site, ctl, instant, showCraft }: {
    site: SurfaceSite; ctl: SurfaceControls; instant: boolean; showCraft: boolean;
}) {
    const scene = useThree(s => s.scene);
    const light = useRef<DirectionalLight>(null);
    const sun = useMemo(() => new Vector3(...azEl(site.sun.az, site.sun.el)), [site]);
    const height = useMemo(() => site.terrain ? makeHeight(site.terrain) : () => 0, [site]);
    const rock = site.kind === 'rock';

    const prop = useMemo(() => {
        const [dx, , dz] = azEl(site.view.az + (site.id === 'mercury' || site.id === 'mars' ? 10 : 17), 0);
        const d = site.id === 'earth' ? 17 : 13;
        const p: [number, number, number] = [dx * d, 0, dz * d];
        p[1] = height(p[0], p[2]);
        PROP = [p[0], p[2]];
        return p;
    }, [site, height]);
    const face = Math.atan2(-prop[0], -prop[2]) + 0.45;

    useEffect(() => {
        scene.fog = rock && site.fogKm ? new FogExp2(site.sky.horizon, 1.5 / (site.fogKm * 1000)) : null;
        return () => { scene.fog = null; };
    }, [scene, site, rock]);

    // Sharp shadows near the visitor
    useFrame(({ camera }) => {
        const l = light.current;
        if (!l) return;
        const x = Math.round(camera.position.x / 4) * 4, z = Math.round(camera.position.z / 4) * 4;
        l.target.position.set(x, 0, z);
        l.position.set(x, 0, z).addScaledVector(sun, 200);
        l.target.updateMatrixWorld();
    });

    return (
        <>
            <Walker site={site} height={height} ctl={ctl} instant={instant} />
            <Suspense fallback={null}>
                {site.id === 'saturn' ? <RingedSky site={site} sun={sun} /> : <Sky site={site} sun={sun} />}
                {site.id === 'moon' && <EarthInSky sun={sun} />}
            </Suspense>
            {rock ? (
                <>
                    <directionalLight
                        ref={light} color={site.sun.color} intensity={site.sun.intensity} castShadow={site.sun.visible}
                        shadow-mapSize={[2048, 2048]} shadow-bias={-0.0006} shadow-normalBias={0.06}
                        shadow-camera-left={-55} shadow-camera-right={55} shadow-camera-top={55} shadow-camera-bottom={-55}
                        shadow-camera-near={1} shadow-camera-far={420}
                    />
                    <hemisphereLight args={[site.fogKm ? site.sky.horizon : '#8a8a90', site.terrain!.colorB, site.fill]} />
                    <Ground site={site} height={height} />
                    <Rocks site={site} height={height} />
                    {showCraft && (site.id === 'earth'
                        ? <Ger position={prop} rotation={face} />
                        : <Lander position={prop} rotation={face} />)}
                </>
            ) : <CloudSea site={site} sun={sun} />}
        </>
    );
}
