import { Matrix4, Vector3 } from 'three';
import { gmstDeg } from './kepler';
import { OBSERVER } from './events';

const D = Math.PI / 180;

/** RA/Dec (deg) → unit vector on the equatorial sphere */
export const equatorial = (ra: number, dec: number, out = new Vector3()) =>
    out.set(Math.cos(dec * D) * Math.cos(ra * D), Math.cos(dec * D) * Math.sin(ra * D), Math.sin(dec * D));

/** Azimuth from north through east + altitude (deg) → scene direction: x east, y up, z south */
export const horizontal = (az: number, alt: number, out = new Vector3()) =>
    out.set(Math.cos(alt * D) * Math.sin(az * D), Math.sin(alt * D), -Math.cos(alt * D) * Math.cos(az * D));

/** Turns the equatorial sphere to how it stands over Ulaanbaatar at time t (days since J2000) */
export function skyMatrix(t: number, out = new Matrix4()) {
    const L = (gmstDeg(t) + OBSERVER.lon) * D, p = OBSERVER.lat * D;
    const sL = Math.sin(L), cL = Math.cos(L), sp = Math.sin(p), cp = Math.cos(p);
    return out.set(
        -sL, cL, 0, 0,
        cp * cL, cp * sL, sp, 0,
        sp * cL, sp * sL, -cp, 0,
        0, 0, 0, 1);
}

export const altitude = (v: Vector3) => Math.asin(Math.max(-1, Math.min(1, v.y / v.length()))) / D;
export const azimuth = (v: Vector3) => ((Math.atan2(v.x, -v.z) / D) + 360) % 360;
