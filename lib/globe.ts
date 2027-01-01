/**
 * How planets are drawn and where the close view stands.
 * The map and the close view share these, so nothing changes colour or jumps when one takes over from the other.
 */
import { AdditiveBlending, BackSide, Color, DoubleSide, ShaderMaterial, Texture, Vector3 } from 'three';
import { observer } from './satellites';
import { bodyMatrix, sunFrom, WORLDS } from './worlds';
import type { CelestialBodyData } from './data';

const VERT = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec2 vUv; varying vec3 vN; varying vec3 vP;
void main() { vUv = uv; vN = normalize(normalMatrix * normal); vec4 v = modelViewMatrix * vec4(position, 1.0); vP = v.xyz; gl_Position = projectionMatrix * v;
#include <logdepthbuf_vertex>
}`;
const HEAD = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec2 vUv; varying vec3 vN; varying vec3 vP; uniform vec3 sun;
`;

export function earthMaterial(day: Texture, night: Texture, clouds: Texture) {
    return new ShaderMaterial({
        uniforms: { day: { value: day }, night: { value: night }, clouds: { value: clouds }, sun: { value: new Vector3(1, 0, 0) } },
        vertexShader: VERT, toneMapped: false,
        fragmentShader: `${HEAD} uniform sampler2D day, night, clouds;
            void main() {
                #include <logdepthbuf_fragment>
                vec3 N = normalize(vN), V = normalize(-vP), S = normalize((viewMatrix * vec4(sun, 0.0)).xyz); float l = dot(N, S), lit = smoothstep(-0.1, 0.25, l);
                vec3 d = texture2D(day, vUv).rgb; float cl = texture2D(clouds, vUv).a;
                vec3 c = mix(d * 1.25, vec3(0.95), cl * 0.75) * (0.02 + 1.05 * lit * (0.35 + 0.65 * max(l, 0.0)));
                vec3 city = texture2D(night, vUv).rgb; c += city * smoothstep(0.022, 0.09, dot(city, vec3(0.3, 0.59, 0.11))) * vec3(1.0, 0.78, 0.5) * (1.0 - lit) * 1.5 + d * vec3(0.05, 0.07, 0.12) * (1.0 - lit) * mix(1.0, 0.16, smoothstep(0.3, 0.7, dot(d, vec3(0.3, 0.59, 0.11))));
                float rim = pow(1.0 - max(dot(N, V), 0.0), 3.5); c += vec3(0.28, 0.52, 1.0) * rim * (0.1 + 0.9 * smoothstep(-0.3, 0.5, l)) * 0.7;
                gl_FragColor = vec4(c, 1.0);
                #include <colorspace_fragment>
            }`,
    });
}

/** The thin blue air around Earth: draw it on a sphere of 1.06 radii */
export function airMaterial() {
    return new ShaderMaterial({
        uniforms: { sun: { value: new Vector3(1, 0, 0) } }, vertexShader: VERT, toneMapped: false,
        fragmentShader: `${HEAD} void main() {
            #include <logdepthbuf_fragment>
            vec3 N = normalize(vN), S = normalize((viewMatrix * vec4(sun, 0.0)).xyz);
            #ifdef FLIP_SIDED
            N = -N;
            #endif
            float g = pow(clamp(dot(-N, normalize(-vP)) * 2.1, 0.0, 1.0), 2.4); gl_FragColor = vec4(vec3(0.25, 0.5, 1.0) * g * smoothstep(-0.35, 0.5, dot(N, S)) * 0.75, 1.0); }`,
        side: BackSide, blending: AdditiveBlending, transparent: true, depthWrite: false,
    });
}

/** Every other planet and the Moon. `radius` is the radius of the sphere it is put on; rings throw their shadow. */
export function planetMaterial(map: Texture, b: CelestialBodyData, radius: number, ringMap?: Texture | null) {
    return new ShaderMaterial({
        uniforms: {
            map: { value: map }, sun: { value: new Vector3(1, 0, 0) }, air: { value: new Color(b.atmosphere?.color ?? '#000') }, k: { value: b.atmosphere ? 0.5 : 0 },
            ringMap: { value: ringMap ?? null }, ring: { value: new Vector3(b.ring && ringMap ? b.ring.innerRadius / b.radius : 0, b.ring ? b.ring.outerRadius / b.radius : 0, b.ring?.textureOuterAtTop ? 1 : 0) }, R: { value: radius },
        },
        vertexShader: VERT, toneMapped: false,
        fragmentShader: `${HEAD} uniform sampler2D map, ringMap; uniform vec3 air, ring; uniform float k, R; uniform mat4 modelViewMatrix;
            void main() {
                #include <logdepthbuf_fragment>
                vec3 N = normalize(vN), S = normalize((viewMatrix * vec4(sun, 0.0)).xyz); float l = dot(N, S), lit = smoothstep(-0.06, 0.18, l), sh = 1.0;
                if (ring.x > 0.0) {
                    vec3 C = (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, n = normalize((modelViewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); float s = length((modelViewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz) * R, den = dot(S, n);
                    if (abs(den) > 1e-4) { float t = dot(C - vP, n) / den; if (t > 0.0) { float q = (length(vP + S * t - C) / s - ring.x) / (ring.y - ring.x); if (q > 0.0 && q < 1.0) sh = 1.0 - 0.8 * texture2D(ringMap, vec2(0.5, ring.z > 0.5 ? q : 1.0 - q)).a; } }
                }
                vec3 c = texture2D(map, vUv).rgb * (0.045 + 1.15 * lit * sh * (0.3 + 0.7 * max(l, 0.0)));
                c += air * pow(1.0 - max(dot(N, normalize(-vP)), 0.0), 3.5) * smoothstep(-0.2, 0.5, l) * k; gl_FragColor = vec4(c, 1.0);
                #include <colorspace_fragment>
            }`,
    });
}

/** Rings, with the shadow of the planet across them */
export function ringMaterial(tex: Texture, opacity: number, radius: number) {
    return new ShaderMaterial({
        uniforms: { map: { value: tex }, sun: { value: new Vector3(1, 0, 0) }, opacity: { value: opacity }, R: { value: radius } },
        vertexShader: VERT, toneMapped: false, side: DoubleSide, transparent: true, depthWrite: false,
        fragmentShader: `${HEAD} uniform sampler2D map; uniform float opacity, R; uniform mat4 modelViewMatrix;
            void main() {
                #include <logdepthbuf_fragment>
                vec3 C = (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, S = normalize((viewMatrix * vec4(sun, 0.0)).xyz), o = vP - C; float s = length((modelViewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz) * R, b = dot(o, S), h = length(o - S * b) / s;
                vec4 t = texture2D(map, vUv); float sh = b < 0.0 ? smoothstep(0.93, 0.985, h) : 1.0;
                gl_FragColor = vec4(t.rgb * vec3(0.69, 0.645, 0.565) * mix(0.05, 1.0, sh), t.a * opacity);
                #include <colorspace_fragment>
            }`,
    });
}

/* ---------- where the close view stands ---------- */

export const ECLIPTIC = 23.4392911 * Math.PI / 180;
const ce = Math.cos(ECLIPTIC), se = Math.sin(ECLIPTIC);
/** The map's upright, in the axes of the close view. Both views stand upright the same way. */
export const UPRIGHT: [number, number, number] = [0, ce, se];
/** map axes (plane of the planets level) → axes of the close view (celestial equator level), and back */
export const toClose = (p: Vector3, out = new Vector3()) => { const { x, y, z } = p; return out.set(x, -z * se + y * ce, z * ce + y * se); };
export const toMap = (p: Vector3, out = new Vector3()) => { const { x, y, z } = p; return out.set(x, y * ce + z * se, -y * se + z * ce); };

/** Camera position in planet radii, in the axes of the close view */
export function homeView(id: string, when: Date, narrow: boolean) {
    const w = WORLDS[id], p = new Vector3();
    if (!w) return p.copy(observer(when).normalize()).add(new Vector3(0, 0.1, 0)).setLength(narrow ? 6.3 : 4.3);
    // from the sunny side, a little above the plane of the moons
    const q = sunFrom(id, when), up = new Vector3().setFromMatrixColumn(bodyMatrix(w, when), 1), side = new Vector3().crossVectors(up, q).normalize();
    return p.copy(q).multiplyScalar(0.75).addScaledVector(side, 0.6).addScaledVector(up, 0.42).setLength(Math.max(3.9, w.view * 0.41) * (narrow ? 1.5 : 1));
}
