"use client";

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
    BackSide, BufferAttribute, BufferGeometry, CubeTexture, Matrix3, Mesh, Points, ShaderMaterial,
    PerspectiveCamera, Vector3,
} from 'three';
import { createStarMaterial } from '@/lib/shaders';
import { useAppStore } from '@/lib/store';
import { loadSky } from '@/lib/tex';
import { starTint, useStars } from '@/lib/stars';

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

/**
 * The 5,044 real stars brighter than magnitude 6 (Hipparcos), drawn on top of the photographic Milky Way (SkyBox).
 * The sphere follows the camera, so stars are always "at infinity".
 */
export function StarField() {
    const pointsRef = useRef<Points>(null);
    const gl = useThree(s => s.gl);
    const material = useMemo(() => createStarMaterial(), []);

    const stars = useStars();
    const geometry = useMemo(() => {
        const g = new BufferGeometry();
        if (!stars) return g;
        const n = stars.length, pos = new Float32Array(n * 3), size = new Float32Array(n), tint = new Float32Array(n * 3);
        stars.forEach((s, i) => {
            raDecToScene(s.ra, s.dec).multiplyScalar(RADIUS).toArray(pos, i * 3);
            const m = Math.min(1, Math.pow(10, -0.4 * (s.mag - 1)) ** 0.5);     // 1 at magnitude 1, falling with faintness
            size[i] = 1.6 + m * 4.4;
            starTint(s.bv).forEach((c, k) => { tint[i * 3 + k] = c * (0.36 + m * 1.0); });
        });
        g.setAttribute('position', new BufferAttribute(pos, 3));
        g.setAttribute('size', new BufferAttribute(size, 1));
        g.setAttribute('tint', new BufferAttribute(tint, 3));
        return g;
    }, [stars]);

    useFrame(({ camera }) => {
        material.uniforms.pixelRatio.value = gl.getPixelRatio();
        pointsRef.current?.position.copy(camera.position);
    });

    if (!stars) return null;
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

export function skyRotation() {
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
        return new ShaderMaterial({
            uniforms: { sky: { value: null as CubeTexture | null }, rot: { value: skyRotation() }, brightness: { value: 0.5 } },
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
                    // colour comes from brightness alone: the photo's own colour is stored in coarse blocks that showed up as green specks
                    col = l * mix(vec3(0.86, 0.94, 1.1), vec3(1.1, 1.0, 0.88), smoothstep(0.05, 0.45, l)) * pow(l, 0.95) * brightness * 0.95;
                    gl_FragColor = vec4(col, 1.0);
                    #include <colorspace_fragment>
                }
            `,
            side: BackSide,
            depthWrite: false,
            toneMapped: false,
        });
    }, []);

    useEffect(() => { let on = true; loadSky().then(t => { if (on) material.uniforms.sky.value = t; }).catch(() => { /* the stars are enough */ }); return () => { on = false; }; }, [material]);

    useFrame(({ camera }) => {
        if (meshRef.current) meshRef.current.visible = !!material.uniforms.sky.value;
        meshRef.current?.position.copy(camera.position);
        // A zoomed-in (telescope-like) view magnifies the photo; fade it so it doesn't turn to mush
        const fov = (camera as PerspectiveCamera).fov;
        const k = Math.min(1, Math.max(0, (fov - 5) / 30));
        material.uniforms.brightness.value = (useAppStore.getState().intro ? 0.26 : 0.5) * k * k * (3 - 2 * k); // smoothstep: off in telescope views
    });

    return (
        <mesh ref={meshRef} material={material} frustumCulled={false} renderOrder={-20}>
            <sphereGeometry args={[RADIUS * 1.2, 64, 32]} />
        </mesh>
    );
}
