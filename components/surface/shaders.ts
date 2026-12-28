export const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){
    vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    vec2 a = mod(i, 4096.0), b = mod(i + 1.0, 4096.0);
    return mix(mix(h21(a), h21(vec2(b.x,a.y)), f.x), mix(h21(vec2(a.x,b.y)), h21(b), f.x), f.y);
}
float fb(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<4;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=0.5; } return s; }
`;

/** Colour variation, fine relief and strata for the ground */
export const GROUND_DECL = /* glsl */`
varying vec3 vW;
uniform vec3 colA; uniform vec3 colB;
uniform float strata; uniform float slabs;
${NOISE}
float plates(vec2 p){
    vec2 i=floor(p), f=fract(p); float a=9.0,b=9.0;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 o=vec2(h21(i+g),h21(i+g+37.0))*0.8+0.1; float d=length(g+o-f); if(d<a){b=a;a=d;} else if(d<b) b=d; }
    return smoothstep(0.015,0.11,b-a);
}
float relief(vec2 p, float d){
    float s = vn(p*1.3)*0.10*exp(-d/220.0);
    if (d < 180.0) s += vn(p*5.1)*0.030*exp(-d/45.0);
    if (d < 50.0) s += vn(p*19.0)*0.008*exp(-d/12.0);
    if (d < 20.0) s += vn(p*61.0)*0.002*exp(-d/5.0);
    if (slabs > 0.0 && d < 350.0) s += slabs * plates(p*0.62 + vn(p*0.9)*0.35) * 0.07 * exp(-d/90.0);
    return s;
}
`;
export const GROUND_COLOR = /* glsl */`#include <color_fragment>
{
    float dist = length(cameraPosition - vW);
    float big = fb(vW.xz*0.012), med = fb(vW.xz*0.23), fine = vn(vW.xz*23.0)*exp(-dist/25.0);
    vec3 c = mix(colA, colB, clamp(big*0.9 + med*0.7 - 0.28, 0.0, 1.0));
    c *= 0.86 + 0.2*med + 0.16*fine;
    if (strata > 0.0) {
        float y = vW.y + fb(vW.xz*0.01)*9.0;
        float b = vn(vec2(y*0.16, 3.0))*0.6 + vn(vec2(y*0.55, 9.0))*0.4;
        c = mix(c, c*mix(0.62, 1.35, b), strata*smoothstep(8.0, 34.0, vW.y));
    }
    if (slabs > 0.0) c *= mix(1.0, 0.5 + 0.5*plates(vW.xz*0.62 + vn(vW.xz*0.9)*0.35), slabs*exp(-dist/120.0));
    diffuseColor.rgb = c;
}`;
export const GROUND_NORMAL = /* glsl */`#include <normal_fragment_maps>
{
    float dist = length(cameraPosition - vW);
    float e = 0.012 + dist*0.0016;
    if (dist < 900.0) {
    float h0 = relief(vW.xz, dist);
    vec2 g = vec2(relief(vW.xz+vec2(e,0.0), dist)-h0, relief(vW.xz+vec2(0.0,e), dist)-h0)/e;
    normal = normalize(normal - (viewMatrix*vec4(g.x,0.0,g.y,0.0)).xyz);
    }
}`;

export const SKY_VERT = /* glsl */`
varying vec3 vD;
void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position,1.0); gl_Position = p.xyww; }
`;
export const SKY_FRAG = /* glsl */`
varying vec3 vD;
uniform vec3 zenith; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 glow;
uniform float glowPower; uniform float sunRad; uniform float sunOn; uniform float cirrus; uniform float time;
uniform float ringLat; uniform sampler2D ringMap;
${NOISE}
void main(){
    vec3 d = normalize(vD);
    float up = clamp(d.y, 0.0, 1.0);
    vec3 c = mix(horizon, zenith, pow(up, 0.5));
    float ca = clamp(dot(d, sunDir), -1.0, 1.0);
    float ang = acos(ca);
    float bright = max(max(horizon.r, horizon.g), horizon.b);

    // Saturn's rings: true geometry for an observer at latitude ringLat (planet radius = 1)
    if (ringLat > 0.0) {
        vec3 n = vec3(0.0, sin(ringLat), -cos(ringLat));
        float t = -sin(ringLat) / dot(d, n);
        if (t > 0.0 && d.y > 0.0) {
            float r = length(d*t + vec3(0.0, 1.0, 0.0));
            float k = (r - 1.11) / (2.27 - 1.11);
            if (k > 0.0 && k < 1.0) {
                vec4 rg = texture2D(ringMap, vec2(0.5, 1.0 - k));
                float a = rg.a * smoothstep(0.0, 0.2, d.y);
                c = mix(c, rg.rgb*vec3(1.9,1.75,1.45) + 0.05, a);
            }
        }
    }
    if (cirrus > 0.0 && d.y > 0.02) {
        vec2 p = d.xz/(d.y+0.08);
        float n = fb(vec2(p.x*0.6 + time*0.004, p.y*2.2)) ;
        c = mix(c, vec3(1.0)*max(bright,0.5), cirrus*smoothstep(0.52, 0.85, n)*smoothstep(0.02,0.3,d.y)*0.55);
    }
    c += glow * glowPower * (0.55*exp(-ang*5.0) + 0.9*exp(-ang*22.0)) * (bright > 0.01 ? 1.0 : 0.25);
    if (sunOn > 0.5) {
        c += glow * exp(-max(0.0, ang - sunRad)/(0.004 + sunRad*0.35)) * 1.6;
        c = mix(c, vec3(14.0), smoothstep(sunRad*1.04 + 0.0004, sunRad*0.96, ang));
    }
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}`;

/** A slowly churning sea of clouds (units: km) */
export const CLOUD_VERT = /* glsl */`
varying vec3 vP; varying vec3 vN; varying float vH;
uniform float time; uniform float relief; uniform float wind;
${NOISE}
float puff(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<4;i++){ s+=a*(1.0-abs(vn(p)*2.0-1.0)); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3+time*0.004*float(i); a*=0.5; } return s; }
float H(vec2 p){ p.x += time*wind; float big = fb(p*0.025 + 4.0); return relief*(puff(p*0.16)*2.4 + big*7.0) - relief*5.0; }
void main(){
    vec2 q = position.xz;
    float e = 0.12 + length(q)*0.014;
    float h = H(q);
    vN = normalize(vec3(h - H(q+vec2(e,0.0)), e, h - H(q+vec2(0.0,e))));
    vH = h/relief;
    vP = vec3(q.x, h - 1.6 - dot(q,q)/140000.0, q.y);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.0);
}`;
export const CLOUD_FRAG = /* glsl */`
varying vec3 vP; varying vec3 vN; varying float vH;
uniform vec3 low; uniform vec3 high; uniform vec3 deep; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunCol;
uniform float time; uniform float wind; uniform float bands; uniform float vis; uniform float fill; uniform vec3 glow;
${NOISE}
void main(){
    vec2 q = vP.xz; q.x += time*wind;
    float d = length(vP - cameraPosition);
    float f = fb(q*0.9), f2 = fb(q*3.3 + f*2.0)*exp(-d/30.0);
    vec3 n = normalize(vN + 0.5*vec3(f-0.45, 0.0, fb(q*0.9+31.0)-0.45)*exp(-d/90.0));
    float t = smoothstep(-2.6, 1.9, vH + (f-0.45)*2.0);
    vec3 c = mix(deep, low, smoothstep(0.0, 0.45, t));
    c = mix(c, high, smoothstep(0.35, 0.95, t));
    c = mix(c, mix(low, high, smoothstep(0.35, 0.65, vn(vec2(q.y*0.045 + f*0.25, 2.0)))), bands*0.55*smoothstep(0.2,0.7,t));
    float wrap = clamp(dot(n, sunDir)*0.62 + 0.38, 0.0, 1.0);
    vec3 V = normalize(cameraPosition - vP);
    float silver = pow(clamp(dot(-V, sunDir), 0.0, 1.0), 6.0) * (1.0 - abs(dot(n, V))) ;
    vec3 col = c*(sunCol*wrap*0.62 + fill*0.34*mix(0.55, 1.0, t)) + glow*silver*0.6;
    col *= 0.9 + 0.22*f2;
    vec3 rd = -V;
    vec3 hz = horizon + glow*0.4*exp(-acos(clamp(dot(rd, sunDir),-1.0,1.0))*4.0);
    col = mix(col, hz, 1.0 - exp(-pow(d/vis*2.2, 1.4)));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}`;
