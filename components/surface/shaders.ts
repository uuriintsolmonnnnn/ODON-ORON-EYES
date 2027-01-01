/** how much snow lies on the ground, 0 to 1 */
export const frost = { value: 0 };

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
uniform float strata; uniform float slabs; uniform float pebbles; uniform float ripples; uniform float lava; uniform float green; uniform float snowY; uniform float waterY; uniform float frost;
${NOISE}
float plates(vec2 p){
    vec2 i=floor(p), f=fract(p); float a=9.0,b=9.0;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 o=vec2(h21(i+g),h21(i+g+37.0))*0.8+0.1; float d=length(g+o-f); if(d<a){b=a;a=d;} else if(d<b) b=d; }
    return smoothstep(0.015,0.11,b-a);
}
// scattered gravel, evaluated once per pixel: slope (xy), height (z), stone id (w)
vec4 gGravel = vec4(0.0);
vec4 gravel(vec2 p){
    vec4 res = vec4(0.0);
    vec2 i=floor(p), f=fract(p);
    float th = 0.97 - 0.42*smoothstep(0.35, 0.75, vn(p*0.11)); // gathers in patches
    if (th > 0.96) return res;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
        vec2 g=vec2(x,y), c=i+g; float k=h21(c); if(k<th) continue;
        vec2 q=g+vec2(fract(k*917.0),fract(k*3571.0))*0.7+0.15-f;
        float a=k*217.0, cs=cos(a), sn=sin(a), sq=1.0+0.7*fract(k*131.0);
        vec2 e=vec2(cs*q.x+sn*q.y, -sn*q.x+cs*q.y); e.x*=sq;
        float r=0.05+0.36*pow(fract(k*57.3),3.5), b=1.0-dot(e,e)/(r*r);
        if(b>0.0){ float z=r*sqrt(b); if(z>res.z){
            vec2 ge=vec2(e.x*sq, e.y)/max(z, r*0.25);          // d(height)/d(position)
            res=vec4(cs*ge.x-sn*ge.y, sn*ge.x+cs*ge.y, z, k); } }
    }
    return res;
}
float relief(vec2 p, float d){
    float s = vn(p*1.3)*0.10*exp(-d/220.0);
    if (d < 180.0) s += vn(p*5.1)*0.030*exp(-d/45.0);
    if (d < 50.0) s += vn(p*19.0)*0.008*exp(-d/12.0);
    if (d < 20.0) s += vn(p*61.0)*0.002*exp(-d/5.0);
    if (ripples > 0.0 && d < 120.0) {
        float w = smoothstep(0.42, 0.62, vn(p*0.045 + 7.0));
        float ph = p.x*9.0 + p.y*4.0 + vn(p*0.8)*5.0;
        s += ripples * w * (0.5+0.5*sin(ph)) * 0.02 * exp(-d/50.0);
    }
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
    if (pebbles > 0.0 && dist < 18.0) {
        gGravel = gravel(vW.xz*6.5) ;
        c = mix(c, colB*(0.45 + 0.75*fract(gGravel.w*213.7)), step(0.001, gGravel.z)*pebbles*0.8*smoothstep(18.0, 8.0, dist));
    }
    if (strata > 0.0) {
        float y = vW.y + fb(vW.xz*0.01)*9.0;
        float b = vn(vec2(y*0.16, 3.0))*0.6 + vn(vec2(y*0.55, 9.0))*0.4;
        c = mix(c, c*mix(0.62, 1.35, b), strata*smoothstep(8.0, 34.0, vW.y));
    }
    if (slabs > 0.0) c *= mix(1.0, 0.5 + 0.5*plates(vW.xz*0.62 + vn(vW.xz*0.9)*0.35), slabs*exp(-dist/120.0));
    if (green > 0.0) {
        float flat_ = dot(normalize(vNormal), normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz)), nz = fb(vW.xz*0.006)*2.0 - 0.9;
        vec3 rock = mix(vec3(0.16,0.17,0.17), vec3(0.34,0.33,0.31), vn(vW.xz*0.05 + vW.y*0.04));
        // forest floor and distant canopy, then bare rock, then snow
        float wood = smoothstep(0.42, 0.6, fb(vW.xz*0.0045 + 3.0) + 0.12)*smoothstep(260.0, 700.0, dist);
        c = mix(c, vec3(0.030,0.052,0.018), wood*0.93);
        c = mix(c, rock, max(smoothstep(0.80, 0.62, flat_)*smoothstep(20.0, 60.0, vW.y), smoothstep(330.0, 470.0, vW.y + nz*80.0)));
        c = mix(c, vec3(0.86,0.9,0.95), smoothstep(snowY - 60.0, snowY + 60.0, vW.y + nz*120.0)*smoothstep(0.5, 0.72, flat_));
        float beach = smoothstep(waterY + 1.05, waterY + 0.35, vW.y + 0.35*vn(vW.xz*0.6));
        c = mix(c, mix(vec3(0.30,0.29,0.26), vec3(0.58,0.56,0.51), vn(vW.xz*9.0)*0.5 + vn(vW.xz*31.0)*0.5), beach);
    }
    if (frost > 0.0) {
        float flat2 = dot(normalize(vNormal), normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz)), n = fb(vW.xz*0.35)*0.6 + vn(vW.xz*2.1)*0.4;
        float lie = smoothstep(1.0 - frost*1.15, 1.25 - frost*1.15, n + 0.25)*smoothstep(0.42, 0.72, flat2)*smoothstep(waterY + 0.1, waterY + 0.5, vW.y);
        c = mix(c, vec3(0.80,0.84,0.90)*(0.92 + 0.08*n), lie*0.96*(1.0 - 0.45*step(0.001, gGravel.z)));
    }
    diffuseColor.rgb = c;
}`;
/** Lava showing through cracks, only in patches and away from where you land */
export const GROUND_GLOW = /* glsl */`#include <emissivemap_fragment>
if (lava > 0.0) {
    float d0 = length(vW.xz), patchy = smoothstep(0.56, 0.68, vn(vW.xz*0.011 + 3.0)) * smoothstep(14.0, 40.0, d0) * smoothstep(420.0, 140.0, length(cameraPosition - vW));
    if (patchy > 0.0) {
        float crack = 1.0 - plates(vW.xz*0.16 + vn(vW.xz*0.5)*0.5), hot = pow(crack, 2.0)*patchy*(0.6 + 0.8*vn(vW.xz*1.7));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03,0.025,0.02), patchy*0.75);
        totalEmissiveRadiance += lava*(vec3(5.0,1.1,0.12)*hot + vec3(4.0,2.6,0.6)*pow(hot, 3.0));
    }
}`;
export const GROUND_NORMAL = /* glsl */`#include <normal_fragment_maps>
{
    float dist = length(cameraPosition - vW);
    float e = 0.012 + dist*0.0016;
    if (dist < 400.0) {
    float h0 = relief(vW.xz, dist);
    vec2 g = vec2(relief(vW.xz+vec2(e,0.0), dist)-h0, relief(vW.xz+vec2(0.0,e), dist)-h0)/e;
    g += gGravel.xy * pebbles * 0.72 * smoothstep(18.0, 8.0, dist);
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
uniform float dim; uniform float cover; uniform float white; uniform vec3 under; uniform vec3 deep;
uniform float night; uniform vec3 nightZ; uniform vec3 nightH; uniform float bolt; uniform float virga; uniform float over; uniform vec3 overCol; uniform float acid;
${NOISE}
void main(){
    vec3 d = normalize(vD);
    float up = clamp(d.y, 0.0, 1.0);
    vec3 c = mix(horizon, zenith, pow(up, 0.5));
    float ca = clamp(dot(d, sunDir), -1.0, 1.0);
    float ang = acos(ca);
    if (d.y < 0.0) c = mix(horizon, deep, smoothstep(0.0, 0.7, -d.y));
    float bright = max(max(horizon.r, horizon.g), horizon.b);
    float low = 1.0 - smoothstep(0.0, 0.34, sunDir.y);                 // the Sun near the horizon: its glow spreads
    vec3 nb = mix(nightH, nightZ, pow(up, 0.5)); if (d.y < 0.0) nb = nightH*0.5;
    float side = pow(max(dot(normalize(vec3(d.x, 0.0, d.z) + 1e-5), normalize(vec3(sunDir.x, 0.0, sunDir.z) + 1e-5)), 0.0), 3.0);
    c = mix(c, nb, night);
    c += glow*side*exp(-max(d.y, 0.0)*5.0)*low*(1.0 - night)*0.42*step(0.01, bright);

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
                vec3 Q = d*t + vec3(0.0, 1.0, 0.0); float al = dot(Q, sunDir);      // the planet's own shadow across them
                float sh = al < 0.0 ? smoothstep(0.97, 1.03, length(Q - sunDir*al)) : 1.0;
                c = mix(c, (rg.rgb*vec3(1.9,1.75,1.45) + 0.05)*mix(1.0, 0.34, night)*mix(0.02, 1.0, sh), a);
            }
        }
    }
    if (cirrus > 0.0 && d.y > 0.02) {
        vec2 p = d.xz/(d.y+0.08);
        float n = fb(vec2(p.x*0.6 + time*0.004, p.y*2.2)) ;
        c = mix(c, vec3(1.0)*max(bright,0.5), (1.0 - night*0.95)*cirrus*smoothstep(0.52, 0.85, n)*smoothstep(0.02,0.3,d.y)*0.55);
    }
    if (over > 0.0) {
        // clouds or dust across the whole sky
        float n = d.y > 0.0 ? fb(d.xz/(d.y+0.16)*0.8 + time*0.012) : 0.5, n2 = d.y > 0.0 ? fb(d.xz/(d.y+0.16)*2.6 - time*0.02) : 0.5;
        vec3 o = overCol*(0.72 + 0.55*n + 0.18*n2)*mix(1.0, 0.86, smoothstep(0.0, 0.5, d.y)); o = mix(overCol, o, smoothstep(0.12, 0.62, d.y)); c = mix(c, o*mix(1.0, 0.04, night), over);
    }
    float wash = virga*(0.25 + 1.6*acid);
    if (wash > 0.0 && d.y > 0.12) {
        // acid rain: grey veils that hang from the clouds and fade away before they reach you
        float az = atan(d.x, d.z), col = smoothstep(0.52, 0.8, vn(vec2(az*3.0, 4.0))), st = vn(vec2(az*130.0 + d.y*14.0, d.y*3.0 + time*0.8));
        c = mix(c, c*mix(0.62, 0.42, acid), min(1.0, wash)*col*(0.35 + 0.65*st)*smoothstep(0.2, 0.75, d.y)*(1.0 - night));
    }
    c += bolt*vec3(0.55,0.62,1.0)*exp(-abs(d.y)*5.0)*0.35;
    float open = 1.0 - over;
    c += bolt*vec3(0.5,0.58,0.85)*over*(0.25 + 0.5*fb(d.xz/(abs(d.y)+0.2)*1.4));
    c += open * (1.0 - night) * glow * glowPower * (0.55*exp(-ang*5.0) + 0.9*exp(-ang*22.0)) * (bright > 0.01 ? 1.0 : 0.25);
    if (sunOn > 0.5) {
        float clear = pow(open, 2.5);
        c += clear * glow * exp(-max(0.0, ang - sunRad)/(0.004 + sunRad*0.35)) * 1.6;
        c = mix(c, vec3(14.0), clear * smoothstep(sunRad*1.04 + 0.0004, sunRad*0.96, ang));
    }
    if (cover > 0.0) {
        // under a cloud deck: a soft, lumpy ceiling instead of sky and Sun
        float n = d.y > 0.03 ? fb(d.xz/(d.y+0.12)*0.9) : 0.5;
        vec3 ceil = under * mix(0.62, 0.35 + 1.25*n, smoothstep(0.03, 0.4, d.y));
        c = mix(c, mix(ceil, deep*0.55, smoothstep(0.05, -0.55, d.y)), cover);
    }
    c = mix(c, under*1.1, white) * dim;
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}`;

/** A slowly churning sea of clouds (units: km) */
export const CLOUD_VERT = /* glsl */`
varying vec3 vP; varying vec3 vN; varying float vH;
uniform float time; uniform float relief; uniform float drift; uniform float deckY;
${NOISE}
float puff(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<4;i++){ s+=a*(1.0-abs(vn(p)*2.0-1.0)); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3+time*0.004*float(i); a*=0.5; } return s; }
float H(vec2 p){ p.x += drift; float big = fb(p*0.025 + 4.0); return relief*(puff(p*0.16)*2.4 + big*7.0) - relief*5.0; }
void main(){
    vec2 q = position.xz;
    float e = 0.12 + length(q)*0.014;
    float h = H(q);
    vN = normalize(vec3(h - H(q+vec2(e,0.0)), e, h - H(q+vec2(0.0,e))));
    vH = h/relief;
    vP = vec3(q.x, h + deckY - dot(q,q)/140000.0, q.y);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.0);
}`;
export const CLOUD_FRAG = /* glsl */`
varying vec3 vP; varying vec3 vN; varying float vH;
uniform vec3 low; uniform vec3 high; uniform vec3 deep; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunCol;
uniform float time; uniform float drift; uniform float over; uniform vec3 overCol; uniform float bands; uniform float vis; uniform float fill; uniform vec3 glow;
uniform float dim; uniform float cover; uniform float white; uniform vec3 under; uniform float night; uniform vec3 flash;
${NOISE}
void main(){
    vec2 q = vP.xz; q.x += drift;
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
    vec3 col = c*(sunCol*mix(wrap*0.62, 0.10 + 0.62*pow(clamp(n.y,0.0,1.0), 2.5)*mix(0.45,1.0,t), cover) + fill*0.34*mix(0.55, 1.0, t)) + glow*silver*0.6*(1.0-cover);
    col *= 0.9 + 0.22*f2;
    col = mix(col, col*0.34 + overCol*0.10*(0.5 + t), over);
    vec3 rd = -V;
    vec3 hz = mix(mix(horizon + glow*0.4*exp(-acos(clamp(dot(rd, sunDir),-1.0,1.0))*4.0), mix(under*0.62, deep*0.55, smoothstep(0.05, -0.55, rd.y)), cover), overCol*0.95, over*(1.0 - cover));
    col = mix(col, hz, 1.0 - exp(-pow(d/vis*2.2*(1.0+cover*0.5), 1.4)));
    col = mix(col, col*vec3(0.030, 0.036, 0.055), night);
    { vec2 w = vP.xz - flash.xy; float g = exp(-dot(w, w)/520.0) + 0.35*exp(-dot(w, w)/5200.0); col += flash.z*g*(0.35 + 1.1*f)*vec3(0.62,0.70,1.0)*mix(0.9, 1.6, night); }
    col = mix(col, under*1.1*mix(1.0, 0.05, night), white) * dim;
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}`;
