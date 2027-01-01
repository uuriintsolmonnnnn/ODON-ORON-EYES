"use client";

import { Suspense, useMemo, useRef } from 'react';
import { useFrame, useThree, ThreeEvent } from '@react-three/fiber';
import { Html, useTexture } from '@react-three/drei';
import {
    AdditiveBlending, DoubleSide, Group, Matrix4, Mesh, PerspectiveCamera, RingGeometry, Sprite,
    SRGBColorSpace, Texture, Vector3,
} from 'three';
import { useAppStore } from '@/lib/store';
import { CelestialBodyData, RingData, SOLAR_SYSTEM_DATA } from '@/lib/data';
import { getPositions } from '@/lib/ephemeris';
import { daysToDate, gmstDeg } from '@/lib/kepler';
import { bodyMatrix, WORLDS } from '@/lib/worlds';
import { NAMES } from '@/lib/events';
import { airMaterial, earthMaterial, planetMaterial, ringMaterial } from '@/lib/globe';
import { createAtmosphereHalo, createAtmosphereRim, getGlowTexture } from '@/lib/shaders';

const D2R = Math.PI / 180;
const TAU = Math.PI * 2;

/** Bodies never shrink below this on-screen radius (px), so they always read as planets */
const MIN_PX = 4.5;
const SUN_MIN_PX = 7;
/** Above this on-screen radius the name label fades away (the planet speaks for itself) */
const LABEL_FADE_START = 16;
const LABEL_FADE_END = 34;
/** A moon is hidden when it would sit closer than this to its parent on screen */
const MOON_MIN_SEP_PX = 22;
/** Glow diameter (px) of planets in the sky view — roughly by apparent brightness */
const SKY_GLOW_PX: Record<string, number> = { venus: 150, jupiter: 125, mars: 95, saturn: 85, mercury: 70, uranus: 22, neptune: 18 };

const tmp = new Vector3(), turn = new Matrix4(), OBLIQUITY = new Matrix4().makeRotationX(-23.4393 * D2R);
const seg = new Vector3();

/** Does the segment a→b pass through the sphere (c, r)? */
function segmentHitsSphere(a: Vector3, b: Vector3, c: Vector3, r: number) {
    seg.copy(b).sub(a);
    const len2 = seg.lengthSq();
    if (len2 === 0) return false;
    const t = Math.min(1, Math.max(0, tmp.copy(c).sub(a).dot(seg) / len2));
    return tmp.copy(a).addScaledVector(seg, t).distanceToSquared(c) < r * r;
}

/** Pixels per scene unit at a given distance from the camera */
export function pxPerUnit(camera: PerspectiveCamera, viewportH: number, dist: number) {
    return viewportH / (2 * Math.max(dist, 1e-9) * Math.tan((camera.fov * D2R) / 2));
}

function asSRGB(tex: Texture | undefined, anisotropy: number) {
    if (tex && tex.colorSpace !== SRGBColorSpace) {
        tex.colorSpace = SRGBColorSpace;
        tex.anisotropy = anisotropy;
        tex.needsUpdate = true;
    }
}

/* ------------------------------------------------------------------ */

export function Planet({ body }: { body: CelestialBodyData }) {
    const posRef = useRef<Group>(null);
    const scaleRef = useRef<Group>(null);
    const spinRef = useRef<Group>(null);
    const poleRef = useRef<Group>(null), turnT = useRef(0);
    const labelRef = useRef<HTMLDivElement>(null);
    const glowRef = useRef<Sprite>(null);
    const haloRef = useRef<Sprite>(null);
    const starGlowRef = useRef<Sprite>(null);
    const select = useAppStore(s => s.actions.selectObject);
    const lang = useAppStore(s => s.lang), intro = useAppStore(s => s.intro);

    const isSun = body.id === 'sun';
    const flat = body.flattening ?? 1;
    const tiltRad = -(body.tilt ?? 0) * D2R;

    useFrame((state, dt) => {
        const group = posRef.current;
        if (!group || !scaleRef.current) return;
        const { time, selectedObject } = useAppStore.getState();
        const P = getPositions(time);
        const p = P[body.id];
        group.position.copy(p);

        const cam = state.camera as PerspectiveCamera;
        const dist = cam.position.distanceTo(p);
        const ppu = pxPerUnit(cam, state.size.height, dist);
        const realPx = body.radius * ppu;
        const s = Math.max(1, (isSun ? SUN_MIN_PX : MIN_PX) / realPx);
        scaleRef.current.scale.setScalar(s);

        // Moons disappear into their planet when seen from far away
        let visible = true;
        if (body.parentId) {
            const sepPx = p.distanceTo(P[body.parentId]) * ppu;
            visible = sepPx > MOON_MIN_SEP_PX;
        }
        // In SKY view we stand at Earth's centre — hide Earth itself
        if (body.id === 'earth' && useAppStore.getState().cameraMode === 'SKY') visible = false;
        // (in the opening shot the Sun is pure glare, not a disc)
        scaleRef.current.visible = visible && !(isSun && useAppStore.getState().intro);

        // Spin
        // Real pole and real prime meridian (IAU), so the face you see is the true one
        if (body.id in WORLDS && poleRef.current) poleRef.current.quaternion.setFromRotationMatrix(turn.multiplyMatrices(OBLIQUITY, bodyMatrix(WORLDS[body.id], daysToDate(time))));
        else if (spinRef.current) {
            let angle: number;
            if (body.id === 'earth') {
                angle = gmstDeg(time) * D2R; // real orientation: day/night is correct for the date
                // on the opening screen the globe keeps turning, fast enough to see
                if (useAppStore.getState().intro) { turnT.current += Math.min(dt, 0.1); angle += turnT.current * 0.022; }
            } else {
                angle = ((time * 24) / (body.rotationPeriodH ?? 24)) * TAU;
            }
            spinRef.current.rotation.y = angle % TAU;
        }

        // In the sky view, planets shine like bright stars: a soft glow sized by how bright they look
        if (starGlowRef.current) {
            const skyView = useAppStore.getState().cameraMode === 'SKY';
            const px = SKY_GLOW_PX[body.id];
            starGlowRef.current.visible = skyView && !!px && visible;
            if (px) { const g = px / ppu; starGlowRef.current.scale.set(g, g, 1); }
        }

        // Sun glow sprites keep a minimum on-screen size
        if (isSun) {
            const core = Math.max(body.radius * 6, 70 / ppu);
            const halo = Math.max(body.radius * 22, 260 / ppu);
            // In the opening shot the rising Sun should dazzle
            const dawn = useAppStore.getState().intro;
            const c2 = dawn ? 210 / ppu : core, h2 = dawn ? 1150 / ppu : halo;
            glowRef.current?.scale.set(c2, c2, 1);
            haloRef.current?.scale.set(h2, h2, 1);
            if (haloRef.current) { haloRef.current.material.color.set(dawn ? '#ffd9ae' : '#ffb060'); haloRef.current.material.opacity = dawn ? 0.6 : 0.35; }
            if (glowRef.current) glowRef.current.material.opacity = dawn ? 1 : 0.9;
        }

        // Label fade
        const el = labelRef.current;
        if (el) {
            const shownPx = realPx * s;
            let op = visible && !intro && selectedObject !== body.id ? 1 : 0;
            if (shownPx > LABEL_FADE_START) {
                op *= Math.max(0, 1 - (shownPx - LABEL_FADE_START) / (LABEL_FADE_END - LABEL_FADE_START));
            }
            // Hide labels of bodies hidden behind the planet we're looking at
            if (op > 0 && selectedObject && selectedObject !== body.id) {
                const occ = P[selectedObject];
                const r = SOLAR_SYSTEM_DATA[selectedObject].radius;
                if (segmentHitsSphere(cam.position, p, occ, r)) op = 0;
            }
            // Names never run under the menu, the planet row, or the chosen planet's text
            if (op > 0) {
                const W = state.size.width, H = state.size.height;
                seg.copy(p).project(cam);
                const x = (seg.x + 1) / 2 * W, y = (1 - seg.y) / 2 * H;
                if (y < 92 || y > H - 120) op = 0;
                else if (selectedObject && W >= 768 && x < W * 0.46 && y > H * 0.24 && y < H * 0.76) op = 0;
            }
            el.style.opacity = op.toFixed(3);
            el.style.pointerEvents = op > 0.3 ? 'auto' : 'none';
        }
    }, -2); // before drei <Html> computes label positions (priority 0)

    const onClick = (e: ThreeEvent<MouseEvent>) => {
        if (e.delta > 5) return; // it was a drag, not a click
        e.stopPropagation();
        select(body.id);
    };

    return (
        <group ref={posRef}>
            <group ref={scaleRef}>
                <group ref={poleRef} rotation={[tiltRad, 0, 0]}>
                    <group ref={spinRef} scale={[1, flat, 1]}>
                        <Suspense fallback={<FallbackSphere body={body} onClick={onClick} />}>
                            <Surface body={body} onClick={onClick} />
                        </Suspense>
                    </group>

                    {body.id === 'earth' && (intro ? <Atmosphere body={body} /> : <Air radius={body.radius} />)}

                    {body.ring && (
                        <Suspense fallback={null}>
                            <TexturedRing ring={body.ring} body={body} />
                        </Suspense>
                    )}
                    {body.rings?.map((r, i) => <PlainRing key={i} ring={r} />)}
                </group>
            </group>

            {SKY_GLOW_PX[body.id] && (
                <sprite ref={starGlowRef} renderOrder={3} visible={false}>
                    <spriteMaterial map={getGlowTexture()} blending={AdditiveBlending} depthWrite={false}
                        transparent opacity={0.85} toneMapped={false} color={body.color} />
                </sprite>
            )}

            {isSun && (
                <>
                    <sprite ref={haloRef} renderOrder={2}>
                        <spriteMaterial map={getGlowTexture()} blending={AdditiveBlending} depthWrite={false}
                            transparent opacity={0.35} toneMapped={false} color="#ffb060" />
                    </sprite>
                    <sprite ref={glowRef} renderOrder={3}>
                        <spriteMaterial map={getGlowTexture()} blending={AdditiveBlending} depthWrite={false}
                            transparent opacity={0.9} toneMapped={false} />
                    </sprite>
                </>
            )}

            <Html zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
                <div
                    ref={labelRef}
                    onClick={() => select(body.id)}
                    className="relative cursor-pointer select-none group"
                    style={{ opacity: 0 }}
                >
                    <span
                        className="absolute rounded-full border transition-transform group-hover:scale-125"
                        style={{ left: -7, top: -7, width: 14, height: 14, borderColor: `${body.color}aa` }}
                    />
                    <span
                        className="absolute whitespace-nowrap text-[13px] font-medium text-white/85 group-hover:text-white"
                        style={{ left: 12, top: -8, textShadow: '0 0 4px #000, 0 0 8px #000' }}
                    >
                        {NAMES[body.id]?.[lang] ?? body.name}
                    </span>
                </div>
            </Html>
        </group>
    );
}

/* ------------------------------------------------------------------ */

type ClickFn = (e: ThreeEvent<MouseEvent>) => void;

const hover = {
    onPointerOver: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); document.body.style.cursor = 'pointer'; },
    onPointerOut: () => { document.body.style.cursor = 'auto'; },
};

function FallbackSphere({ body, onClick }: { body: CelestialBodyData; onClick: ClickFn }) {
    return (
        <mesh onClick={onClick} {...hover}>
            <sphereGeometry args={[body.radius, 128, 64]} />
            {body.id === 'sun'
                ? <meshBasicMaterial color="#ffd27a" toneMapped={false} />
                : <meshStandardMaterial color={body.color} roughness={1} metalness={0} />}
        </mesh>
    );
}

/** Same materials as the close view, so the two look alike when one takes over from the other */
function Surface({ body, onClick }: { body: CelestialBodyData; onClick: ClickFn }) {
    const gl = useThree(s => s.gl), ref = useRef<Mesh>(null), earth = body.id === 'earth', sun = body.id === 'sun', ring = body.ring?.textureUrl;
    const [a, b2, c] = useTexture(earth ? [body.textureUrl!, '/textures/earth_lights.png', '/textures/earth_clouds.png'] : [body.textureUrl!, ring ?? body.textureUrl!, body.textureUrl!]);
    const mat = useMemo(() => {
        [a, b2, c].forEach(t => asSRGB(t, gl.capabilities.getMaxAnisotropy()));
        return sun ? null : earth ? earthMaterial(a, b2, c) : planetMaterial(a, body, body.radius, ring ? b2 : null);
    }, [a, b2, c, gl, sun, earth, body, ring]);
    useFrame(() => { if (mat) mat.uniforms.sun.value.copy(getPositions(useAppStore.getState().time)[body.id]).negate().normalize(); });
    return (
        <mesh ref={ref} onClick={onClick} {...hover} name={`body-${body.id}`} material={mat ?? undefined}>
            <sphereGeometry args={[body.radius, 128, 64]} />
            {sun && <meshBasicMaterial map={a} toneMapped={false} color="#fff2dd" />}
        </mesh>
    );
}

function Air({ radius }: { radius: number }) {
    const mat = useMemo(airMaterial, []);
    useFrame(() => { mat.uniforms.sun.value.copy(getPositions(useAppStore.getState().time).earth).negate().normalize(); });
    return <mesh material={mat} renderOrder={1}><sphereGeometry args={[radius * 1.06, 64, 48]} /></mesh>;
}

function Atmosphere({ body }: { body: CelestialBodyData }) {
    const a = body.atmosphere!;
    const haloScale = 1 + a.thickness * 2;
    const rim = useMemo(() => createAtmosphereRim(a.color, a.strength), [a]);
    const halo = useMemo(() => createAtmosphereHalo(a.color, a.strength * 0.9, haloScale), [a, haloScale]);
    const flat = body.flattening ?? 1;
    return (
        <group scale={[1, flat, 1]}>
            <mesh material={rim} scale={1 + a.thickness * 0.2} renderOrder={1}>
                <sphereGeometry args={[body.radius, 96, 48]} />
            </mesh>
            <mesh material={halo} scale={haloScale} renderOrder={1}>
                <sphereGeometry args={[body.radius, 96, 48]} />
            </mesh>
        </group>
    );
}

/** Ring geometry with radial UVs, so a 1-D strip texture wraps correctly. */
function useRingGeometry(inner: number, outer: number, outerAtTop = false) {
    return useMemo(() => {
        const g = new RingGeometry(inner, outer, 256, 8);
        const pos = g.attributes.position;
        const uv = g.attributes.uv;
        const v = new Vector3();
        for (let i = 0; i < pos.count; i++) {
            v.fromBufferAttribute(pos, i);
            const t = (v.length() - inner) / (outer - inner);
            uv.setXY(i, t, outerAtTop ? t : 1 - t); // 1-D strip texture, top row = v 1
        }
        uv.needsUpdate = true;
        return g;
    }, [inner, outer, outerAtTop]);
}

function TexturedRing({ ring, body }: { ring: RingData; body: CelestialBodyData }) {
    const gl = useThree(s => s.gl), geo = useRingGeometry(ring.innerRadius, ring.outerRadius, ring.textureOuterAtTop), tex = useTexture(ring.textureUrl!);
    asSRGB(tex, gl.capabilities.getMaxAnisotropy());
    const mat = useMemo(() => ringMaterial(tex, ring.opacity ?? 1, body.radius), [tex, ring, body]);
    useFrame(() => { mat.uniforms.sun.value.copy(getPositions(useAppStore.getState().time)[body.id]).negate().normalize(); });
    return <mesh geometry={geo} material={mat} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2} />;
}

function PlainRing({ ring }: { ring: RingData }) {
    const geo = useRingGeometry(ring.innerRadius, ring.outerRadius);
    return (
        <mesh geometry={geo} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
            <meshBasicMaterial color={ring.color} side={DoubleSide} transparent opacity={ring.opacity ?? 0.2} depthWrite={false} />
        </mesh>
    );
}
