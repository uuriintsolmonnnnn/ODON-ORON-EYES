/**
 * The small moons of the giant planets (public/data/moons.json, made by scripts/moons-from-horizons.py):
 * the orbit each one was on, on 30 December 2026, from NASA/JPL Horizons. The pull of the Sun and of the
 * other moons is left out after that, so places drift slowly from the truth.
 */
import { useEffect, useState } from 'react';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { KM_TO_UNITS } from './kepler';
import { standOf } from './moonOrbits';

const D = Math.PI / 180;
/** back: circles against the spin of its planet */
export interface Small { name: string; radius: number; a: number; e: number; m0: number; epoch: number; period: number; back: boolean; turn: Quaternion }
type Row = [string, string, number, number, number, number, number, number, number, number, number, number[] | 0 | 1];

let rows: Row[] | null = null, wait: Promise<Row[]> | null = null;
const load = () => wait ??= fetch('/data/moons.json').then(r => r.json()).then((d: Row[]) => (rows = d));

function make(r: Row): Small {
    const q = new Quaternion();
    // flat orbit in x, z (three axes) → argument, inclination, node → its frame
    const rot = new Matrix4().makeRotationY(r[6] * D).multiply(new Matrix4().makeRotationX(r[5] * D)).multiply(new Matrix4().makeRotationY(r[7] * D));
    q.setFromRotationMatrix(rot);
    const f = r[11];
    const stand = standOf(r[1], 0, new Quaternion());
    // the north pole of Uranus is named after the plane of the planets, not its spin: turn it over
    if (r[1] === 'uranus') stand.multiply(new Quaternion(1, 0, 0, 0));
    if (f === 1) q.premultiply(stand);
    else if (f) { const v = (i: number) => new Vector3(f[i], f[i + 2], -f[i + 1]); q.premultiply(new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(v(0), v(6), v(3).negate()))); }
    const pole = new Vector3(0, 1, 0).applyQuaternion(q), axis = new Vector3(0, 1, 0).applyQuaternion(stand);
    return { name: r[0], radius: r[2], a: r[3] * KM_TO_UNITS, e: r[4], m0: r[8] * D, epoch: r[9], period: r[10], back: pole.dot(axis) < 0, turn: q };
}

const NONE: Small[] = [];
export function useSmallMoons(world: string) {
    const [list, set] = useState<Small[]>(NONE);
    useEffect(() => { let on = true; load().then(d => { if (on) set(d.filter(r => r[1] === world).map(make)); }).catch(() => { wait = null; }); return () => { on = false; }; }, [world]);
    return list;
}
/** How many moons we can draw, large and small */
export const SMALL_COUNT: Record<string, number> = { jupiter: 111, saturn: 285, uranus: 24, neptune: 15 };

/** Point of the orbit at an eccentric anomaly, scene units from the planet */
export function orbitPoint(m: Small, E: number, out: Vector3) {
    return out.set(m.a * (Math.cos(E) - m.e), 0, -m.a * Math.sqrt(1 - m.e * m.e) * Math.sin(E)).applyQuaternion(m.turn);
}
export function smallNow(m: Small, days: number, out: Vector3) {
    const M = (m.m0 + (days - m.epoch) / m.period * 2 * Math.PI) % (2 * Math.PI); let E = M;
    for (let i = 0; i < 12; i++) { const d = (E - m.e * Math.sin(E) - M) / (1 - m.e * Math.cos(E)); E -= d; if (Math.abs(d) < 1e-8) break; }
    return orbitPoint(m, E, out);
}
