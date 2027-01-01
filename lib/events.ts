/**
 * Sky-events engine.
 *
 * Works out — from the same ephemeris that drives the 3D view — what is
 * happening in the sky over a date range: Moon phases, supermoons, planet
 * oppositions, greatest elongations, planet–planet and Moon–planet
 * conjunctions, equinoxes/solstices, Earth's perihelion/aphelion, eclipse
 * candidates and meteor-shower peaks. For each event it also computes when and
 * where to look from Ulaanbaatar.
 *
 * Accuracy: positions are good to ~arc-minutes (planets) and ~0.2° (Moon);
 * times to well under an hour. Eclipse entries are flagged `verify: true`.
 */
import { SOLAR_SYSTEM_DATA } from './data';
import { jplPosition, moonPosition, gmstDeg, daysToDate, dateToDays, KM_PER_AU, Vector3 } from './kepler';

const D2R = Math.PI / 180;
const OBL = 23.4392911 * D2R;

export const OBSERVER = { name: { mn: 'Улаанбаатар', en: 'Ulaanbaatar' }, lat: 47.9184, lon: 106.9177, utcOffsetH: 8 };

export const NAMES: Record<string, { mn: string; en: string }> = {
    sun: { mn: 'Нар', en: 'Sun' },
    mercury: { mn: 'Буд', en: 'Mercury' },
    venus: { mn: 'Сугар', en: 'Venus' },
    earth: { mn: 'Дэлхий', en: 'Earth' },
    moon: { mn: 'Сар', en: 'Moon' },
    mars: { mn: 'Ангараг', en: 'Mars' },
    jupiter: { mn: 'Бархасбадь', en: 'Jupiter' },
    saturn: { mn: 'Санчир', en: 'Saturn' },
    uranus: { mn: 'Тэнгэрийн ван', en: 'Uranus' },
    neptune: { mn: 'Далай ван', en: 'Neptune' },
};

type Bi = { mn: string; en: string };

export interface Visibility {
    localTime: string;        // "21:30" Ulaanbaatar time
    altitudeDeg: number;
    azimuthDeg: number;
    direction: Bi;
    when: Bi;                 // evening / morning / all night
    nakedEye: boolean;
}

export interface SkyEvent {
    id: string;
    type: 'moon-phase' | 'supermoon' | 'opposition' | 'elongation' | 'conjunction' | 'moon-conjunction'
    | 'season' | 'perihelion' | 'aphelion' | 'eclipse' | 'meteor-shower' | 'closest-approach';
    /** UTC instant */
    utc: string;
    /** days since J2000 (for the 3D view) */
    days: number;
    bodies: string[];
    title: Bi;
    summary: Bi;
    /** 1 (minor) … 10 (don't miss) */
    score: number;
    data: Record<string, number | string | boolean>;
    visibility?: Visibility;
    /** needs checking against an authoritative source before publishing */
    verify?: boolean;
}

/* ------------------------------------------------------------------ */
/* Geometry                                                            */
/* ------------------------------------------------------------------ */

const sub = (a: Vector3, b: Vector3): Vector3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const len = (a: Vector3) => Math.hypot(a.x, a.y, a.z);
const ang = (a: Vector3, b: Vector3) => {
    const c = (a.x * b.x + a.y * b.y + a.z * b.z) / (len(a) * len(b));
    return Math.acos(Math.max(-1, Math.min(1, c))) / D2R;
};
const wrap360 = (x: number) => ((x % 360) + 360) % 360;
const wrap180 = (x: number) => { const y = wrap360(x); return y > 180 ? y - 360 : y; };

function helio(id: string, t: number): Vector3 {
    const b = SOLAR_SYSTEM_DATA[id];
    return b.jpl ? jplPosition(b.jpl, t) : { x: 0, y: 0, z: 0 };
}

/** Geocentric ecliptic J2000 vector (AU) */
export function geo(id: string, t: number): Vector3 {
    if (id === 'moon') return moonPosition(t);
    const E = helio('earth', t);
    if (id === 'sun') return { x: -E.x, y: -E.y, z: -E.z };
    return sub(helio(id, t), E);
}

export const eclLon = (v: Vector3) => wrap360(Math.atan2(v.y, v.x) / D2R);
export const eclLat = (v: Vector3) => Math.asin(v.z / len(v)) / D2R;
export const separation = (a: string, b: string, t: number) => ang(geo(a, t), geo(b, t));
export const elongation = (id: string, t: number) => separation(id, 'sun', t);
export const distanceAU = (id: string, t: number) => len(geo(id, t));
/** Illuminated fraction of a body as seen from Earth */
export function illumination(id: string, t: number) {
    if (id === 'moon') return (1 - Math.cos(elongation('moon', t) * D2R)) / 2;
    const g = geo(id, t), h = helio(id, t);
    const phase = ang({ x: -g.x, y: -g.y, z: -g.z }, { x: -h.x, y: -h.y, z: -h.z }); // Sun–body–Earth
    return (1 + Math.cos(phase * D2R)) / 2;
}

/** Altitude / azimuth (deg) from the observer, with lunar parallax */
export function altAz(id: string, t: number, obs = OBSERVER) {
    const v = geo(id, t);
    const r = len(v);
    const xe = v.x, ye = v.y * Math.cos(OBL) - v.z * Math.sin(OBL), ze = v.y * Math.sin(OBL) + v.z * Math.cos(OBL);
    const ra = Math.atan2(ye, xe), dec = Math.asin(ze / r);
    const lst = (gmstDeg(t) + obs.lon) * D2R;
    const H = lst - ra, phi = obs.lat * D2R;
    let alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
    const az = Math.atan2(-Math.cos(dec) * Math.sin(H), Math.sin(dec) * Math.cos(phi) - Math.cos(dec) * Math.sin(phi) * Math.cos(H));
    if (id === 'moon') alt -= Math.asin(6378.14 / (r * KM_PER_AU)) * Math.cos(alt);
    return { alt: alt / D2R, az: wrap360(az / D2R) };
}

const DIRS: Bi[] = [
    { mn: 'хойд', en: 'north' }, { mn: 'зүүн хойд', en: 'northeast' }, { mn: 'зүүн', en: 'east' }, { mn: 'зүүн өмнө', en: 'southeast' },
    { mn: 'өмнө', en: 'south' }, { mn: 'баруун өмнө', en: 'southwest' }, { mn: 'баруун', en: 'west' }, { mn: 'баруун хойд', en: 'northwest' },
];
export const compass = (az: number) => DIRS[Math.round(wrap360(az) / 45) % 8];

const NAKED_EYE = new Set(['moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn']);

/** Best moment to look on the night around `t` (Ulaanbaatar). */
export function visibility(id: string, t: number, obs = OBSERVER): Visibility | undefined {
    // local midnight nearest t
    const DAY = 86_400_000, off = obs.utcOffsetH * 3_600_000;
    const localMs = daysToDate(t).getTime() + off;
    const midnight = dateToDays(Math.round(localMs / DAY) * DAY - off); // nearest local midnight
    let best: { t: number; alt: number; az: number } | null = null;
    let evening = false, morning = false;
    for (let h = -7; h <= 7; h += 0.25) {
        const tt = midnight + h / 24;
        if (altAz('sun', tt, obs).alt > -10) continue;
        const p = altAz(id, tt, obs);
        if (p.alt > 8) { if (h < 0) evening = true; else morning = true; }
        if (!best || p.alt > best.alt) best = { t: tt, ...p };
    }
    if (!best || best.alt < 8) return undefined;
    const lt = daysToDate(best.t + obs.utcOffsetH / 24);
    const hh = String(lt.getUTCHours()).padStart(2, '0'), mm = String(Math.round(lt.getUTCMinutes() / 15) * 15 % 60).padStart(2, '0');
    const when: Bi = evening && morning ? { mn: 'шөнөжин', en: 'all night' }
        : evening ? { mn: 'орой', en: 'in the evening' } : { mn: 'үүрээр', en: 'before dawn' };
    return {
        localTime: `${hh}:${mm}`,
        altitudeDeg: Math.round(best.alt),
        azimuthDeg: Math.round(best.az),
        direction: compass(best.az),
        when,
        nakedEye: NAKED_EYE.has(id),
    };
}

/* ------------------------------------------------------------------ */
/* Root finding helpers                                                */
/* ------------------------------------------------------------------ */

/** Times where f (wrapped to ±180°) crosses zero, in either direction. */
function crossings(f: (t: number) => number, t0: number, t1: number, step: number) {
    const out: number[] = [];
    let a = t0, fa = f(a);
    for (let b = t0 + step; b <= t1; b += step) {
        const fb = f(b);
        if (Math.sign(fa) !== Math.sign(fb) && Math.abs(fb - fa) < 90) {
            let lo = a, hi = b;
            const up = fa < 0;
            for (let k = 0; k < 40; k++) {
                const m = (lo + hi) / 2;
                if ((f(m) < 0) === up) lo = m; else hi = m;
            }
            out.push((lo + hi) / 2);
        }
        a = b; fa = fb;
    }
    return out;
}

/** Local minima of f (golden-section refined). */
function minima(f: (t: number) => number, t0: number, t1: number, step: number) {
    const out: { t: number; v: number }[] = [];
    let p = f(t0 - step), c = f(t0);
    for (let t = t0; t <= t1; t += step) {
        const n = f(t + step);
        if (c < p && c <= n) {
            let lo = t - step, hi = t + step;
            const g = 0.381966;
            for (let k = 0; k < 40; k++) {
                const m1 = lo + g * (hi - lo), m2 = hi - g * (hi - lo);
                if (f(m1) < f(m2)) hi = m2; else lo = m1;
            }
            const tm = (lo + hi) / 2;
            out.push({ t: tm, v: f(tm) });
        }
        p = c; c = n;
    }
    return out;
}

const iso = (t: number) => daysToDate(t).toISOString();
const fmtKm = (au: number) => Math.round(au * KM_PER_AU).toLocaleString('en-US');

/* ------------------------------------------------------------------ */
/* Event finders                                                       */
/* ------------------------------------------------------------------ */

const PHASES: { deg: number; mn: string; en: string; score: number }[] = [
    { deg: 0, mn: 'Шинэ сар', en: 'New Moon', score: 3 },
    { deg: 90, mn: 'Сарны эхний хагас', en: 'First Quarter Moon', score: 2 },
    { deg: 180, mn: 'Тэргэл сар', en: 'Full Moon', score: 4 },
    { deg: 270, mn: 'Сарны сүүлийн хагас', en: 'Last Quarter Moon', score: 2 },
];

// Traditional full-moon names (Northern Hemisphere, by month of the full moon)
const FULL_MOON_NAMES = ['Wolf', 'Snow', 'Worm', 'Pink', 'Flower', 'Strawberry', 'Buck', 'Sturgeon', 'Harvest', "Hunter's", 'Beaver', 'Cold'];

function moonPhases(t0: number, t1: number): SkyEvent[] {
    const out: SkyEvent[] = [];
    for (const ph of PHASES) {
        const f = (t: number) => wrap180(eclLon(geo('moon', t)) - eclLon(geo('sun', t)) - ph.deg);
        for (const t of crossings(f, t0, t1, 0.5)) {
            const distKm = distanceAU('moon', t) * KM_PER_AU;
            const latMoon = eclLat(geo('moon', t));
            const ev: SkyEvent = {
                id: `phase-${ph.deg}-${iso(t).slice(0, 10)}`, type: 'moon-phase', utc: iso(t), days: t, bodies: ['moon'],
                title: { mn: ph.mn, en: ph.en },
                summary: { mn: `${ph.mn}. Сар Дэлхийгээс ${Math.round(distKm).toLocaleString('en-US')} км зайд.`, en: `${ph.en}. The Moon is ${Math.round(distKm).toLocaleString('en-US')} km from Earth.` },
                score: ph.score,
                data: { distanceKm: Math.round(distKm), moonLatDeg: +latMoon.toFixed(2) },
            };
            if (ph.deg === 180) {
                const month = daysToDate(t).getUTCMonth();
                ev.data.traditionalName = FULL_MOON_NAMES[month] + ' Moon';
                ev.visibility = visibility('moon', t);
                if (distKm < 360_000) {
                    ev.type = 'supermoon'; ev.score = 8;
                    ev.title = { mn: 'Супер сар (тэргэл)', en: 'Supermoon' };
                    ev.summary = { mn: `Тэргэл сар Дэлхийд ойртсон үетэйгээ давхцаж, ердийнхөөс том, гэрэлтэй харагдана (${Math.round(distKm).toLocaleString('en-US')} км).`, en: `The full Moon coincides with a close approach to Earth (${Math.round(distKm).toLocaleString('en-US')} km), so it looks bigger and brighter than usual.` };
                }
                if (Math.abs(latMoon) < 1.0) {
                    out.push({
                        id: `lunar-eclipse-${iso(t).slice(0, 10)}`, type: 'eclipse', utc: iso(t), days: t, bodies: ['moon', 'earth', 'sun'],
                        title: { mn: 'Сар хиртэлт (боломжит)', en: 'Lunar eclipse (candidate)' },
                        summary: { mn: 'Тэргэл сар зангилаа цэгийн ойролцоо байгаа тул сар хиртэх боломжтой.', en: 'The full Moon is near a node of its orbit, so a lunar eclipse is possible.' },
                        score: 10, data: { moonLatDeg: +latMoon.toFixed(2) }, verify: true, visibility: visibility('moon', t),
                    });
                }
            }
            if (ph.deg === 0) {
                ev.summary = { mn: 'Шинэ сар гарах үед тэнгэр харанхуй байдаг тул од ажиглахад хамгийн тохиромжтой.', en: 'New Moon, the darkest skies of the month, perfect for stargazing.' };
                if (Math.abs(latMoon) < 1.4) {
                    out.push({
                        id: `solar-eclipse-${iso(t).slice(0, 10)}`, type: 'eclipse', utc: iso(t), days: t, bodies: ['sun', 'moon'],
                        title: { mn: 'Нар хиртэлт (боломжит)', en: 'Solar eclipse (candidate)' },
                        summary: { mn: 'Шинэ сар нарны яг өмнүүр өнгөрч магадгүй тул Дэлхийн аль нэг хэсэгт нар хиртэх боломжтой.', en: 'New Moon near a node, a solar eclipse is possible somewhere on Earth.' },
                        score: 9, data: { moonLatDeg: +latMoon.toFixed(2) }, verify: true,
                    });
                }
            }
            out.push(ev);
        }
    }
    return out;
}

function oppositions(t0: number, t1: number): SkyEvent[] {
    const out: SkyEvent[] = [];
    for (const id of ['mars', 'jupiter', 'saturn', 'uranus', 'neptune']) {
        const f = (t: number) => wrap180(eclLon(geo(id, t)) - eclLon(geo('sun', t)) - 180);
        for (const t of crossings(f, t0, t1, 2)) {
            const au = distanceAU(id, t);
            const n = NAMES[id];
            out.push({
                id: `opp-${id}-${iso(t).slice(0, 10)}`, type: 'opposition', utc: iso(t), days: t, bodies: [id, 'earth', 'sun'],
                title: { mn: `${n.mn} эсрэг байрлалд`, en: `${n.en} at opposition` },
                summary: {
                    mn: `${n.mn} нарны яг эсрэг талд ирж, шөнөжин харагдана. Энэ жилдээ хамгийн гэрэлтэй, ойр (${au.toFixed(2)} AU) байх үе.`,
                    en: `${n.en} sits directly opposite the Sun, up all night and at its brightest and closest for the year (${au.toFixed(2)} AU).`,
                },
                score: ['mars', 'jupiter', 'saturn'].includes(id) ? 10 : 6,
                data: { distanceAU: +au.toFixed(3), distanceKm: fmtKm(au) },
                visibility: visibility(id, t),
            });
        }
    }
    // Mars closest approach
    for (const m of minima((t) => distanceAU('mars', t), t0, t1, 2)) {
        if (m.v > 0.8) continue;
        out.push({
            id: `mars-close-${iso(m.t).slice(0, 10)}`, type: 'closest-approach', utc: iso(m.t), days: m.t, bodies: ['mars', 'earth'],
            title: { mn: 'Ангараг Дэлхийд хамгийн ойр', en: 'Mars closest to Earth' },
            summary: { mn: `Ангараг Дэлхийгээс ${fmtKm(m.v)} км зайд ирнэ.`, en: `Mars comes within ${fmtKm(m.v)} km of Earth.` },
            score: 9, data: { distanceAU: +m.v.toFixed(3) }, visibility: visibility('mars', m.t),
        });
    }
    return out;
}

function elongations(t0: number, t1: number): SkyEvent[] {
    const out: SkyEvent[] = [];
    for (const id of ['mercury', 'venus']) {
        for (const m of minima((t) => -elongation(id, t), t0, t1, 1)) {
            const e = -m.v;
            const east = wrap180(eclLon(geo(id, m.t)) - eclLon(geo('sun', m.t))) > 0;
            const n = NAMES[id];
            out.push({
                id: `elong-${id}-${iso(m.t).slice(0, 10)}`, type: 'elongation', utc: iso(m.t), days: m.t, bodies: [id, 'sun'],
                title: east
                    ? { mn: `${n.mn} оройн тэнгэрт хамгийн өндөр`, en: `${n.en} at greatest eastern elongation` }
                    : { mn: `${n.mn} үүрийн тэнгэрт хамгийн өндөр`, en: `${n.en} at greatest western elongation` },
                summary: east
                    ? { mn: `${n.mn} нараас ${e.toFixed(1)}° зайд байна. Нар жаргасны дараа баруун тэнгэрт харах хамгийн сайн үе.`, en: `${n.en} is ${e.toFixed(1)}° from the Sun, the best time to catch it in the western sky after sunset.` }
                    : { mn: `${n.mn} нараас ${e.toFixed(1)}° зайд байна. Нар мандахаас өмнө зүүн тэнгэрт харах хамгийн сайн үе.`, en: `${n.en} is ${e.toFixed(1)}° from the Sun, the best time to catch it in the eastern sky before sunrise.` },
                score: id === 'venus' ? 7 : 6,
                data: { elongationDeg: +e.toFixed(1), side: east ? 'evening' : 'morning', illumination: +illumination(id, m.t).toFixed(2) },
                visibility: visibility(id, m.t),
            });
        }
    }
    return out;
}

function conjunctions(t0: number, t1: number): SkyEvent[] {
    const out: SkyEvent[] = [];
    const planets = ['mercury', 'venus', 'mars', 'jupiter', 'saturn'];
    for (let i = 0; i < planets.length; i++) {
        for (let j = i + 1; j < planets.length; j++) {
            const a = planets[i], b = planets[j];
            for (const m of minima((t) => separation(a, b, t), t0, t1, 1)) {
                if (m.v > 3 || elongation(a, m.t) < 15) continue;
                out.push({
                    id: `conj-${a}-${b}-${iso(m.t).slice(0, 10)}`, type: 'conjunction', utc: iso(m.t), days: m.t, bodies: [a, b],
                    title: { mn: `${NAMES[a].mn} ба ${NAMES[b].mn} ойртоно`, en: `${NAMES[a].en}–${NAMES[b].en} conjunction` },
                    summary: {
                        mn: `Тэнгэрт ${NAMES[a].mn}, ${NAMES[b].mn} хоёр хоорондоо ердөө ${m.v.toFixed(1)}° зайтай харагдана.`,
                        en: `${NAMES[a].en} and ${NAMES[b].en} appear just ${m.v.toFixed(1)}° apart in the sky.`,
                    },
                    score: m.v < 1 ? 9 : m.v < 2 ? 7 : 5,
                    data: { separationDeg: +m.v.toFixed(2) },
                    visibility: visibility(a, m.t),
                });
            }
        }
    }
    for (const p of planets) {
        for (const m of minima((t) => separation('moon', p, t), t0, t1, 0.25)) {
            if (m.v > 4 || elongation(p, m.t) < 15) continue;
            const ill = illumination('moon', m.t);
            out.push({
                id: `mconj-${p}-${iso(m.t).slice(0, 10)}`, type: 'moon-conjunction', utc: iso(m.t), days: m.t, bodies: ['moon', p],
                title: { mn: `Сар ба ${NAMES[p].mn} ойртоно`, en: `Moon meets ${NAMES[p].en}` },
                summary: {
                    mn: `${Math.round(ill * 100)}% гэрэлтсэн Сар, ${NAMES[p].mn} хоёрын хоорондох зай тэнгэрт ердөө ${m.v.toFixed(1)}° болно.`,
                    en: `A ${Math.round(ill * 100)}%-lit Moon passes ${m.v.toFixed(1)}° from ${NAMES[p].en}.`,
                },
                score: m.v < 1 ? 8 : m.v < 2.5 ? 6 : 4,
                data: { separationDeg: +m.v.toFixed(2), moonIllumination: +ill.toFixed(2) },
                visibility: visibility(p, m.t),
            });
        }
    }
    return out;
}

function seasons(t0: number, t1: number): SkyEvent[] {
    const out: SkyEvent[] = [];
    const S: { deg: number; mn: string; en: string; smn: string; sen: string }[] = [
        { deg: 0, mn: 'Хаврын тэгшин', en: 'March equinox', smn: 'Өдөр шөнө тэнцэж, хойд хагас бөмбөрцөгт хавар эхэлнэ.', sen: 'Day and night are nearly equal, spring begins in the Northern Hemisphere.' },
        { deg: 90, mn: 'Зуны туйл', en: 'June solstice', smn: 'Жилийн хамгийн урт өдөр.', sen: 'The longest day of the year in the Northern Hemisphere.' },
        { deg: 180, mn: 'Намрын тэгшин', en: 'September equinox', smn: 'Өдөр шөнө тэнцэж, намар эхэлнэ.', sen: 'Day and night are nearly equal, autumn begins in the Northern Hemisphere.' },
        { deg: 270, mn: 'Өвлийн туйл', en: 'December solstice', smn: 'Жилийн хамгийн богино өдөр, хамгийн урт шөнө. Од ажиглахад хамгийн тохиромжтой үе.', sen: 'The shortest day and longest night of the year in the Northern Hemisphere.' },
    ];
    for (const s of S) {
        // equinoxes/solstices are defined against the equinox OF DATE → add precession since J2000
        const lonOfDate = (t: number) => eclLon(geo('sun', t)) + 1.3969713 * (t / 36525);
        for (const t of crossings((t) => wrap180(lonOfDate(t) - s.deg), t0, t1, 2)) {
            out.push({
                id: `season-${s.deg}-${iso(t).slice(0, 10)}`, type: 'season', utc: iso(t), days: t, bodies: ['earth', 'sun'],
                title: { mn: s.mn, en: s.en }, summary: { mn: s.smn, en: s.sen }, score: 7, data: { sunLonDeg: s.deg },
            });
        }
    }
    for (const m of minima((t) => distanceAU('sun', t), t0, t1, 2)) {
        out.push({
            id: `perihelion-${iso(m.t).slice(0, 10)}`, type: 'perihelion', utc: iso(m.t), days: m.t, bodies: ['earth', 'sun'],
            title: { mn: 'Дэлхий нарт хамгийн ойр', en: 'Earth at perihelion' },
            summary: { mn: `Өвөл дунд байхад Дэлхий нарт хамгийн ойр (${fmtKm(m.v)} км) ирдэг. Улирал нарнаас хэр хол байгаагаас биш, Дэлхийн тэнхлэг хазайсан байдгаас болж солигддогийг энэ харуулдаг.`, en: `Earth is closest to the Sun (${fmtKm(m.v)} km) in the middle of northern winter, proof that seasons come from axial tilt, not distance.` },
            score: 5, data: { distanceAU: +m.v.toFixed(5) },
        });
    }
    for (const m of minima((t) => -distanceAU('sun', t), t0, t1, 2)) {
        out.push({
            id: `aphelion-${iso(m.t).slice(0, 10)}`, type: 'aphelion', utc: iso(m.t), days: m.t, bodies: ['earth', 'sun'],
            title: { mn: 'Дэлхий нараас хамгийн хол', en: 'Earth at aphelion' },
            summary: { mn: `Зуны дунд Дэлхий нараас хамгийн хол (${fmtKm(-m.v)} км) байна.`, en: `Earth is farthest from the Sun (${fmtKm(-m.v)} km) in the middle of northern summer.` },
            score: 4, data: { distanceAU: +(-m.v).toFixed(5) },
        });
    }
    return out;
}

// Annual meteor-shower peaks (IMO; peak dates shift by ≤1 day year to year — verify)
const SHOWERS: { name: Bi; month: number; day: number; zhr: number }[] = [
    { name: { mn: 'Квадрантид', en: 'Quadrantids' }, month: 0, day: 3, zhr: 110 },
    { name: { mn: 'Лирид', en: 'Lyrids' }, month: 3, day: 22, zhr: 18 },
    { name: { mn: 'Эта Аквариид', en: 'Eta Aquariids' }, month: 4, day: 6, zhr: 50 },
    { name: { mn: 'Персеид', en: 'Perseids' }, month: 7, day: 12, zhr: 100 },
    { name: { mn: 'Орионид', en: 'Orionids' }, month: 9, day: 21, zhr: 20 },
    { name: { mn: 'Леонид', en: 'Leonids' }, month: 10, day: 17, zhr: 15 },
    { name: { mn: 'Геминид', en: 'Geminids' }, month: 11, day: 14, zhr: 150 },
];

function meteorShowers(t0: number, t1: number): SkyEvent[] {
    const out: SkyEvent[] = [];
    const y0 = daysToDate(t0).getUTCFullYear(), y1 = daysToDate(t1).getUTCFullYear();
    for (let y = y0; y <= y1; y++) {
        for (const s of SHOWERS) {
            const t = dateToDays(Date.UTC(y, s.month, s.day, 12)); // ~ peak night in Asia
            if (t < t0 || t > t1) continue;
            const ill = illumination('moon', t);
            const moonNote: Bi = ill < 0.35
                ? { mn: 'Сар бараг гэрэлгүй тул ажиглалтад маш тохиромжтой!', en: 'The Moon is mostly dark, so conditions are excellent!' }
                : ill > 0.75
                    ? { mn: `Гэвч ${Math.round(ill * 100)}% гэрэлтсэн сар бүдэг солируудыг дарна.`, en: `But a ${Math.round(ill * 100)}%-lit Moon will wash out fainter meteors.` }
                    : { mn: `Сар ${Math.round(ill * 100)}% гэрэлтэй.`, en: `The Moon is ${Math.round(ill * 100)}% lit.` };
            out.push({
                id: `meteor-${s.name.en.toLowerCase().replace(/\s/g, '-')}-${y}`, type: 'meteor-shower', utc: iso(t), days: t, bodies: ['earth'],
                title: { mn: `${s.name.mn} солирын бороо`, en: `${s.name.en} meteor shower peak` },
                summary: { mn: `Цагт ${s.zhr} хүртэлх солир (хамгийн тохиромжтой нөхцөлд). ${moonNote.mn}`, en: `Up to ${s.zhr} meteors per hour under ideal skies. ${moonNote.en}` },
                score: (s.zhr >= 100 ? 9 : s.zhr >= 40 ? 7 : 5) - (ill > 0.75 ? 2 : 0),
                data: { zhr: s.zhr, moonIllumination: +ill.toFixed(2) },
                verify: true,
            });
        }
    }
    return out;
}

/** All events between two dates (UTC ms), sorted by time. */
export function findEvents(fromMs: number, toMs: number): SkyEvent[] {
    const t0 = dateToDays(fromMs), t1 = dateToDays(toMs);
    return [
        ...moonPhases(t0, t1), ...oppositions(t0, t1), ...elongations(t0, t1),
        ...conjunctions(t0, t1), ...seasons(t0, t1), ...meteorShowers(t0, t1),
    ].sort((a, b) => a.days - b.days);
}

/** Planets visible tonight from the observer, brightest-ish first. */
export function tonight(atMs: number) {
    const t = dateToDays(atMs);
    return ['moon', 'venus', 'jupiter', 'mars', 'saturn', 'mercury']
        .map((id) => ({ id, vis: visibility(id, t) }))
        .filter((x) => x.vis) as { id: string; vis: Visibility }[];
}
