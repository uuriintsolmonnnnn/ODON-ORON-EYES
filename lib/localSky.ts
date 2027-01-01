/**
 * The night sky from any world: the same real stars, turned the way they stand there.
 * On Earth it follows the real time. Elsewhere the hour is counted from local midnight, from the real pole and the real place of the Sun.
 */
import { Matrix3, Matrix4, Vector3 } from 'three';
import { getPositions } from './ephemeris';
import { dateToDays, gmstDeg } from './kepler';
import { moonParent } from './moonSites';
import { WORLDS } from './worlds';
import { FIGURES } from './mongolSky';
import { altitude, azimuth, equatorial } from './horizon';

const D = Math.PI / 180, OBL = 23.4393 * D;
/** Lake Khuvsgul */
export const HOME = { lat: 50.6, lon: 100.3 };
/** where the visitor stands on each world */
const LAT: Record<string, number> = { mercury: 31, moon: 13, mars: 18, jupiter: 7, saturn: 24, uranus: 24, neptune: 30 };
/** how clearly the stars show: thick clouds and haze hide them completely */
export const CLARITY: Record<string, number> = { venus: 0, titan: 0, mars: 0.9, earth: 0.95, jupiter: 0.85, saturn: 0.85, uranus: 0.8, neptune: 0.85 };
export const clarity = (id: string) => CLARITY[id] ?? 1;

/** scene (ecliptic) → equatorial */
export const toEqu = (p: Vector3) => { const x = p.x, y = -p.z, z = p.y; return new Vector3(x, y * Math.cos(OBL) - z * Math.sin(OBL), y * Math.sin(OBL) + z * Math.cos(OBL)); };

/** Equatorial → local (x east, y up, z south). `hour` = hours from 18:00 on Earth, elsewhere -6…6 twelfths of the night around midnight. */
export function localSky(id: string, hour: number, evening: number): Matrix4 {
    let pole = new Vector3(0, 0, 1), lat = HOME.lat, L: number;
    const t = id === 'earth' ? dateToDays(evening + hour * 3_600_000) : dateToDays(Date.now());
    let node = new Vector3(1, 0, 0), side = new Vector3(0, 1, 0);
    if (id === 'earth') L = (gmstDeg(t) + HOME.lon) * D;
    else {
        const home = moonParent(id) ?? id, w = WORLDS[home];
        if (w) { pole = equatorial(w.pole[0], w.pole[1]); node = equatorial(w.pole[0] + 90, 0); side = new Vector3().crossVectors(pole, node).normalize(); }
        const sun = toEqu(getPositions(t)[home].clone().negate()).normalize(), dec = Math.asin(sun.dot(pole)) / D;
        lat = LAT[id] ?? 4;
        if (Math.abs(lat + dec) > Math.abs(-lat + dec)) lat = -lat;           // the half of the planet that has night now
        L = Math.atan2(sun.dot(side), sun.dot(node)) + Math.PI + (hour - 7) * 15 * D;
    }
    const sL = Math.sin(L), cL = Math.cos(L), sp = Math.sin(lat * D), cp = Math.cos(lat * D);
    const local = new Matrix4().set(-sL, cL, 0, 0, cp * cL, cp * sL, sp, 0, sp * cL, sp * sL, -cp, 0, 0, 0, 0, 1);
    const body = new Matrix4().set(node.x, node.y, node.z, 0, side.x, side.y, side.z, 0, pole.x, pole.y, pole.z, 0, 0, 0, 0, 1);
    return local.multiply(body);
}

/** local → the ecliptic scene axes that the Milky Way photograph uses */
export function localToScene(m: Matrix4) {
    const inv = new Matrix3().setFromMatrix4(m).transpose(), c = Math.cos(OBL), s = Math.sin(OBL);
    return new Matrix3().set(1, 0, 0, 0, -s, c, 0, -c, -s).multiply(inv);
}

const ABS: Record<string, number> = { mercury: -0.4, venus: -4.4, earth: -3.9, mars: -1.5, jupiter: -9.4, saturn: -9.2, uranus: -7.2, neptune: -6.9 };
/** The other planets as they look from here: direction (equatorial) and brightness */
export function wanderers(id: string, t: number) {
    const P = getPositions(t), here = P[moonParent(id) ?? id];
    return Object.keys(ABS).filter(k => k !== (moonParent(id) ?? id) && !(id === 'moon' && k === 'earth')).map(k => {
        const d = P[k].clone().sub(here), dist = d.length() / 100, r = P[k].length() / 100, cos = d.clone().normalize().dot(P[k].clone().normalize());
        return { id: k, dir: toEqu(d).normalize(), mag: ABS[k] + 5 * Math.log10(r * dist) - 2.5 * Math.log10(Math.max(0.02, (1 + cos) / 2)) };
    }).filter(x => x.mag < 5.6);
}

export function figureAt(id: string, m: Matrix4) {
    const f = FIGURES.find(x => x.id === id)!, c = new Vector3();
    (f.centre ?? f.stars.map((_, i) => i)).forEach(i => c.add(equatorial(f.stars[i].ra, f.stars[i].dec)));
    c.normalize().applyMatrix4(m);
    return { alt: altitude(c), az: azimuth(c) };
}
/** Where the Sun stands on Earth's sky */
export function sunAlt(hour: number, evening: number) { const t = dateToDays(evening + hour * 3_600_000); return altitude(toEqu(getPositions(t).earth.clone().negate()).normalize().applyMatrix4(localSky('earth', hour, evening))); }
