/**
 * Landing sites: what it is like to stand on each world.
 * Real numbers (gravity, temperature, pressure, Sun size, sites); the terrain itself
 * is procedurally modelled in the style of the site, not a scan of it.
 *
 * Local frame, metres: +X = east, +Y = up, −Z = north.
 */
type Bi = { mn: string; en: string };

export interface TerrainStyle {
    seed: number;
    small: number;                // height (m) of small bumps
    mid: number;                  // height (m) of hills
    mountains: number;            // height (m) of the far relief
    mountainStart: number;        // distance (m) where it begins to rise
    craters: number;              // 0..1
    terrace?: number;             // layered cliffs: step height (m)
    slabs?: number;               // 0..1 flat cracked plates
    colorA: string; colorB: string; rockColor: string;
    strata?: number;              // 0..1 horizontal colour bands on the cliffs
    rocks: number;                // how many
    rockFlat: number;             // vertical squash of the rocks
    pebbles: number;              // 0..1 gravel underfoot
    ripples?: number;             // 0..1 wind-blown sand
    prints: number;               // 0..1 how clearly boots mark the soil
    /** a lake: direction, distance of the near and far shore, water level (Earth only!) */
    lake?: { az: number; shore: number; far: number; level: number };
    green?: number;               // 0..1 grass and forest floor
    snow?: number;                // height (m) where the peaks turn white
    lava?: number;                // 0..1 glowing cracks (Io)
}

export interface SurfaceSite {
    id: string;
    kind: 'rock' | 'clouds';
    place: Bi;
    gravity: number;              // m/s²
    temp: Bi;
    air: Bi;
    fact: Bi;
    look: Bi;
    au: number;                   // mean distance from the Sun
    sun: { az: number; el: number; intensity: number; color: string; visible: boolean; glow: string; glowPower: number };
    view: { az: number; pitch: number };
    sky: { zenith: string; horizon: string };
    fill: number;                 // light from the sky
    fogKm: number;                // visibility; 0 = no air
    terrain?: TerrainStyle;
    radiusKm?: number;            // small worlds: how fast the ground curves away
    /** the planet a moon circles: true width (degrees), height above the horizon, its axis, tilt of the axis */
    planet?: { id: string; deg: number; el: number; axis: [number, number, number]; tilt: number };
    /** an eruption on the horizon: direction, width and height in degrees */
    plume?: { kind: 'umbrella' | 'jets' | 'dark'; az: number; wide: number; tall: number; color: string };
    clouds?: { low: string; high: string; deep: string; relief: number; bands: number };
}

export const SURFACES: Record<string, SurfaceSite> = {
    mercury: {
        id: 'mercury', kind: 'rock', au: 0.387, gravity: 3.7,
        place: { mn: 'Калорисын сав газар', en: 'Caloris Basin' },
        temp: { mn: 'Өдөр 430 °C, шөнө −180 °C', en: '430 °C by day, −180 °C at night' },
        air: { mn: 'Бараг байхгүй', en: 'Almost none' },
        fact: {
            mn: 'Агаар бараг байхгүй учраас өдөр ч тэнгэр нь хар байдаг. Эндээс нар Дэлхийгээс харагддагаас дунджаар 2.6 дахин өргөн харагдана.',
            en: 'With almost no air, the sky is black even at noon. The Sun looks about 2.6 times wider than it does from Earth.',
        },
        look: { mn: 'Том нарыг хараарай', en: 'Look at the huge Sun' },
        sun: { az: 62, el: 17, intensity: 4.6, color: '#fff6e8', visible: true, glow: '#fff1d8', glowPower: 0.5 },
        view: { az: 28, pitch: 0 }, sky: { zenith: '#000000', horizon: '#000000' }, fill: 0.22, fogKm: 0,
        terrain: { seed: 11, small: 0.35, mid: 16, mountains: 420, mountainStart: 1500, craters: 1, colorA: '#6f6860', colorB: '#9b9084', rockColor: '#857c72', rocks: 900, rockFlat: 0.75, pebbles: 0.7, prints: 0.9 },
    },
    venus: {
        id: 'venus', kind: 'rock', au: 0.723, gravity: 8.87,
        place: { mn: 'Венера-13 буусан газар', en: 'Venera 13 landing site' },
        temp: { mn: 'Ойролцоогоор 465 °C', en: 'About 465 °C' },
        air: { mn: 'Дэлхийнхээс 92 дахин их даралттай', en: '92 times Earth’s pressure' },
        fact: {
            mn: 'Энд хар тугалга хайлмаар халуун. 1982 онд Венера-13 аппарат энд бууж, 127 минут ажиллаад зогссон.',
            en: 'Hot enough to melt lead. The Venera 13 probe landed here in 1982 and survived for 127 minutes.',
        },
        look: { mn: 'Зузаан үүлний цаана нар харагдахгүй', en: 'The Sun is lost behind thick clouds' },
        sun: { az: 40, el: 50, intensity: 0.8, color: '#ff9f45', visible: false, glow: '#ffc26a', glowPower: 0.25 },
        view: { az: 20, pitch: -5 }, sky: { zenith: '#c07a26', horizon: '#d4923c' }, fill: 2.0, fogKm: 1.6,
        terrain: { seed: 23, small: 0.22, mid: 9, mountains: 260, mountainStart: 1300, craters: 0, slabs: 1, colorA: '#5b5650', colorB: '#8a8378', rockColor: '#6d675f', rocks: 800, rockFlat: 0.26, pebbles: 0.45, prints: 0 },
    },
    earth: {
        id: 'earth', kind: 'rock', au: 1, gravity: 9.81,
        place: { mn: 'Хөвсгөл нуурын эрэг, зун', en: 'The shore of Lake Khuvsgul, summer' },
        temp: { mn: 'Дэлхийн дундаж 15 °C', en: '15 °C on average worldwide' },
        air: { mn: 'Амьсгалж болох ганц гариг', en: 'The only air you can breathe' },
        fact: {
            mn: 'Чи гэртээ буцаад ирлээ! Хөвсгөл бол Монголын хамгийн гүн нуур бөгөөд ундны усны хамгийн том нөөц. Эргээс нь сибирийн тайгын шинэсэн ой эхэлдэг.',
            en: 'Home again! Khuvsgul is Mongolia’s deepest lake and its largest store of drinking water. The larch forest of the Siberian taiga begins on its shores.',
        },
        look: { mn: 'Ой, нуур, монгол гэр', en: 'Forest, lake and a Mongolian ger' },
        sun: { az: 96, el: 31, intensity: 3.5, color: '#fff0d6', visible: true, glow: '#fff3dc', glowPower: 0.5 },
        view: { az: 30, pitch: 1 }, sky: { zenith: '#1c62b8', horizon: '#b4d2e8' }, fill: 1.15, fogKm: 26,
        terrain: { seed: 37, small: 0.3, mid: 13, mountains: 900, mountainStart: 1500, craters: 0, colorA: '#4e6526', colorB: '#8a9a44', rockColor: '#8d8f88', rocks: 120, rockFlat: 0.6, pebbles: 0.25, prints: 0, lake: { az: 30, shore: 38, far: 2100, level: -2.6 }, green: 1, snow: 560 },
    },
    moon: {
        id: 'moon', kind: 'rock', au: 1, gravity: 1.62,
        place: { mn: 'Аюулын тэнгис (Луна-24)', en: 'Mare Crisium (Luna 24)' },
        temp: { mn: 'Өдөр 120 °C, шөнө −130 °C', en: '120 °C by day, −130 °C at night' },
        air: { mn: 'Байхгүй', en: 'None' },
        fact: {
            mn: 'Энд үсрэхэд Дэлхий дээрхээс 6 дахин өндөрт хүрнэ. 1976 онд Луна-24 аппарат эндээс хөрсний дээж авчирсан.',
            en: 'One jump here takes you 6 times higher than on Earth. Luna 24 brought soil home from here in 1976.',
        },
        look: { mn: 'Тэнгэрт Дэлхий харагдана', en: 'Earth is up in the sky' },
        sun: { az: 128, el: 20, intensity: 4.2, color: '#fffaf0', visible: true, glow: '#ffffff', glowPower: 0.4 },
        view: { az: 262, pitch: 9 }, sky: { zenith: '#000000', horizon: '#000000' }, fill: 0.22, fogKm: 0,
        terrain: { seed: 41, small: 0.4, mid: 14, mountains: 560, mountainStart: 1800, craters: 1, colorA: '#6d6b6a', colorB: '#8f8c88', rockColor: '#858280', rocks: 750, rockFlat: 0.75, pebbles: 0.5, prints: 1 },
    },
    mars: {
        id: 'mars', kind: 'rock', au: 1.524, gravity: 3.71,
        place: { mn: 'Жезеро тогоо', en: 'Jezero Crater' },
        temp: { mn: 'Дунджаар −65 °C', en: '−65 °C on average' },
        air: { mn: 'Маш сийрэг, нүүрсхүчлийн хий', en: 'Very thin carbon dioxide' },
        fact: {
            mn: 'Эрт цагт энд нуур байсан. Персеверанс роувер 2021 онд энд бууж, эртний амьдралын ул мөр хайж байгаа. Нарны ойролцоох тэнгэр нь цэнхэртэж харагддаг.',
            en: 'There was once a lake here. The Perseverance rover landed in 2021 to look for signs of ancient life. The sky turns blue around the low Sun.',
        },
        look: { mn: 'Нарны эргэн тойрны цэнхэр туяаг хараарай', en: 'See the blue glow around the Sun' },
        sun: { az: 58, el: 11, intensity: 2.9, color: '#ffe3c4', visible: true, glow: '#9cc3e6', glowPower: 0.75 },
        view: { az: 30, pitch: 2 }, sky: { zenith: '#9c7c5e', horizon: '#d8b48e' }, fill: 1.3, fogKm: 9,
        terrain: { seed: 53, small: 0.35, mid: 12, mountains: 330, mountainStart: 1100, craters: 0.35, strata: 0.35, colorA: '#8a5b40', colorB: '#bb8a63', rockColor: '#7b5c4a', rocks: 1100, rockFlat: 0.62, pebbles: 1, ripples: 1, prints: 0.7 },
    },
    jupiter: {
        id: 'jupiter', kind: 'clouds', au: 5.203, gravity: 24.79,
        place: { mn: 'Аммиакийн үүлс рүү уналт', en: 'Falling into the ammonia clouds' },
        temp: { mn: 'Ойролцоогоор −108 °C', en: 'About −108 °C' },
        air: { mn: 'Устөрөгч ба гели', en: 'Hydrogen and helium' },
        fact: {
            mn: 'Буух хатуу газар байхгүй тул чи унасаар байх болно. 1995 онд Галилео аппаратын датчик ингэж унаж, 58 минут мэдээлэл дамжуулаад чимээгүй болсон.',
            en: 'There is no solid ground, so you just keep falling. In 1995 the Galileo probe fell like this and sent data for 58 minutes before it went silent.',
        },
        look: { mn: 'Үүлсийн давхаргыг хараарай', en: 'Watch the cloud layers' },
        sun: { az: 55, el: 16, intensity: 3.2, color: '#fff0d6', visible: true, glow: '#ffe6bd', glowPower: 0.7 },
        view: { az: 25, pitch: -7 }, sky: { zenith: '#4a5f80', horizon: '#e2c7a0' }, fill: 0.7, fogKm: 150,
        clouds: { low: '#9a5f3a', high: '#f6e8d2', deep: '#6e3d25', relief: 1.25, bands: 1 },
    },
    saturn: {
        id: 'saturn', kind: 'clouds', au: 9.537, gravity: 10.44,
        place: { mn: 'Цагиргийн доорх үүлс', en: 'Cloud tops under the rings' },
        temp: { mn: 'Ойролцоогоор −139 °C', en: 'About −139 °C' },
        air: { mn: 'Устөрөгч ба гели', en: 'Hydrogen and helium' },
        fact: {
            mn: 'Санчирт хатуу газар байхгүй. Цагираг нь ихэвчлэн мөсөөс бүтсэн бөгөөд эндээс тэнгэрийг хөндөлсөн гүүр шиг харагдана.',
            en: 'There is no solid surface. The rings are mostly ice, and from here they arch across the sky like a bridge.',
        },
        look: { mn: 'Цагиргийг дээшээ хараарай', en: 'Look up at the rings' },
        sun: { az: 118, el: 24, intensity: 2.8, color: '#fff0d2', visible: true, glow: '#fff0cc', glowPower: 0.6 },
        view: { az: 180, pitch: 13 }, sky: { zenith: '#2b3650', horizon: '#d9c08a' }, fill: 0.8, fogKm: 130,
        clouds: { low: '#b98f56', high: '#f7e9c4', deep: '#8a6638', relief: 0.8, bands: 0.6 },
    },
    uranus: {
        id: 'uranus', kind: 'clouds', au: 19.19, gravity: 8.87,
        place: { mn: 'Метаны манангийн дунд', en: 'In the methane haze' },
        temp: { mn: 'Ойролцоогоор −197 °C', en: 'About −197 °C' },
        air: { mn: 'Устөрөгч, гели, метан', en: 'Hydrogen, helium and methane' },
        fact: {
            mn: 'Тэнгэрийн ванд хатуу газар байхгүй. Метан хий улаан гэрлийг шингээдэг учраас ногоовтор цэнхэр харагддаг. Энэ гаригийн дэргэдүүр зөвхөн Вояжер-2 хөлөг 1986 онд нэг удаа өнгөрсөн.',
            en: 'There is no solid surface. Methane absorbs red light, which makes everything blue-green. Only Voyager 2 has flown past, in 1986.',
        },
        look: { mn: 'Нар эндээс жижигхэн цэг шиг', en: 'The Sun is just a tiny point' },
        sun: { az: 50, el: 18, intensity: 2.1, color: '#f2ffff', visible: true, glow: '#e6ffff', glowPower: 0.4 },
        view: { az: 28, pitch: -2 }, sky: { zenith: '#2d7488', horizon: '#aee0e2' }, fill: 0.95, fogKm: 85,
        clouds: { low: '#5fa9b3', high: '#d9f4f2', deep: '#2f7686', relief: 0.55, bands: 0.15 },
    },
    neptune: {
        id: 'neptune', kind: 'clouds', au: 30.07, gravity: 11.15,
        place: { mn: 'Шуурган үүлсийн дээр', en: 'Above the storm clouds' },
        temp: { mn: 'Ойролцоогоор −201 °C', en: 'About −201 °C' },
        air: { mn: 'Устөрөгч, гели, метан', en: 'Hydrogen, helium and methane' },
        fact: {
            mn: 'Нарны аймгийн хамгийн хүчтэй салхи энд үлээдэг. Хурд нь цагт 2000 километрээс ч давдаг. Далай ванд хатуу газар байхгүй.',
            en: 'The fastest winds in the Solar System blow here, over 2,000 km/h. There is no solid surface.',
        },
        look: { mn: 'Цагаан үүлс хурдан урсаж байна', en: 'White clouds race past' },
        sun: { az: 55, el: 15, intensity: 2.1, color: '#e4f0ff', visible: true, glow: '#d5e8ff', glowPower: 0.4 },
        view: { az: 28, pitch: -5 }, sky: { zenith: '#173a86', horizon: '#7aa9e0' }, fill: 0.85, fogKm: 120,
        clouds: { low: '#2c5cb4', high: '#dcebff', deep: '#163a80', relief: 1.1, bands: 0.3 },
    },
};

export const canLand = (id: string | null | undefined): id is string => !!id && id in SURFACES;

/** Speed (m/s) at which a person leaves the ground in a normal jump */
export const JUMP_SPEED = 2.7;

/** Compass azimuth (0 = north, 90 = east) + elevation → unit vector */
export function azEl(azDeg: number, elDeg: number): [number, number, number] {
    const a = azDeg * Math.PI / 180, e = elDeg * Math.PI / 180;
    return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)];
}

/* ---------------- Terrain ---------------- */

const smooth = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
};

function hash(ix: number, iz: number, seed: number) {
    let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(seed, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1103515245);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
}

function noise(x: number, z: number, seed: number) {
    const ix = Math.floor(x), iz = Math.floor(z);
    let fx = x - ix, fz = z - iz;
    fx = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
    fz = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
    const a = hash(ix, iz, seed), b = hash(ix + 1, iz, seed), c = hash(ix, iz + 1, seed), d = hash(ix + 1, iz + 1, seed);
    return (a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz) * 2 - 1;
}

function fbm(x: number, z: number, oct: number, seed: number) {
    let s = 0, a = 0.5;
    for (let i = 0; i < oct; i++) { s += a * noise(x, z, seed + i * 17); x = x * 2.03 + 5.1; z = z * 2.03 - 3.7; a *= 0.5; }
    return s;
}

function craterField(x: number, z: number, seed: number, amount: number) {
    let h = 0;
    for (const R0 of [2.6, 9, 42, 210]) {
        const cell = R0 * 6;
        const cx = Math.floor(x / cell), cz = Math.floor(z / cell);
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
            const gx = cx + i, gz = cz + j, sd = seed + R0 * 10;
            if (hash(gx, gz, sd) > 0.62 * amount) continue;
            const R = R0 * (0.6 + 0.9 * hash(gx, gz, sd + 1));
            const px = (gx + 0.2 + 0.6 * hash(gx, gz, sd + 2)) * cell, pz = (gz + 0.2 + 0.6 * hash(gx, gz, sd + 3)) * cell;
            if (Math.hypot(px, pz) < R * 1.6 + 7) continue; // keep the landing spot level
            const d = Math.hypot(x - px, z - pz) / R;
            if (d > 2.4) continue;
            const rim = R * 0.075;
            h += d < 1 ? -R * 0.3 + (R * 0.3 + rim) * d * d * (1.6 - 0.6 * d * d) : rim * Math.exp(-(d - 1) * 3.2);
        }
    }
    return h;
}

/** Ground height (m) at local x, z */
export function makeHeight(t: TerrainStyle, radiusKm = 0) {
    const R = radiusKm * 1000;
    const raw = (x: number, z: number) => {
        const r = Math.hypot(x, z);
        let h = fbm(x / 14, z / 14, 2, t.seed) * t.small;
        h += fbm(x / 230, z / 230, 3, t.seed + 5) * t.mid * smooth(12, 260, r);
        if (r > t.mountainStart) {
            const wx = x + fbm(x / 500, z / 500, 2, t.seed + 9) * 260;
            const wz = z + fbm(x / 500 + 9, z / 500, 2, t.seed + 9) * 260;
            let m = 0.32 + fbm(wx / 1300, wz / 1300, 5, t.seed + 7) * 1.15;
            if (t.snow) { let k = 0, a = 0.56, X = wx / 1500 + 3, Z = wz / 1500; for (let i = 0; i < 6; i++) { const n = 1 - Math.abs(noise(X, Z, t.seed + 60 + i)); k += a * n * n; X = X * 2.07 + 1.7; Z = Z * 2.07 - 2.3; a *= 0.46; } m = Math.max(0, k - 0.34) * 1.5; }      // sharp ridges
            m = Math.max(0, m) * t.mountains * smooth(t.mountainStart, t.mountainStart * 2.6, r);
            if (t.terrace) {
                const k = m / t.terrace, f = Math.floor(k);
                m = (f + smooth(0.35, 0.8, k - f)) * t.terrace;
            }
            h += m;
        }
        if (t.craters) h += craterField(x, z, t.seed, t.craters);
        if (t.lake) {
            const a = t.lake.az * Math.PI / 180, d = x * Math.sin(a) - z * Math.cos(a) + fbm(x / 45, z / 45, 3, t.seed + 3) * 16 + fbm(x / 420, z / 420, 2, t.seed + 4) * 150 * smooth(120, 500, r);
            h -= smooth(4, t.lake.shore, d) * 2.9;                                   // the meadow runs down to the water
            const wet = smooth(t.lake.shore - 8, t.lake.shore + 60, d) * (1 - smooth(t.lake.far - 250, t.lake.far + 250, d));
            h = h * (1 - wet) - 24 * wet;
        }
        return h;
    };
    const h0 = raw(0, 0);
    // On a small world the ground falls away before your eyes
    const drop = (r: number) => { if (!R) return 0; const q = Math.min(r, R * 0.9); return R - Math.sqrt(R * R - q * q) + (r - q) * 2; };
    return (x: number, z: number) => raw(x, z) - h0 - drop(Math.hypot(x, z));
}

/** Deterministic random numbers for scattering rocks */
export function rng(seed: number) {
    let s = seed * 7919 + 1;
    return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}
