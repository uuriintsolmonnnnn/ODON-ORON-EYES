import {
    AdditiveBlending, BackSide, CanvasTexture, Color, FrontSide, ShaderMaterial, SRGBColorSpace, Texture,
} from 'three';

/*
 * All custom shaders include the logarithmic depth-buffer chunks, because the
 * renderer uses logarithmicDepthBuffer to draw true-scale planets (km) and
 * whole orbits (billions of km) in the same scene.
 */

const ATMO_VERT = /* glsl */`
    #include <common>
    #include <logdepthbuf_pars_vertex>
    varying vec3 vN;
    varying vec3 vV;
    varying vec3 vL;
    void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        vec4 sunView = viewMatrix * vec4(0.0, 0.0, 0.0, 1.0); // Sun sits at the origin
        vL = normalize(sunView.xyz - mv.xyz);
        gl_Position = projectionMatrix * mv;
        #include <logdepthbuf_vertex>
    }
`;

const ATMO_RIM_FRAG = /* glsl */`
    #include <logdepthbuf_pars_fragment>
    uniform vec3 glowColor;
    uniform float strength;
    varying vec3 vN;
    varying vec3 vV;
    varying vec3 vL;
    void main() {
        #include <logdepthbuf_fragment>
        vec3 N = normalize(vN);
        float ndv = clamp(dot(N, normalize(vV)), 0.0, 1.0);
        float rim = pow(1.0 - ndv, 3.0);
        float lit = smoothstep(-0.25, 0.6, dot(N, normalize(vL)));
        float a = rim * lit * strength;
        gl_FragColor = vec4(glowColor, clamp(a, 0.0, 1.0));
    }
`;

const ATMO_HALO_FRAG = /* glsl */`
    #include <logdepthbuf_pars_fragment>
    uniform vec3 glowColor;
    uniform float strength;
    uniform float limbCos;
    varying vec3 vN;
    varying vec3 vV;
    varying vec3 vL;
    void main() {
        #include <logdepthbuf_fragment>
        vec3 N = normalize(vN);
        float g = clamp(-dot(N, normalize(vV)) / limbCos, 0.0, 1.0);
        float glow = pow(g, 2.2);
        float lit = smoothstep(-0.35, 0.5, dot(N, normalize(vL)));
        float a = glow * lit * strength;
        gl_FragColor = vec4(glowColor, clamp(a, 0.0, 1.0));
    }
`;

/** Thin bright rim drawn on a shell just above the surface (lit side only). */
export function createAtmosphereRim(color: string, strength: number) {
    return new ShaderMaterial({
        uniforms: { glowColor: { value: new Color(color) }, strength: { value: strength } },
        vertexShader: ATMO_VERT,
        fragmentShader: ATMO_RIM_FRAG,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: FrontSide,
    });
}

/** Soft halo outside the limb. `shellScale` = halo radius / planet radius. */
export function createAtmosphereHalo(color: string, strength: number, shellScale: number) {
    const limbCos = Math.sqrt(1 - 1 / (shellScale * shellScale));
    return new ShaderMaterial({
        uniforms: {
            glowColor: { value: new Color(color) },
            strength: { value: strength },
            limbCos: { value: limbCos },
        },
        vertexShader: ATMO_VERT,
        fragmentShader: ATMO_HALO_FRAG,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: BackSide,
    });
}

/* ---------------- Orbit line with a fading "trail" behind the planet --------------- */

export function createOrbitMaterial(color: string) {
    return new ShaderMaterial({
        uniforms: {
            color: { value: new Color(color) },
            current: { value: 0 },
            opacity: { value: 1 },
        },
        vertexShader: /* glsl */`
            #include <common>
            #include <logdepthbuf_pars_vertex>
            attribute float phase;
            varying float vPhase;
            void main() {
                vPhase = phase;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                #include <logdepthbuf_vertex>
            }
        `,
        fragmentShader: /* glsl */`
            #include <logdepthbuf_pars_fragment>
            uniform vec3 color;
            uniform float current;
            uniform float opacity;
            varying float vPhase;
            void main() {
                #include <logdepthbuf_fragment>
                float behind = fract(current - vPhase);
                float a = mix(0.95, 0.16, smoothstep(0.0, 0.9, behind));
                gl_FragColor = vec4(color, a * opacity);
            }
        `,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
    });
}

/* ---------------- Star field ---------------- */

export function createStarMaterial() {
    return new ShaderMaterial({
        uniforms: { pixelRatio: { value: 1 } },
        vertexShader: /* glsl */`
            #include <common>
            #include <logdepthbuf_pars_vertex>
            uniform float pixelRatio;
            attribute float size;
            attribute vec3 tint;
            varying vec3 vTint;
            void main() {
                vTint = tint;
                vec4 mv = modelViewMatrix * vec4(position, 1.0);
                gl_PointSize = size * pixelRatio;
                gl_Position = projectionMatrix * mv;
                #include <logdepthbuf_vertex>
            }
        `,
        fragmentShader: /* glsl */`
            #include <logdepthbuf_pars_fragment>
            varying vec3 vTint;
            void main() {
                #include <logdepthbuf_fragment>
                vec2 c = gl_PointCoord - 0.5;
                float d = length(c);
                float a = smoothstep(0.5, 0.0, d);
                a *= a;
                gl_FragColor = vec4(vTint, a);
            }
        `,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
    });
}

/* ---------------- Sun glow sprite texture ---------------- */

let glowTex: Texture | null = null;
export function getGlowTexture() {
    if (glowTex) return glowTex;
    const s = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = s;
    const ctx = canvas.getContext('2d')!;
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0.0, 'rgba(255,255,240,1)');
    g.addColorStop(0.12, 'rgba(255,240,200,0.9)');
    g.addColorStop(0.25, 'rgba(255,190,90,0.45)');
    g.addColorStop(0.5, 'rgba(255,140,40,0.12)');
    g.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    glowTex = new CanvasTexture(canvas);
    glowTex.colorSpace = SRGBColorSpace;
    return glowTex;
}
