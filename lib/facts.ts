import type { Lang } from './store';

type Bi = Record<Lang, string>;
export type FactKey = 'mass' | 'gravity' | 'escape' | 'density' | 'pressure' | 'air' | 'tilt' | 'moons' | 'first';

export const FACT_LABELS: Record<FactKey, Bi> = {
    mass: { mn: 'Масс', en: 'Mass' },
    gravity: { mn: 'Таталцал', en: 'Gravity' },
    escape: { mn: 'Мултрах хурд', en: 'Escape speed' },
    density: { mn: 'Дундаж нягт', en: 'Mean density' },
    pressure: { mn: 'Агаарын даралт', en: 'Air pressure' },
    air: { mn: 'Агаар мандал', en: 'Atmosphere' },
    tilt: { mn: 'Тэнхлэгийн налуу', en: 'Axial tilt' },
    moons: { mn: 'Сарны тоо', en: 'Moons' },
    first: { mn: 'Анх хүрсэн хөлөг', en: 'First spacecraft' },
};

const b = (mn: string, en: string): Bi => ({ mn, en });
const n = (v: number, d = 0) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/,/g, '\u00a0');

interface Raw { mass: number; g: number; esc: number; rho: number; bar?: Bi; air: Bi; tilt?: number; moons?: number; first: Bi }

/**
 * NASA NSSDC Planetary Fact Sheets (mass relative to Earth, gravity including rotation,
 * escape speed, density, tilt, air). Moon counts: JPL Solar System Dynamics, December 2026.
 */
const RAW: Record<string, Raw> = {
    sun: { mass: 332_950, g: 274, esc: 617.7, rho: 1408, tilt: 7.25, air: b('Устөрөгч, гели', 'Hydrogen, helium'), first: b('Parker, 2021 он', 'Parker, 2021') },
    mercury: { mass: 0.055, g: 3.7, esc: 4.3, rho: 5429, tilt: 0.03, moons: 0, bar: b('Бараг байхгүй', 'Almost none'), air: b('Маш сийрэг хий', 'A trace of gas'), first: b('Mariner 10, 1974 он', 'Mariner 10, 1974') },
    venus: { mass: 0.815, g: 8.9, esc: 10.4, rho: 5243, tilt: 177.4, moons: 0, bar: b('Дэлхийнхээс 92 дахин их', '92 times Earth’s'), air: b('Нүүрсхүчлийн хий 96.5%', 'Carbon dioxide 96.5%'), first: b('Mariner 2, 1962 он', 'Mariner 2, 1962') },
    earth: { mass: 1, g: 9.8, esc: 11.2, rho: 5514, tilt: 23.4, moons: 1, bar: b('1 бар', '1 bar'), air: b('Азот 78%, хүчилтөрөгч 21%', 'Nitrogen 78%, oxygen 21%'), first: b('Sputnik 1, 1957 он', 'Sputnik 1, 1957') },
    moon: { mass: 0.0123, g: 1.6, esc: 2.4, rho: 3340, tilt: 6.7, bar: b('Бараг байхгүй', 'Almost none'), air: b('Маш сийрэг хий', 'A trace of gas'), first: b('Luna 2, 1959 он', 'Luna 2, 1959') },
    mars: { mass: 0.107, g: 3.7, esc: 5.0, rho: 3934, tilt: 25.2, moons: 2, bar: b('Дэлхийнхийн 1% хүрэхгүй', 'Under 1% of Earth’s'), air: b('Нүүрсхүчлийн хий 95%', 'Carbon dioxide 95%'), first: b('Mariner 4, 1965 он', 'Mariner 4, 1965') },
    jupiter: { mass: 317.8, g: 23.1, esc: 59.5, rho: 1326, tilt: 3.1, moons: 115, air: b('Устөрөгч 90%, гели 10%', 'Hydrogen 90%, helium 10%'), first: b('Pioneer 10, 1973 он', 'Pioneer 10, 1973') },
    saturn: { mass: 95.2, g: 9.0, esc: 35.5, rho: 687, tilt: 26.7, moons: 293, air: b('Устөрөгч 96%, гели 3%', 'Hydrogen 96%, helium 3%'), first: b('Pioneer 11, 1979 он', 'Pioneer 11, 1979') },
    uranus: { mass: 14.5, g: 8.7, esc: 21.3, rho: 1270, tilt: 97.8, moons: 29, air: b('Устөрөгч, гели, метан', 'Hydrogen, helium, methane'), first: b('Voyager 2, 1986 он', 'Voyager 2, 1986') },
    neptune: { mass: 17.1, g: 11.0, esc: 23.5, rho: 1638, tilt: 28.3, moons: 16, air: b('Устөрөгч, гели, метан', 'Hydrogen, helium, methane'), first: b('Voyager 2, 1989 он', 'Voyager 2, 1989') },
};

function rows(id: string, r: Raw): [FactKey, Bi][] {
    const m = r.mass >= 1000 ? n(r.mass) : String(r.mass);
    const out: [FactKey, Bi][] = [
        ['mass', id === 'earth' ? b('5.97 × 10²⁴ кг', '5.97 × 10²⁴ kg') : r.mass > 1 ? b(`Дэлхийгээс ${m} дахин их`, `${m} × Earth`) : b(`Дэлхийн ${n(r.mass * 100, r.mass < 0.1 ? 1 : 0)}%`, `${n(r.mass * 100, r.mass < 0.1 ? 1 : 0)}% of Earth`)],
        ['gravity', b(`${r.g.toFixed(r.g > 100 ? 0 : 1)} м/с²`, `${r.g.toFixed(r.g > 100 ? 0 : 1)} m/s²`)],
        ['escape', b(`${r.esc.toFixed(1)} км/с`, `${r.esc.toFixed(1)} km/s`)],
        ['density', b(`${n(r.rho)} кг/м³`, `${n(r.rho)} kg/m³`)],
    ];
    if (r.bar) out.push(['pressure', r.bar]);
    out.push(['air', r.air]);
    if (r.tilt !== undefined) out.push(['tilt', b(`${r.tilt}°`, `${r.tilt}°`)]);
    if (r.moons !== undefined) out.push(['moons', r.moons ? b(String(r.moons), String(r.moons)) : b('Байхгүй', 'None')]);
    out.push(['first', r.first]);
    return out;
}

export const FACTS: Record<string, [FactKey, Bi][]> = Object.fromEntries(Object.entries(RAW).map(([id, r]) => [id, rows(id, r)]));

/** Known moons, December 2026 (JPL Solar System Dynamics) */
export const KNOWN_MOONS: Record<string, number> = { mars: 2, jupiter: 115, saturn: 293, uranus: 29, neptune: 16 };
