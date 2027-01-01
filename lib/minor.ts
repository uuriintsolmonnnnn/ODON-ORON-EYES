/**
 * Every other known moon, drawn from the mean orbits that NASA/JPL publishes (ssd.jpl.nasa.gov/sats/elem).
 * The shape and tilt of each orbit are right; where a small moon stands on it today is approximate.
 */
import { Vector3 } from 'three';
import { SOLAR_SYSTEM_DATA } from './data';
import { dateToDays, KM_PER_AU, moonElementsAt, moonPosition, solveKepler } from './kepler';
import type { Mover } from './satellites';
import { World } from './worlds';

/** code, name, a km, e, ω, M, i, node (deg), period (days), frame, pole RA, pole Dec, epoch (days since J2000), diameter km or 0 */
export type MoonRow = [string, string, number, number, number, number, number, number, number, 'L' | 'E' | 'Q', number | null, number | null, number, number];
export interface Minor { aKm: number; days: number; retro: boolean; unnamed: boolean; known: boolean; /** points of the orbit, in planet radii */ path: (n: number) => Vector3[] }

const D = Math.PI / 180, OBL = 23.4393 * D;
const text = (s: string) => s.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const cells = (html: string) => html.split(/<tr[\s>]/i).slice(1).map(r => Array.from(r.matchAll(/<td[^>]*>([\s\S]*?)(?=<td|<\/tr|$)/gi), m => text(m[1])));
const FULL: Record<string, string> = { Philophrosyn: 'Philophrosyne', Magaclite: 'Megaclite' };
/** S2004_S_26 → S/2004 S 26 */
const proper = (n: string) => { const m = n.match(/^S\/?_?(\d{4})_?\s?([JSUN])_?\s?(\d+)$/); return m ? `S/${m[1]} ${m[2]} ${m[3]}` : FULL[n] ?? n; };
const num = (v: string) => { const x = parseFloat(v); return Number.isFinite(x) ? x : null; };

/** Reads JPL's two public tables: orbits, and sizes */
export function parseMoons(elem: string, phys: string, planet: string, skip: Set<string>): MoonRow[] {
    const size = new Map<string, number>();
    for (const c of cells(phys)) if (c[0] === planet && /^\d+$/.test(c[2] ?? '')) { const r = num(c[6] ?? ''); if (r && r > 0 && r < 3000) size.set(c[2], Math.round(r * 20) / 10); }
    const out: MoonRow[] = [], seen = new Set<string>();
    for (const c of cells(elem)) {
        if (c[1] !== planet || skip.has(c[3]) || seen.has(c[3])) continue;
        const n = [7, 8, 9, 10, 11, 12, 13].map(i => num(c[i])), ep = c[6].match(/^(\d{4})-(\d\d)-(\d\d)(\.\d+)?/);
        if (n.some(x => x === null) || !ep || !(n[0]! > 0) || !(n[6]! > 0) || n[1]! >= 1) continue;
        seen.add(c[3]);
        out.push([c[3], proper(c[2]), n[0]!, n[1]!, n[2]!, n[3]!, n[4]!, n[5]!, n[6]!, /laplace/i.test(c[5]) ? 'L' : /equat/i.test(c[5]) ? 'Q' : 'E', num(c[16] ?? ''), num(c[17] ?? ''), dateToDays(Date.UTC(+ep[1], +ep[2] - 1, +ep[3])) + Number(ep[4] ?? 0), size.get(c[3]) ?? 0]);
    }
    return out.sort((a, b) => a[2] - b[2]);
}

function axes(f: MoonRow[9], ra: number | null, dec: number | null, w: World) {
    if (f === 'E') return [new Vector3(1, 0, 0), new Vector3(0, Math.cos(OBL), Math.sin(OBL)), new Vector3(0, -Math.sin(OBL), Math.cos(OBL))];
    const a = (ra ?? w.pole[0]) * D, d = (dec ?? w.pole[1]) * D, z = new Vector3(Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)), x = new Vector3(-Math.sin(a), Math.cos(a), 0);
    return [x, new Vector3().crossVectors(z, x), z];
}

export function buildMinor(w: World, rows: MoonRow[]): Mover[] {
    const R = SOLAR_SYSTEM_DATA[w.id].radiusKm;
    return rows.map(([id, name, a, e, om, M, i, node, P, f, ra, dec, ep, size]) => {
        const [x, y, z] = axes(f, ra, dec, w), cn = Math.cos(node * D), sn = Math.sin(node * D), ci = Math.cos(i * D), si = Math.sin(i * D), co = Math.cos(om * D), so = Math.sin(om * D);
        const mix = (p: number, q: number, r: number) => { const v = new Vector3().addScaledVector(x, p).addScaledVector(y, q).addScaledVector(z, r); return new Vector3(v.x, v.z, -v.y); };      // y toward the celestial north pole
        const U = mix(cn * co - sn * so * ci, sn * co + cn * so * ci, so * si).multiplyScalar(a / R), V = mix(-cn * so - sn * co * ci, -sn * so + cn * co * ci, co * si).multiplyScalar(a / R * Math.sqrt(1 - e * e));
        const put = (E: number, o: Vector3) => o.copy(U).multiplyScalar(Math.cos(E) - e).addScaledVector(V, Math.sin(E));
        const unnamed = name.startsWith('S/');
        return {
            id: `m${id}`, group: 'moon', name: { mn: name, en: name }, about: { mn: '', en: '' }, periodMin: P * 1440, size: size || 4,
            at: (when, o = new Vector3()) => { const m = ((M * D + (dateToDays(when.getTime()) - ep) / P * Math.PI * 2) % (Math.PI * 2)); return put(solveKepler(m > Math.PI ? m - Math.PI * 2 : m, e), o); },
            minor: { aKm: a, days: P, retro: i > 90, unnamed, known: size > 0, path: n => Array.from({ length: n + 1 }, (_, k) => put(k / n * Math.PI * 2, new Vector3())) },
        } as Mover;
    });
}

/** Our own Moon, seen from the page of Earth */
export function ourMoon(): Mover {
    const R = SOLAR_SYSTEM_DATA.earth.radiusKm, at = (when: Date, o = new Vector3()) => { const p = moonPosition(dateToDays(when.getTime())), k = KM_PER_AU / R, y = p.y * Math.cos(OBL) - p.z * Math.sin(OBL), z = p.y * Math.sin(OBL) + p.z * Math.cos(OBL); return o.set(p.x * k, z * k, -y * k); };
    return { id: 'm301', group: 'moon', name: { mn: 'Сар', en: 'The Moon' }, about: { mn: '', en: '' }, periodMin: 27.322 * 1440, size: 3474, at, minor: { aKm: moonElementsAt(0).a * KM_PER_AU, days: 27.322, retro: false, unnamed: false, known: true, path: n => { const t = Date.now(); return Array.from({ length: n + 1 }, (_, k) => at(new Date(t + k / n * 27.322 * 86_400_000))); } } };
}
