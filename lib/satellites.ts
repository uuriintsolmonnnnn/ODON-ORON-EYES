import { json2satrec, propagate, gstime, eciToGeodetic, SatRec } from 'satellite.js';
import { Vector3 } from 'three';
import { geo, OBSERVER } from './events';
import { dateToDays } from './kepler';
import type { Lang } from './store';

type Bi = Record<Lang, string>;
const b = (mn: string, en: string): Bi => ({ mn, en });
export type GroupId = 'mongolia' | 'station' | 'telescope' | 'gps' | 'bright';

export const GROUPS: Record<GroupId, { name: Bi; color: string; about: Bi }> = {
    mongolia: { name: b('Монголын дагуул', 'Mongolian satellites'), color: '#ff7d5c', about: b('Монголын ONDO Space компанийн жижиг дагуул. Сүлжээгүй газраас мал, машины байршлын мэдээ дамжуулах зорилготой.', 'A small satellite of the Mongolian company ONDO Space, meant to relay data about herds and vehicles from places without a network.') },
    station: { name: b('Сансрын станц', 'Space stations'), color: '#ffd27a', about: b('Сансрын станц, эсвэл түүнд залгагдсан хөлөг.', 'A space station, or a craft that travels with one.') },
    telescope: { name: b('Сансрын дуран', 'Space telescopes'), color: '#c9a8ff', about: b('Агаар мандлын гаднаас одод, гаригуудыг ажигладаг дуран.', 'A telescope watching stars and planets from above the air.') },
    gps: { name: b('GPS', 'GPS'), color: '#7fd6a8', about: b('Утсанд чинь хаана байгааг чинь хэлж өгдөг дохиог эндээс илгээдэг.', 'It sends the signals that tell your phone where you are.') },
    bright: { name: b('Нүдээр харагддаг', 'Visible by eye'), color: '#9cc7ff', about: b('Тод дагуул, эсвэл пуужингийн үлдсэн хэсэг. Нарны гэрэл ойхоор нь нүдээр харж болно.', 'A bright satellite or a spent rocket. It shines by reflected sunlight, so you can see it by eye.') },
};

/** The ones people ask about first */
export const KNOWN: Record<string, { name: Bi; about: Bi }> = {
    '25544': { name: b('Олон улсын сансрын станц', 'International Space Station'), about: b('Хүмүүс 2000 оноос хойш тасралтгүй амьдарч байгаа станц. Шөнийн тэнгэрт хурдан хөдлөх маш тод од шиг харагдана.', 'People have lived here without a break since 2000. At night it looks like a very bright, fast-moving star.') },
    '48274': { name: b('Тэнгэрийн ордон станц', 'Tiangong space station'), about: b('Хятадын сансрын станц. Гурван хүний баг ээлжлэн ажилладаг.', 'China’s space station, home to crews of three.') },
    '20580': { name: b('Хаббл дуран', 'Hubble Space Telescope'), about: b('1990 оноос хойш ажиллаж байгаа дуран. Сансрын хамгийн алдартай зургуудыг авсан.', 'At work since 1990, it took many of the most famous pictures of space.') },
    '43435': { name: b('TESS дуран', 'TESS telescope'), about: b('Оддын гэрлийн өчүүхэн өөрчлөлтийг хэмждэг. Энэ сайтын судалгаа TESS-ийн өгөгдлийг ашигласан.', 'It measures tiny changes in starlight. The research on this site uses its data.') },
};

export interface Sat { id: string; raw: string; group: GroupId; rec: SatRec; name: Bi; about: Bi; periodMin: number }
export const RE = 6378.137;
const D = Math.PI / 180;

export function buildSats(rows: Record<string, string>[]): Sat[] {
    const out: Sat[] = [];
    for (const r of rows) {
        try {
            const rec = json2satrec(r as never);
            if (rec.error) continue;
            const id = String(r.NORAD_CAT_ID), k = KNOWN[id], group = (r.group in GROUPS ? r.group : 'bright') as GroupId;
            out.push({ id, raw: r.OBJECT_NAME, group, rec, name: k?.name ?? b(r.OBJECT_NAME, r.OBJECT_NAME), about: k?.about ?? GROUPS[group].about, periodMin: 1440 / Number(r.MEAN_MOTION) });
        } catch { /* skip a broken row */ }
    }
    return out;
}

/** Position in Earth radii: x and z in the equator plane, y toward the north pole (stars fixed) */
export function eci(s: Sat, when: Date, out = new Vector3()): Vector3 | null {
    const p = propagate(s.rec, when)?.position;
    if (!p || typeof p === 'boolean' || !Number.isFinite(p.x)) return null;
    return out.set(p.x / RE, p.z / RE, -p.y / RE);
}

export interface Now { altKm: number; kmh: number; lat: number; lon: number }
export function nowAt(s: Sat, when: Date): Now | null {
    const pv = propagate(s.rec, when);
    if (!pv || !pv.position || typeof pv.position === 'boolean' || !pv.velocity || typeof pv.velocity === 'boolean') return null;
    const g = eciToGeodetic(pv.position, gstime(when)), v = pv.velocity;
    return { altKm: g.height, kmh: Math.hypot(v.x, v.y, v.z) * 3600, lat: g.latitude / D, lon: ((g.longitude / D + 540) % 360) - 180 };
}

/** Direction of the Sun in the same frame as eci() */
export function sunDir(when: Date, out = new Vector3()) {
    const v = geo('sun', dateToDays(when.getTime())), e = 23.4393 * D;
    const y = v.y * Math.cos(e) - v.z * Math.sin(e), z = v.y * Math.sin(e) + v.z * Math.cos(e);
    return out.set(v.x, z, -y).normalize();
}

/** Ulaanbaatar in that frame (sea level is near enough for passes) */
export function observer(when: Date, out = new Vector3()) {
    const f = 1 / 298.257, e2 = f * (2 - f), la = OBSERVER.lat * D, th = gstime(when) + OBSERVER.lon * D, C = 1 / Math.sqrt(1 - e2 * Math.sin(la) ** 2);
    return out.set(C * Math.cos(la) * Math.cos(th), C * (1 - e2) * Math.sin(la), -C * Math.cos(la) * Math.sin(th));
}
function up(when: Date, out = new Vector3()) { const la = OBSERVER.lat * D, th = gstime(when) + OBSERVER.lon * D; return out.set(Math.cos(la) * Math.cos(th), Math.sin(la), -Math.cos(la) * Math.sin(th)); }

const A = new Vector3(), O = new Vector3(), U = new Vector3(), Q = new Vector3();
export function look(s: Sat, when: Date): { alt: number; az: number } | null {
    if (!eci(s, when, A)) return null;
    observer(when, O); up(when, U);
    const d = A.sub(O).normalize(), alt = Math.asin(d.dot(U)) / D;
    const th = gstime(when) + OBSERVER.lon * D;
    const east = Q.set(-Math.sin(th), 0, -Math.cos(th)), e = d.dot(east), north = Q.crossVectors(U, east), n = d.dot(north);
    return { alt, az: (Math.atan2(e, n) / D + 360) % 360 };
}

/** Is it in sunlight, outside Earth's shadow? */
export function sunlit(s: Sat, when: Date) {
    const p = eci(s, when, new Vector3());
    if (!p) return false;
    const sun = sunDir(when), along = p.dot(sun);
    return along > 0 || p.addScaledVector(sun, -along).length() > 1;
}
export function dark(when: Date) { return sunDir(when).dot(up(when)) < Math.sin(-6 * D); }

export interface Pass { start: Date; peak: Date; end: Date; maxAlt: number; fromAz: number; toAz: number; visible: boolean }
/** The next times it climbs at least 10° above the horizon of Ulaanbaatar */
export function passes(s: Sat, from: Date, hours = 72, want = 3): Pass[] {
    const out: Pass[] = [], step = 30_000;
    let cur: Pass | null = null;
    for (let t = from.getTime(), end = t + hours * 3_600_000; t < end && out.length < want; t += step) {
        const w = new Date(t), l = look(s, w);
        if (!l) return out;
        if (l.alt >= 10) {
            cur ??= { start: w, peak: w, end: w, maxAlt: -1, fromAz: l.az, toAz: l.az, visible: false };
            if (l.alt > cur.maxAlt) { cur.maxAlt = l.alt; cur.peak = w; }
            cur.end = w; cur.toAz = l.az;
            if (!cur.visible && dark(w) && sunlit(s, w)) cur.visible = true;
        } else if (cur) { out.push(cur); cur = null; }
        else if (l.alt < -30) t += step;     // far below: hurry a little
    }
    return out;
}
