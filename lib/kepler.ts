/**
 * Keplerian Physics Engine
 *
 * Planet positions use the JPL "Keplerian Elements for Approximate Positions
 * of the Major Planets" (E. M. Standish, Table 1, valid 1800–2050 AD), including
 * the per-century rates, so positions match the real sky for the chosen date.
 * The Moon uses simplified geocentric elements (P. Schlyter).
 *
 * Coordinates: the math is done in heliocentric ecliptic J2000 (Z = north).
 * The scene uses Three.js axes (Y = up), mapped as  scene = (x, z, -y).
 */

/** 1 AU = 100 scene units. Bodies are drawn at their TRUE size in these units. */
export const AU_SCALE = 100;
export const KM_PER_AU = 149_597_870.7;
export const KM_TO_UNITS = AU_SCALE / KM_PER_AU;

/** J2000.0 = 2000-01-01 12:00 TT (≈ UTC, good enough for visualisation) */
export const J2000_MS = Date.UTC(2000, 0, 1, 12, 0, 0);
export const MS_PER_DAY = 86_400_000;

export const dateToDays = (ms: number) => (ms - J2000_MS) / MS_PER_DAY;
export const daysToDate = (days: number) => new Date(J2000_MS + days * MS_PER_DAY);

export type Vector3 = { x: number; y: number; z: number };

const D2R = Math.PI / 180;
const TAU = Math.PI * 2;

/** Legacy element set (kept so older components still compile). */
export interface OrbitalElements {
    a: number;   // Semi-major axis (au)
    e: number;   // Eccentricity
    i: number;   // Inclination (deg)
    om: number;  // Longitude of ascending node Ω (deg)
    w: number;   // Argument of periapsis ω (deg)
    ma: number;  // Mean anomaly at J2000 (deg)
    n: number;   // Mean motion (deg/day)
}

/** JPL element set: [a, e, I, L, ϖ (long. perihelion), Ω] and rates per Julian century */
export interface JplElements {
    el: [number, number, number, number, number, number];
    rate: [number, number, number, number, number, number];
}

/** Solve Kepler's equation M = E − e·sin(E) (radians) with Newton–Raphson. */
export function solveKepler(M: number, e: number): number {
    let E = e < 0.8 ? M : Math.PI;
    for (let k = 0; k < 30; k++) {
        const dE = (M - (E - e * Math.sin(E))) / (1 - e * Math.cos(E));
        E += dE;
        if (Math.abs(dE) < 1e-10) break;
    }
    return E;
}

/** Position on an ellipse from eccentric anomaly E (radians), elements in degrees. */
export function ellipsePoint(a: number, e: number, iDeg: number, OmDeg: number, wDeg: number, E: number): Vector3 {
    const xp = a * (Math.cos(E) - e);
    const yp = a * Math.sqrt(1 - e * e) * Math.sin(E);

    const w = wDeg * D2R, Om = OmDeg * D2R, I = iDeg * D2R;
    const cw = Math.cos(w), sw = Math.sin(w);
    const cO = Math.cos(Om), sO = Math.sin(Om);
    const cI = Math.cos(I), sI = Math.sin(I);

    return {
        x: (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp,
        y: (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp,
        z: (sw * sI) * xp + (cw * sI) * yp,
    };
}

/** Osculating elements of a JPL body at time `days` (since J2000). */
export function jplElementsAt(j: JplElements, days: number) {
    const T = days / 36525;
    const [a0, e0, I0, L0, wb0, Om0] = j.el;
    const [da, de, dI, dL, dwb, dOm] = j.rate;
    const a = a0 + da * T;
    const e = e0 + de * T;
    const I = I0 + dI * T;
    const L = L0 + dL * T;
    const varpi = wb0 + dwb * T;
    const Om = Om0 + dOm * T;
    const w = varpi - Om;               // argument of perihelion
    let M = (L - varpi) % 360;          // mean anomaly
    if (M > 180) M -= 360;
    if (M < -180) M += 360;
    return { a, e, I, Om, w, M };
}

/** Heliocentric ecliptic position (AU) of a JPL body. */
export function jplPosition(j: JplElements, days: number): Vector3 {
    const { a, e, I, Om, w, M } = jplElementsAt(j, days);
    const E = solveKepler(M * D2R, e);
    return ellipsePoint(a, e, I, Om, w, E);
}

/** Geocentric ecliptic position of the Moon (AU). */
export const MOON_A_AU = 384_400 / KM_PER_AU;
export function moonElementsAt(days: number) {
    const d = days + 1.5; // Schlyter's epoch is 1999-12-31 00:00
    return {
        a: MOON_A_AU,
        e: 0.0549,
        I: 5.1454,
        Om: 125.1228 - 0.0529538083 * d,
        w: 318.0634 + 0.1643573223 * d,
        M: (115.3654 + 13.0649929509 * d) % 360,
    };
}
/**
 * Geocentric ecliptic (J2000) position of the Moon in AU, including the main
 * periodic perturbations (evection, variation, yearly equation …), good to
 * roughly 0.1–0.2° — enough to time phases and conjunctions to well under an hour.
 */
export function moonPosition(days: number): Vector3 {
    const d = days + 1.5;
    const { e, I, Om, w, M } = moonElementsAt(days);
    const aER = 60.2666; // Earth radii
    const E = solveKepler(M * D2R, e);
    const xv = aER * (Math.cos(E) - e);
    const yv = aER * Math.sqrt(1 - e * e) * Math.sin(E);
    const v = Math.atan2(yv, xv);
    let r = Math.hypot(xv, yv);
    const N = Om * D2R, i = I * D2R, vw = v + w * D2R;
    const xh = r * (Math.cos(N) * Math.cos(vw) - Math.sin(N) * Math.sin(vw) * Math.cos(i));
    const yh = r * (Math.sin(N) * Math.cos(vw) + Math.cos(N) * Math.sin(vw) * Math.cos(i));
    const zh = r * (Math.sin(vw) * Math.sin(i));
    let lon = Math.atan2(yh, xh) / D2R;
    let lat = Math.atan2(zh, Math.hypot(xh, yh)) / D2R;

    // Perturbations (P. Schlyter, "Computing planetary positions")
    const Ms = (356.0470 + 0.9856002585 * d) * D2R;
    const ws = 282.9404 + 4.70935e-5 * d;
    const Ls = (356.0470 + 0.9856002585 * d) + ws;
    const Lm = Om + w + M;
    const Mm = M * D2R;
    const D = (Lm - Ls) * D2R;
    const F = (Lm - Om) * D2R;
    const s = Math.sin, c = Math.cos;
    lon += -1.274 * s(Mm - 2 * D) + 0.658 * s(2 * D) - 0.186 * s(Ms) - 0.059 * s(2 * Mm - 2 * D)
        - 0.057 * s(Mm - 2 * D + Ms) + 0.053 * s(Mm + 2 * D) + 0.046 * s(2 * D - Ms) + 0.041 * s(Mm - Ms)
        - 0.035 * s(D) - 0.031 * s(Mm + Ms) - 0.015 * s(2 * F - 2 * D) + 0.011 * s(Mm - 4 * D);
    lat += -0.173 * s(F - 2 * D) - 0.055 * s(Mm - F - 2 * D) - 0.046 * s(Mm + F - 2 * D)
        + 0.033 * s(F + 2 * D) + 0.017 * s(2 * Mm + F);
    r += -0.58 * c(Mm - 2 * D) - 0.46 * c(2 * D);

    lon -= 1.3969713 * (days / 36525); // ecliptic of date → J2000
    const rAU = (r * 6378.14) / KM_PER_AU;
    const lo = lon * D2R, la = lat * D2R;
    return { x: rAU * Math.cos(la) * Math.cos(lo), y: rAU * Math.cos(la) * Math.sin(lo), z: rAU * Math.sin(la) };
}

/** Greenwich Mean Sidereal Time in degrees (orients Earth's texture correctly). */
export function gmstDeg(days: number) {
    return (280.46061837 + 360.98564736629 * days) % 360;
}

/** Map ecliptic (Z up) → Three.js scene (Y up), in scene units. */
export function toScene(p: Vector3, scale = AU_SCALE): [number, number, number] {
    return [p.x * scale, p.z * scale, -p.y * scale];
}

/** Sample a full orbit (uniform in eccentric anomaly). Returns AU points + mean-anomaly phase 0..1 */
export function sampleOrbit(a: number, e: number, I: number, Om: number, w: number, segments = 360) {
    const pts: Vector3[] = [];
    const phase: number[] = [];
    for (let k = 0; k <= segments; k++) {
        const E = (k / segments) * TAU;
        pts.push(ellipsePoint(a, e, I, Om, w, E));
        const M = E - e * Math.sin(E);
        phase.push(k === segments ? 1 : M / TAU);
    }
    return { pts, phase };
}

/* ------------------------------------------------------------------ */
/* Legacy API (used by older components)                               */
/* ------------------------------------------------------------------ */

export function calculatePosition(elements: OrbitalElements, t: number): Vector3 {
    const { a, e, i, om, w, ma, n } = elements;
    if (a === 0) return { x: 0, y: 0, z: 0 };
    const M = ((ma + n * t) % 360) * D2R;
    return ellipsePoint(a, e, i, om, w, solveKepler(M, e));
}

export function generateOrbitPath(elements: OrbitalElements, segments: number = 100): Vector3[] {
    return sampleOrbit(elements.a, elements.e, elements.i, elements.om, elements.w, segments).pts;
}
