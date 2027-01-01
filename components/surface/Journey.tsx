"use client";

import { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { BackSide, Color, DoubleSide, MathUtils, Matrix4, PerspectiveCamera, Quaternion, ShaderMaterial, SRGBColorSpace, Texture, Vector3 } from 'three';
import { SurfaceSite } from '@/lib/surface';
import { DEEP, DEEP_S, deepAt, DeepPoint, TripPoint, tripAt, TRIPS, TRIP_S } from '@/lib/journey';
import { Diamonds } from './Phenomena';
import { NOISE } from './shaders';
import type { SurfaceControls } from './SurfaceScene';

export interface TripControls extends SurfaceControls {
    onTrip?: (q: TripPoint, t: number, shake: [number, number]) => void;
    onTripEnd?: () => void;
    onDeep?: (q: DeepPoint, k: number) => void;
    onDeepEnd?: () => void;
    leap?: () => void;
}

const N3 = /* glsl */`${NOISE}
float h31(vec3 p){ p = fract(p*vec3(0.1031,0.1030,0.0973)); p += dot(p, p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
    return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float f3(vec3 p){ return n3(p)*0.5 + n3(p*2.1+3.0)*0.27 + n3(p*4.3+7.0)*0.15 + n3(p*8.9+1.0)*0.08; }
`;

/* ---- The planet: real map from afar, extra modelled detail close up, air in front ---- */
const PLANET_V = /* glsl */`varying vec2 u; varying vec3 vP; void main(){ u=uv; vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;
const PLANET_F = /* glsl */`
varying vec2 u; varying vec3 vP;
uniform sampler2D map; uniform sampler2D clouds; uniform float hasClouds; uniform float giant; uniform float rocky; uniform vec3 tone; uniform float sat; uniform vec3 cl; uniform vec3 ch; uniform float close; uniform float calm;
uniform vec3 sunDir; uniform vec3 air; uniform float thick; uniform float Hs; uniform float altR; uniform float R; uniform float time;
${N3}
float f2(vec3 p){ return n3(p)*0.58 + n3(p*2.2+3.0)*0.28 + n3(p*4.7+7.0)*0.14; }
float crater(vec2 p, float dens){
    vec2 i=floor(p), f=fract(p); float h=0.0;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); float k=h21(i+g); if(k>dens) continue;
        vec2 o=vec2(fract(k*917.0),fract(k*3571.0))*0.7+0.15; float R=0.12+0.36*fract(k*77.7)*fract(k*77.7), d=length(g+o-f)/R; if(d>1.9) continue;
        h += R*(d<1.0 ? -0.8+1.15*d*d : 0.35*exp(-(d-1.0)*4.5)); }
    return h;
}
// relief / cloud texture that appears as you come closer: each scale fades in when it becomes visible
float field(vec3 p){
    float s = 0.0, d = length(cameraPosition - vP), k = 1.0;
    vec2 m = vec2(u.x*6.2832, u.y*3.1416);
    for (int i=0;i<5;i++){
        float fr = 14.0*pow(4.6, float(i)), a = smoothstep(150.0/fr, 40.0/fr, d);
        if (a > 0.0) {
            float x;
            if (giant > 0.5) { vec3 q = p*vec3(0.4,1.0,0.4)*fr; x = f2(q + (f2(q*0.45+9.0)-0.5)*3.2) - 0.5; x *= 1.5; }
            else { x = f2(p*fr) - 0.5; if (rocky > 0.0) x = x*0.75 + rocky*crater(m*fr*0.33, 0.55)*1.5; }
            s += a*x*k;
        }
        k *= 0.8;
    }
    return s;
}
void main(){
    vec3 n = normalize(vP), v = normalize(cameraPosition - vP);
    vec3 c = pow(texture2D(map, u).rgb, vec3(2.2)); c = mix(vec3(dot(c, vec3(0.3,0.6,0.1))), c, sat)*tone;
    float h0 = field(vP)*mix(calm, 1.0, smoothstep(0.05, 0.004, altR)); // from afar most giants look smooth
    // slope of the detail from screen-space derivatives
    vec3 px = dFdx(vP), py = dFdy(vP), r1 = cross(py, n), r2 = cross(n, px); float det = dot(px, r1);
    float amp = (giant > 0.5 ? 0.075 : rocky > 0.0 ? 0.11 : 0.05)*clamp(altR, 0.0004, 0.09);
    vec3 grad = sign(det)*(dFdx(h0)*r1 + dFdy(h0)*r2)*amp;
    vec3 nn = normalize(abs(det)*n - clamp(grad, -1.6*abs(det), 1.6*abs(det)));
    c = mix(c, mix(cl*0.45, ch*0.62, smoothstep(-0.45, 0.5, h0)), close*smoothstep(0.03, 0.0015, altR)*0.85); // the same clouds you are about to fall into
    c *= clamp(1.0 + h0*(giant > 0.5 ? 1.25 : 0.7), 0.25, 2.0);
    if (hasClouds > 0.5) {
        vec4 k = texture2D(clouds, u); float q = k.a*k.r;
        q = clamp(q*(1.0+h0*1.6) + smoothstep(0.12,0.45,h0)*0.25*smoothstep(0.1,0.0,altR), 0.0, 1.0);
        c = mix(c, vec3(0.92), q);
    }
    float l = max(0.0, dot(nn, sunDir)), day = smoothstep(-0.05, 0.25, dot(n, sunDir));
    vec3 col = c*(l*1.9 + 0.01 + 0.14*day*step(0.001,thick));
    if (thick > 0.0) {
        float mu = max(dot(n, v), 0.0);
        float mass = thick*0.16*(1.0-exp(-altR/Hs))/(mu + 0.055);
        col = mix(col, air*day*1.05, 1.0-exp(-mass));
    }
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}`;

/* ---- Space, stars, the Sun and the glowing edge of the air, for a viewer at any height ---- */
const SPACE_V = /* glsl */`varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.0); gl_Position=p.xyww; }`;
const SPACE_F = /* glsl */`
varying vec3 d; uniform vec3 P; uniform vec3 sunDir; uniform vec3 air; uniform float thick; uniform float Hs; uniform float sunRad; uniform float haze; uniform vec3 hazeCol;
${N3}
void main(){
    vec3 r = normalize(d); vec3 c = vec3(0.0);
    vec3 g = r*170.0, i = floor(g); float k = h31(i);
    if (k > 0.988) { vec3 o = vec3(h31(i+3.0),h31(i+5.0),h31(i+9.0))*0.6+0.2; float m = smoothstep(0.24, 0.0, length(fract(g)-o)); float q = h31(i+17.0); c += m*(0.25+1.8*q*q*q*q)*mix(vec3(0.7,0.82,1.0), vec3(1.0,0.86,0.7), h31(i+23.0)); }
    float band = exp(-pow(dot(r, normalize(vec3(0.35,0.8,-0.45)))*3.6, 2.0)); c += band*(0.006 + 0.026*pow(f3(r*7.0), 2.5))*vec3(0.8,0.85,1.0);
    if (thick > 0.0) {
        float along = dot(P, r), b = along < 0.0 ? length(P - along*r) : length(P);
        float dens = exp(-max(0.0, b-1.0)/Hs);
        vec3 near = normalize(along < 0.0 ? P - along*r : P);
        float day = smoothstep(-0.15, 0.3, dot(near, sunDir));
        float path = 1.35*(1.0 - tanh(1.15*along/sqrt(2.0*Hs))) + 0.28;   // how much air the line of sight crosses
        float a = (1.0-exp(-dens*thick*path))*day;
        c = c*(1.0-a) + air*a*1.15;
    }
    float ang = acos(clamp(dot(r, sunDir), -1.0, 1.0));
    c += vec3(1.0,0.95,0.85)*(exp(-max(0.0,ang-sunRad)*60.0)*0.7 + exp(-ang*9.0)*0.09);
    c = mix(c, vec3(16.0), smoothstep(sunRad*1.05+0.0004, sunRad*0.95, ang));
    c = mix(c, hazeCol, haze);
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}`;

/* ---- Plasma streaming past the window, and the haze that swallows the view ---- */
const FX_V = /* glsl */`varying vec2 q; void main(){ q=position.xy; gl_Position=vec4(position.xy, 0.0, 1.0); }`;
const FX_F = /* glsl */`
varying vec2 q; uniform float heat; uniform float time; uniform float aspect; uniform vec3 tint; uniform float haze; uniform vec3 hazeCol; uniform float dust;
${NOISE}
void main(){
    vec2 p = vec2(q.x*aspect, q.y + 0.62); float r = length(p), a = atan(p.y, p.x);
    float s = 0.0, lr = log(r + 0.08);
    s += vn(vec2(a*9.0 + 40.0, lr*2.2 - time*7.0)) * vn(vec2(a*31.0 + 90.0, lr*1.1 - time*11.0));
    s += 0.8*pow(vn(vec2(a*74.0 + 200.0, lr*0.7 - time*15.0)), 5.0);
    float core = exp(-r*0.9), edge = smoothstep(0.1, 1.9, r);
    float f = heat*(0.5*core + s*(0.6 + 0.85*edge) + 0.14*vn(vec2(time*17.0, 1.0)));
    vec3 c = mix(tint*vec3(1.0,0.55,0.5), tint, smoothstep(0.1,0.5,f)); c = mix(c, vec3(1.0,0.97,0.9), smoothstep(0.55, 1.15, f));
    float al = clamp(f*1.25, 0.0, 0.97);
    float streak = dust*pow(vn(vec2(a*58.0+300.0, lr*0.5 - time*9.0)), 7.0)*edge;
    c = mix(c, hazeCol, step(al, streak)); al = max(al, streak);
    c = mix(c, hazeCol, haze); al = mix(al, 1.0, haze);
    gl_FragColor = vec4(c, al);
    #include <colorspace_fragment>
}`;

const airCol = (site: SurfaceSite) => new Color(site.sky.horizon).lerp(new Color(site.sky.zenith), site.id === 'earth' ? 0.5 : 0.22);
const cleanMap = (t: Texture) => { t.anisotropy = 8; };

function Planet({ site, sun, U }: { site: SurfaceSite; sun: Vector3; U: Record<string, { value: number }> }) {
    const T = TRIPS[site.id];
    const files = ['/textures/' + T.tex, ...(site.id === 'earth' ? ['/textures/earth_clouds.png'] : [])];
    const tex = useTexture(files);
    const mat = useMemo(() => {
        tex.forEach(cleanMap);
        return new ShaderMaterial({
            vertexShader: PLANET_V, fragmentShader: PLANET_F,
            uniforms: {
                ...U, map: { value: tex[0] }, clouds: { value: tex[1] ?? tex[0] }, hasClouds: { value: tex[1] ? 1 : 0 },
                rocky: { value: T.air ? (site.id === 'mars' ? 0.45 : 0) : 1 }, tone: { value: site.id === 'mars' ? new Color().setRGB(0.5, 0.42, 0.27) : new Color(1, 1, 1) }, sat: { value: site.id === 'mars' ? 0.85 : 1 },
                calm: { value: ({ jupiter: 0.75, venus: 0.4, saturn: 0.32, uranus: 0.16, neptune: 0.4 } as Record<string, number>)[site.id] ?? 1 },
                close: { value: site.kind === 'clouds' ? 1 : 0 }, cl: { value: new Color(site.clouds?.low ?? '#888') }, ch: { value: new Color(site.clouds?.high ?? '#888') },
                giant: { value: site.kind === 'clouds' || site.id === 'venus' ? 1 : 0 }, sunDir: { value: sun },
                air: { value: airCol(site) }, thick: { value: T.air?.thick ?? 0 }, R: { value: T.R },
            },
        });
    }, [tex, site, sun, T, U]);
    useEffect(() => () => mat.dispose(), [mat]);
    return <mesh material={mat} rotation={[0, 0, 0]}><sphereGeometry args={[1, 320, 160]} /></mesh>;
}

function Rings() {
    const tex = useTexture('/textures/saturn_rings.png');
    tex.colorSpace = SRGBColorSpace;
    const mat = useMemo(() => new ShaderMaterial({
        transparent: true, side: DoubleSide, depthWrite: false, uniforms: { map: { value: tex } },
        vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: `varying vec3 p; uniform sampler2D map; void main(){ float k=(length(p.xy)-1.11)/1.16; if(k<0.0||k>1.0) discard; vec4 c=texture2D(map, vec2(0.5,1.0-k)); gl_FragColor=vec4(c.rgb*1.3, c.a);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
        }`,
    }), [tex]);
    return <mesh material={mat} rotation={[Math.PI / 2, 0, 0]}><ringGeometry args={[1.11, 2.27, 256, 1]} /></mesh>;
}

export function Journey({ site, ctl }: { site: SurfaceSite; ctl: TripControls }) {
    const T = TRIPS[site.id];
    const camera = useThree(s => s.camera) as PerspectiveCamera;
    const size = useThree(s => s.size);
    const sun = useMemo(() => new Vector3(-0.5, 0.34, 0.8).normalize(), []);
    const U = useMemo(() => ({ altR: { value: 44 }, Hs: { value: Math.max(0.0032, (T.air ? T.air.H * 1.5 : 1) / T.R) }, time: { value: 0 } }), [T]);
    const space = useMemo(() => new ShaderMaterial({
        side: BackSide, depthWrite: false, depthTest: false, vertexShader: SPACE_V, fragmentShader: SPACE_F,
        uniforms: {
            P: { value: new Vector3() }, sunDir: { value: sun }, air: { value: airCol(site) }, thick: { value: T.air?.thick ?? 0 }, Hs: U.Hs,
            sunRad: { value: MathUtils.degToRad(0.2666 / site.au) }, haze: { value: 0 }, hazeCol: { value: new Color(site.sky.horizon) },
        },
    }), [site, sun, T, U]);
    const fx = useMemo(() => new ShaderMaterial({
        transparent: true, depthTest: false, depthWrite: false, vertexShader: FX_V, fragmentShader: FX_F,
        uniforms: { heat: { value: 0 }, time: U.time, aspect: { value: 1.6 }, tint: { value: new Color(T.air?.plasma ?? '#ffffff') }, haze: { value: 0 }, hazeCol: { value: new Color(site.sky.horizon) }, dust: { value: 0 } },
    }), [site, T, U]);
    // ?at=20 starts the flight 20 seconds in (handy for checking one moment)
    const s = useRef({ t: Number(new URLSearchParams(window.location.search).get('at')) || 0, dt: 1 / 60, frames: 0, yaw: 0, pitch: 0, toYaw: 0, toPitch: 0, done: false }).current;
    const V = useMemo(() => ({ P: new Vector3(), up: new Vector3(), fwd: new Vector3(), m: new Matrix4(), a: new Quaternion(), b: new Quaternion(), q: new Quaternion(), o: new Vector3(), Y: new Vector3(0, 1, 0), X: new Vector3(1, 0, 0) }), []);

    useEffect(() => {
        const { near, far } = camera;
        camera.near = 0.00025; camera.far = 200; camera.updateProjectionMatrix();
        return () => { camera.near = near; camera.far = far; camera.updateProjectionMatrix(); space.dispose(); fx.dispose(); };
    }, [camera, space, fx]);

    useFrame((_, raw) => {
        if (s.frames < 4) { s.frames++; if (s.frames === 4) ctl.onReady?.(); raw = 0; }
        s.dt += (Math.min(raw, 0.1) - s.dt) * 0.25;
        const dt = raw === 0 ? 0 : s.dt, e = 1 - Math.exp(-10 * dt);
        s.t += dt; U.time.value += dt;
        const q = tripAt(T, s.t), altR = q.alt / T.R, r = 1 + altR;
        U.altR.value = altR;

        // Fly in toward the day side, then level out along the horizon
        const th = -0.62 + 0.62 * MathUtils.smoothstep(s.t, 0, TRIP_S) + s.t * 0.0016, lat = site.id === 'saturn' ? 0.2 + 0.12 * MathUtils.smoothstep(s.t, 0, 15) : 0.16;
        V.up.set(Math.sin(th) * Math.cos(lat), Math.sin(lat), Math.cos(th) * Math.cos(lat));
        V.P.copy(V.up).multiplyScalar(r);
        V.a.setFromRotationMatrix(V.m.lookAt(V.P, V.o, V.Y));
        V.fwd.set(Math.cos(th), 0, -Math.sin(th));
        const horizon = Math.acos(1 / r);
        V.fwd.multiplyScalar(Math.cos(horizon + 0.13)).addScaledVector(V.up, -Math.sin(horizon + 0.13));
        V.b.setFromRotationMatrix(V.m.lookAt(V.o, V.fwd, V.up));
        V.a.slerp(V.b, 1 - MathUtils.smoothstep(Math.log(altR), Math.log(0.03), Math.log(1.6)));

        V.a.multiply(V.q.setFromAxisAngle(V.X, -0.13 * MathUtils.smoothstep(altR, 0.4, 6))); // keep it clear of the messages
        // Looking around inside the cabin
        s.toYaw = MathUtils.clamp(s.toYaw - ctl.dx, -0.55, 0.55); ctl.dx = 0;
        s.toPitch = MathUtils.clamp(s.toPitch - ctl.dy, -0.35, 0.35); ctl.dy = 0;
        s.yaw += (s.toYaw - s.yaw) * e; s.pitch += (s.toPitch - s.pitch) * e;

        const burn = T.air ? 0 : MathUtils.smoothstep(T.top - q.alt, 0, T.top * 0.25);
        const rough = 0.0008 + q.heat * 0.0085 + burn * 0.0016, t = U.time.value;
        const sx = rough * (Math.sin(t * 31) + 0.6 * Math.sin(t * 53 + 1)), sy = rough * (Math.sin(t * 37 + 2) + 0.6 * Math.sin(t * 61));
        camera.position.copy(V.P);
        camera.quaternion.copy(V.a)
            .multiply(V.q.setFromAxisAngle(V.Y, s.yaw + sx)).multiply(V.q.setFromAxisAngle(V.X, s.pitch + sy));

        space.uniforms.P.value.copy(V.P);
        fx.uniforms.heat.value = q.heat;
        fx.uniforms.aspect.value = size.width / size.height;
        // Rocky worlds: the view dissolves into the lower air just before the hand-over
        const last = MathUtils.smoothstep(s.t, TRIP_S - 2.2, TRIP_S);
        const vClouds = site.id === 'venus' ? 0.96 * MathUtils.smoothstep(76 - q.alt, 0, 14) : 0;
        fx.uniforms.haze.value = T.air && site.kind === 'rock' ? Math.max(last, vClouds) : 0;
        fx.uniforms.dust.value = T.air ? 0.5 * MathUtils.smoothstep(T.air.peak * 1.2 - q.alt, 0, T.air.peak) * (1 - last) : 0;

        ctl.onTrip?.(q, s.t, [sx - s.yaw * 0.35, sy + s.pitch * 0.35]);
        if (!s.done && s.t >= TRIP_S + (site.kind === 'clouds' ? 9 : 0)) { s.done = true; ctl.onTripEnd?.(); }
    }, -1);

    return (
        <>
            <mesh material={space} frustumCulled={false} renderOrder={-10}><sphereGeometry args={[1, 48, 32]} /></mesh>
            <Suspense fallback={null}>
                <Planet site={site} sun={sun} U={U} />
                {site.id === 'saturn' && <Rings />}
            </Suspense>
            <mesh material={fx} frustumCulled={false} renderOrder={10}><planeGeometry args={[2, 2]} /></mesh>
        </>
    );
}

/* ---------------- Below everything we have measured ---------------- */

const DEEP_F = /* glsl */`
varying vec2 q; uniform float k; uniform float time; uniform float aspect; uniform vec3 hot; uniform vec3 white; uniform float ice; uniform vec2 look;
${NOISE}
void main(){
    vec2 p = vec2(q.x*aspect, q.y)*0.9 + look; float r = length(p - vec2(0.0,-0.25)), a = atan(p.y+0.25, p.x);
    // tunnel-like flow of glowing fluid rushing past
    float z = 0.55/(r+0.13) + time*(0.75 - 0.35*k);
    vec2 w = vec2(cos(a), sin(a))*1.6;
    float n = fb(w*1.3 + vec2(z*0.9, -z*0.6) + 20.0), m = fb(w*2.7 - vec2(z*1.7, z*0.8) + n*2.2 + 50.0);
    float f = n*0.55 + m*0.65;
    float calm = 1.0 - ice*0.72*(1.0 - smoothstep(0.86, 0.97, k));       // stay dark enough for the diamonds to shine
    float lum = smoothstep(0.03, 0.95, k)*calm;
    vec3 dark = mix(vec3(0.012,0.01,0.02), hot*0.05, lum);
    vec3 c = mix(dark, hot*hot, smoothstep(0.42, 0.86, f)*smoothstep(0.1, 0.45, k));
    c = mix(c, white, pow(smoothstep(0.55, 1.0, f + 0.34*lum), 2.0)*smoothstep(0.42, 1.0, k)*calm);
    // metallic sheen (gas giants) between 0.5 and 0.85
    float metal = (1.0-ice)*smoothstep(0.5, 0.6, k)*(1.0-smoothstep(0.86, 0.98, k));
    c += metal*vec3(0.95,0.9,0.86)*pow(max(0.0, sin(f*26.0 + z*1.5)), 9.0)*0.42;
    // helium rain (gas giants): pale drops sliding down through the metal
    float hel = (1.0-ice)*smoothstep(0.42, 0.5, k)*(1.0-smoothstep(0.72, 0.84, k));
    if (hel > 0.0) for (int i=0;i<3;i++){ float s=6.0+float(i)*5.0; vec2 g=vec2(p.x*s, p.y*s*0.42 + time*(1.5+float(i)*0.7)); g.y += h21(vec2(floor(g.x), float(i)))*7.0; vec2 id=floor(g), fr=fract(g)-0.5; float h=h21(id+float(i)*17.0); if(h>0.62){ float w=0.10+0.10*h, d=length(vec2(fr.x/w, fr.y/(0.34 - 0.12*fr.y))); c += hel*vec3(1.0,0.86,0.62)*(smoothstep(1.0,0.55,d)*0.20 + smoothstep(0.35,0.0,length(vec2(fr.x/w+0.3, fr.y/0.3-0.3)))*0.7); } }
    // diamond rain (ice giants)
    float dia = ice*smoothstep(0.47, 0.56, k)*(1.0-smoothstep(0.88, 0.97, k));
    if (dia > 0.0) for (int i=0;i<3;i++){ float s=7.0+float(i)*6.0; vec2 g=vec2(p.x*s, p.y*s + time*(5.0+float(i)*2.0)); g.x += floor(g.y)*0.37; vec2 id=floor(g), fr=fract(g)-0.5; float h=h21(id+float(i)*31.0); fr += (vec2(h21(id+3.7), h21(id+8.3))-0.5)*0.62; if(h>0.94){ float d=abs(fr.x)*1.5+abs(fr.y); c += dia*0.5*vec3(0.85,0.96,1.0)*(smoothstep(0.2,0.03,d)*(0.5+0.9*abs(sin(time*9.0+h*90.0)))); } }
    c *= 0.75 + 0.5*exp(-r*1.4)*lum + 0.25;
    c = mix(c, white*1.4, smoothstep(0.965, 1.0, k));
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}`;

export function DeepDive({ site, ctl, from = 0 }: { site: SurfaceSite; ctl: TripControls; from?: number }) {
    const D = DEEP[site.id];
    const size = useThree(s => s.size);
    const mat = useMemo(() => new ShaderMaterial({
        depthTest: false, depthWrite: false, vertexShader: FX_V, fragmentShader: DEEP_F,
        uniforms: { k: { value: 0 }, time: { value: 0 }, aspect: { value: 1.6 }, hot: { value: new Color(D.glow[0]) }, white: { value: new Color(D.glow[1]) }, ice: { value: site.id === 'uranus' || site.id === 'neptune' ? 1 : 0 }, look: { value: { x: 0, y: 0 } } },
    }), [D, site]);
    const s = useRef({ t: from * DEEP_S, frames: 0, done: false }).current, camera = useThree(x => x.camera);
    const ice = site.id === 'uranus' || site.id === 'neptune';
    useEffect(() => { camera.position.set(0, 0, 0); camera.rotation.set(0, 0, 0); }, [camera]);
    useEffect(() => () => mat.dispose(), [mat]);
    useFrame((_, raw) => {
        if (s.frames < 4) { s.frames++; if (s.frames === 4) ctl.onReady?.(); raw = 0; }
        const now = s.t / DEEP_S;                                             // linger in the diamond or helium rain
        s.t += Math.min(raw, 0.1) * (now > 0.44 && now < 0.84 ? 0.42 : 1);
        const k = Math.min(1, s.t / DEEP_S); deepK.value = k; const u = mat.uniforms, l = u.look.value;
        u.k.value = k; u.time.value += Math.min(raw, 0.1); u.aspect.value = size.width / size.height;
        l.x = MathUtils.clamp(l.x + ctl.dx * 0.8, -0.7, 0.7) + 0.0006 * Math.sin(s.t * 23); l.y = MathUtils.clamp(l.y - ctl.dy * 0.8, -0.5, 0.5) + 0.0006 * Math.sin(s.t * 29); ctl.dx = 0; ctl.dy = 0;
        ctl.onDeep?.(deepAt(D, k), k);
        if (!s.done && k >= 1) { s.done = true; ctl.onDeepEnd?.(); }
    }, -1);
    return <><mesh material={mat} frustumCulled={false} renderOrder={-5}><planeGeometry args={[2, 2]} /></mesh>{ice && <Diamonds k={deepK} />}</>;
}
const deepK = { value: 0 };
