"use client";

import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
    BackSide, BufferAttribute, BufferGeometry, CubeTextureLoader, Matrix3, Mesh, Points, ShaderMaterial,
    PerspectiveCamera, SRGBColorSpace, Vector3,
} from 'three';
import { createStarMaterial } from '@/lib/shaders';

const D2R = Math.PI / 180;
const RADIUS = 2e5;
const OBLIQUITY = 23.4393 * D2R;

/** Equatorial RA/Dec (deg) → scene direction (ecliptic Z-up mapped to Three Y-up) */
export function raDecToScene(raDeg: number, decDeg: number) {
    const ra = raDeg * D2R, dec = decDeg * D2R;
    const x = Math.cos(dec) * Math.cos(ra);
    const y = Math.cos(dec) * Math.sin(ra);
    const z = Math.sin(dec);
    const ye = y * Math.cos(OBLIQUITY) + z * Math.sin(OBLIQUITY);
    const ze = -y * Math.sin(OBLIQUITY) + z * Math.cos(OBLIQUITY);
    return new Vector3(x, ze, -ye).normalize();
}

function rng(seed: number) {
    return () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
    };
}

const STAR_TINTS: [number, number, number][] = [
    [0.66, 0.76, 1.0],   // hot blue-white
    [0.85, 0.9, 1.0],
    [1.0, 1.0, 1.0],
    [1.0, 0.95, 0.85],   // sun-like
    [1.0, 0.82, 0.62],   // orange
    [1.0, 0.7, 0.5],     // red giant
];

/**
 * Crisp bright stars drawn on top of the photographic Milky Way (SkyBox).
 * The sphere follows the camera, so stars are always "at infinity".
 */
export function StarField() {
    const pointsRef = useRef<Points>(null);
    const gl = useThree(s => s.gl);
    const material = useMemo(() => createStarMaterial(), []);

    const geometry = useMemo(() => {
        const rand = rng(1337);

        const pos: number[] = [], size: number[] = [], tint: number[] = [];
        const push = (dir: Vector3, s: number, c: [number, number, number], b: number) => {
            pos.push(dir.x * RADIUS, dir.y * RADIUS, dir.z * RADIUS);
            size.push(s);
            tint.push(c[0] * b, c[1] * b, c[2] * b);
        };
        // 1. Field stars (uniform), with a magnitude-like power law
        for (let i = 0; i < 3500; i++) {
            const z = rand() * 2 - 1, t = rand() * Math.PI * 2, r = Math.sqrt(1 - z * z);
            const dir = new Vector3(r * Math.cos(t), z, r * Math.sin(t));
            const m = Math.pow(rand(), 7);              // most stars faint, few bright
            const c = STAR_TINTS[Math.floor(rand() * STAR_TINTS.length)];
            push(dir, 1.2 + m * 4.0, c, 0.22 + m * 1.0);
        }

        const g = new BufferGeometry();
        g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
        g.setAttribute('size', new BufferAttribute(new Float32Array(size), 1));
        g.setAttribute('tint', new BufferAttribute(new Float32Array(tint), 3));
        return g;
    }, []);

    useFrame(({ camera }) => {
        material.uniforms.pixelRatio.value = gl.getPixelRatio();
        pointsRef.current?.position.copy(camera.position);
    });

    return <points ref={pointsRef} geometry={geometry} material={material} frustumCulled={false} renderOrder={-10} />;
}

/* ------------------------------------------------------------------ */
/* Photographic Milky Way, rotated to its true place in the sky        */
/* ------------------------------------------------------------------ */

/**
 * Galactic basis measured in the cube-map's own frame (galactic centre,
 * l = 90°, north galactic pole) — found by fitting the band and locating the
 * Galactic Centre and the Large Magellanic Cloud in the images.
 */
const CUBE_BASIS = [
    [0.59332, 0.79338, 0.13607],
    [0.08519, 0.1062, -0.99069],
    [-0.80045, 0.59939, -0.00458],
];

function skyRotation() {
    const pole = raDecToScene(192.85948, 27.12825);
    const gc0 = raDecToScene(266.405, -28.936);
    const gc = gc0.sub(pole.clone().multiplyScalar(gc0.dot(pole))).normalize();
    const e2 = new Vector3().crossVectors(pole, gc).normalize();
    const real = [gc, e2, pole];
    // scene → cube: c = Σ_k cube_k (real_k · v)
    const m = new Matrix3();
    const e = m.elements; // column-major
    for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 3; col++) {
            let v = 0;
            for (let k = 0; k < 3; k++) v += CUBE_BASIS[k][row] * real[k].getComponent(col);
            e[col * 3 + row] = v;
        }
    }
    return m;
}

export function SkyBox() {
    const meshRef = useRef<Mesh>(null);
    const material = useMemo(() => {
        const tex = new CubeTextureLoader().setPath('/textures/milkyway/')
            .load(['px.jpg', 'nx.jpg', 'py.jpg', 'ny.jpg', 'pz.jpg', 'nz.jpg']);
        tex.colorSpace = SRGBColorSpace;
        return new ShaderMaterial({
            uniforms: { sky: { value: tex }, rot: { value: skyRotation() }, brightness: { value: 0.9 } },
            vertexShader: /* glsl */`
                #include <common>
                #include <logdepthbuf_pars_vertex>
                varying vec3 vDir;
                void main() {
                    vDir = position;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                    #include <logdepthbuf_vertex>
                }
            `,
            fragmentShader: /* glsl */`
                #include <logdepthbuf_pars_fragment>
                uniform samplerCube sky;
                uniform mat3 rot;
                uniform float brightness;
                varying vec3 vDir;
                void main() {
                    #include <logdepthbuf_fragment>
                    vec3 c = rot * normalize(vDir);
                    vec3 col = textureCube(sky, vec3(-c.x, c.y, c.z)).rgb;
                    // crush the faint noise floor, keep the Milky Way band and bright stars
                    // (by luminance: raising each channel separately turned the haze a harsh blue)
                    float l = dot(col, vec3(0.3, 0.59, 0.11));
                    col = mix(vec3(l), col, 0.42) * vec3(1.06, 1.0, 0.95) * pow(l, 0.95) * brightness * 0.95;
                    gl_FragColor = vec4(col, 1.0);
                    #include <colorspace_fragment>
                }
            `,
            side: BackSide,
            depthWrite: false,
            toneMapped: false,
        });
    }, []);

    useFrame(({ camera }) => {
        meshRef.current?.position.copy(camera.position);
        // A zoomed-in (telescope-like) view magnifies the photo; fade it so it doesn't turn to mush
        const fov = (camera as PerspectiveCamera).fov;
        const k = Math.min(1, Math.max(0, (fov - 5) / 30));
        material.uniforms.brightness.value = 0.9 * k * k * (3 - 2 * k); // smoothstep: off in telescope views
    });

    return (
        <mesh ref={meshRef} material={material} frustumCulled={false} renderOrder={-20}>
            <sphereGeometry args={[RADIUS * 1.2, 64, 32]} />
        </mesh>
    );
}
