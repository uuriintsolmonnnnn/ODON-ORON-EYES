import { Matrix4, Vector3 } from 'three';
import { SOLAR_SYSTEM_DATA } from './data';
import { getPositions } from './ephemeris';
import { dateToDays, KM_PER_AU } from './kepler';
import type { Lang } from './store';

type Bi = Record<Lang, string>;
const b = (mn: string, en: string): Bi => ({ mn, en });
const D = Math.PI / 180, OBL = 23.4393 * D;

export interface Orbiter { id: string; kind: 'moon' | 'craft'; name: Bi; about: Bi; /** km */ size?: number }
export interface World {
    id: string; naif: number; gm: number;
    /** IAU pole (RA, Dec) and prime meridian (W at J2000, degrees per day) */
    pole: [number, number]; spin: [number, number];
    /** how far back the camera starts, in planet radii */
    view: number;
    line: Bi; list: Orbiter[];
}
const moon = (id: string, mn: string, en: string, size: number, am: string, ae: string): Orbiter => ({ id, kind: 'moon', name: b(mn, en), size, about: b(am, ae) });
const craft = (id: string, mn: string, en: string, am: string, ae: string): Orbiter => ({ id, kind: 'craft', name: b(mn, en), about: b(am, ae) });

/** Everything here is positioned from JPL Horizons. Crafts: only missions still working in December 2026. */
export const WORLDS: Record<string, World> = {
    mercury: {
        id: 'mercury', naif: 199, gm: 22031.87, pole: [281.01, 61.414], spin: [329.5988, 6.1385108], view: 5.5,
        line: b('Буд гаригт сар байхгүй. Харин 2026 оны 11-р сараас хойш хоёр хөлөг тойрч байгаа.', 'No moons of its own, but two spacecraft have circled it since November 2026.'),
        list: [craft('-121', 'BepiColombo', 'BepiColombo', 'Европ, Японы хамтарсан хөлөг. Найман жил ниссэний эцэст 2026 оны 11-р сарын 21-нд Будыг тойрч эхэлсэн. Японы Mio хөлөг 12-р сард түүнээс салж, тусдаа тойрч байна.', 'A European and Japanese mission. After eight years of travel it entered orbit on 21 November 2026. Japan’s Mio craft separated from it in December and now flies on its own.')],
    },
    moon: {
        id: 'moon', naif: 301, gm: 4902.8, pole: [269.995, 66.539], spin: [38.3213, 13.17635815], view: 4,
        line: b('Сарыг ойроос зурагладаг хөлгүүд.', 'The spacecraft that map the Moon from close by.'),
        list: [
            craft('-85', 'LRO', 'Lunar Reconnaissance Orbiter', 'NASA-гийн энэ хөлөг 2009 оноос хойш ажиллаж байна. Аполло хөлгийн нисгэгчдийн мөрийг хүртэл зурагласан.', 'NASA’s mapper, at work since 2009. It has even photographed the footpaths of the Apollo astronauts.'),
            craft('-152', 'Чандраяан 2', 'Chandrayaan-2', 'Энэтхэгийн хөлөг. 2019 оноос хойш сарыг тойрч байгаа.', 'India’s orbiter, circling the Moon since 2019.'),
        ],
    },
    mars: {
        id: 'mars', naif: 499, gm: 42828.37, pole: [317.269, 54.4325], spin: [176.049863, 350.891982443], view: 6,
        line: b('Хоёр жижиг сар, дэргэд нь олон орны хөлөг.', 'Two small moons and spacecraft from several countries.'),
        list: [
            moon('401', 'Фобос', 'Phobos', 22, 'Фобос Ангарагийг түүний өдрөөс ч хурдан тойрдог тул баруун талаас мандаж, зүүн талд жаргадаг. Жил ирэх тусам ойртсоор байгаа бөгөөд хэзээ нэгэн цагт унах эсвэл бутарна.', 'It circles faster than Mars turns, so it rises in the west. It creeps closer all the time and will one day crash or break apart.'),
            moon('402', 'Деймос', 'Deimos', 12, 'Деймос ердөө 12 километр өргөн. Дээр нь жаахан хүчтэй үсэрвэл сансар руу нисчихнэ.', 'Only 12 kilometres across. A strong jump would almost carry you away.'),
            craft('-74', 'MRO', 'Mars Reconnaissance Orbiter', 'NASA-гийн энэ хөлөг 2006 оноос хойш ажиллаж байна. Гадаргуу дээрх ширээний хэмжээтэй юмыг ч ялгаж зурагладаг.', 'NASA’s orbiter, there since 2006. Its camera can pick out things the size of a desk on the ground.'),
            craft('-41', 'Mars Express', 'Mars Express', 'Европын энэ хөлөг 2003 оноос хойш ажиллаж байна. Газар доорх мөсийг радараар хайдаг.', 'Europe’s orbiter, there since 2003. Its radar looks for ice below the ground.'),
            craft('-143', 'TGO', 'Trace Gas Orbiter', 'Европын хөлөг. Агаарт байгаа маш бага хийг ч хэмжиж чаддаг бөгөөд амьдралын ул мөр байж болох метаныг хайж байгаа.', 'A European craft that measures rare gases in the air, looking for methane that might hint at life.'),
            craft('-62', 'Hope', 'Hope', 'Арабын Нэгдсэн Эмиратын анхны гариг хоорондын хөлөг. Ангарагийн цаг агаарыг ажигладаг.', 'The first interplanetary craft of the United Arab Emirates. It watches the weather.'),
        ],
    },
    jupiter: {
        id: 'jupiter', naif: 599, gm: 126686534, pole: [268.057, 64.495], spin: [284.95, 870.536], view: 36,
        line: b('Галилейн 1610 онд анх харсан дөрвөн том сар, хажууд нь NASA-гийн Juno хөлөг.', 'The four great moons Galileo saw in 1610, and NASA’s Juno among them.'),
        list: [
            moon('501', 'Ио', 'Io', 3643, 'Ио бол нарны аймгийн хамгийн олон галт уултай ертөнц. Хэдэн зуун галт уул нь үргэлж оргилж байдаг.', 'The most volcanic world we know, with hundreds of active volcanoes.'),
            moon('502', 'Европа', 'Europa', 3122, 'Мөсөн царцдасынх нь доор Дэлхийнхээс их устай далай байж магадгүй. Амьдрал хайх гол газруудын нэг.', 'Under its ice there may be an ocean with more water than all of Earth’s. One of the best places to look for life.'),
            moon('503', 'Ганимед', 'Ganymede', 5262, 'Ганимед бол нарны аймгийн хамгийн том сар. Буд гаригаас ч том.', 'The largest moon of all, bigger than the planet Mercury.'),
            moon('504', 'Каллисто', 'Callisto', 4821, 'Бүхэлдээ тогоогоор бүрхэгдсэн эртний гадаргуу нь бараг өөрчлөгдөөгүй.', 'Its ancient, cratered surface has hardly changed.'),
            craft('-61', 'Juno', 'Juno', 'NASA-гийн энэ хөлөг 2016 оноос хойш ажиллаж байна. Сунасан замаар тойрдог тул үүлэнд нь тулж ирээд буцаад маш хол явдаг.', 'NASA’s orbiter, there since 2016. Its stretched orbit dives close to the clouds and swings far out again.'),
        ],
    },
    saturn: {
        id: 'saturn', naif: 699, gm: 37931207, pole: [40.589, 83.537], spin: [38.9, 810.7939024], view: 34,
        line: b('Санчирын 293 сарны хамгийн том долоо нь энд байна.', 'It has 293 known moons. These are the seven largest.'),
        list: [
            moon('601', 'Мимас', 'Mimas', 396, 'Мимас бол нэг талдаа асар том тогоотой, мөсөн бөмбөрцөг.', 'A ball of ice with one enormous crater.'),
            moon('602', 'Энцелад', 'Enceladus', 504, 'Энцелад өмнөд туйлаасаа сансар руу ус оргилуулдаг. Мөсөн доор нь далай байдаг.', 'Fountains of water shoot into space from its south pole. There is an ocean below.'),
            moon('603', 'Тетис', 'Tethys', 1062, 'Тетис бараг дан мөсөөс бүтсэн.', 'Made almost entirely of ice.'),
            moon('604', 'Диона', 'Dione', 1123, 'Диона цагаан мөсөн хаднуудтай.', 'Crossed by bright cliffs of ice.'),
            moon('605', 'Рея', 'Rhea', 1527, 'Рея бол Санчирын хоёр дахь том сар.', 'Saturn’s second largest moon.'),
            moon('606', 'Титан', 'Titan', 5149, 'Титан бол зузаан агаартай цорын ганц сар. Энд метан бороо болж орж, гол, нуур болж урсдаг.', 'The only moon with thick air. It rains methane there, and rivers run into lakes.'),
            moon('608', 'Япет', 'Iapetus', 1469, 'Япетийн нэг тал нь цагаан, нөгөө тал нь хар.', 'One half is white, the other black.'),
        ],
    },
    uranus: {
        id: 'uranus', naif: 799, gm: 5793951, pole: [257.311, -15.175], spin: [203.81, -501.1600928], view: 30,
        line: b('Энэ гариг хажуугаараа хэвтдэг тул сарнууд нь дээрээс доошоо тойрдог.', 'The planet lies on its side, so its moons circle over the top and under the bottom.'),
        list: [
            moon('705', 'Миранда', 'Miranda', 472, 'Миранда 20 орчим километр өндөр хадтай. Тэндээс унавал газарт хүртлээ хэдэн минут унана.', 'It has a cliff about 20 kilometres high. A fall would last for minutes.'),
            moon('701', 'Ариэль', 'Ariel', 1158, 'Ариэль бол Тэнгэрийн вангийн хамгийн гэгээтэй сар.', 'The brightest moon of Uranus.'),
            moon('702', 'Умбриэль', 'Umbriel', 1169, 'Хамгийн бараан нь.', 'The darkest of them.'),
            moon('703', 'Титания', 'Titania', 1578, 'Титания бол Тэнгэрийн вангийн хамгийн том сар. Нэрийг нь Шекспирийн жүжгээс авсан.', 'The largest, named after a queen in Shakespeare.'),
            moon('704', 'Оберон', 'Oberon', 1523, 'Оберон бол таван том сарны хамгийн хол нь.', 'The most distant of the five large moons.'),
        ],
    },
    neptune: {
        id: 'neptune', naif: 899, gm: 6835100, pole: [299.33, 42.95], spin: [249.978, 541.1397757], view: 42,
        line: b('Тритон хэмээх том сар нь гаригийнхаа эсрэг чиглэлд тойрдог.', 'Its big moon Triton travels backwards.'),
        list: [moon('801', 'Тритон', 'Triton', 2707, 'Тритон гаригийнхаа эргэлтийн эсрэг тойрдог тул өөр газраас баригдаж ирсэн гэж үздэг. Хасах 235 хэмийн хүйтэнд азотын гейзер оргилдог.', 'It circles against the spin of its planet, so it was probably captured. Nitrogen geysers erupt there at −235 °C.')],
    },
};
export const WORLD_ORDER = ['earth', 'moon', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'mercury'];

/** ICRF vector → three axes: y toward the celestial north pole */
const three = (x: number, y: number, z: number, out = new Vector3()) => out.set(x, z, -y);

/** How the globe stands at a moment: real pole, real spin */
export function bodyMatrix(w: World, when: Date, out = new Matrix4()) {
    const d = dateToDays(when.getTime()), a = (w.pole[0] + 90) * D, i = (90 - w.pole[1]) * D, W = ((w.spin[0] + w.spin[1] * d) % 360) * D;
    const ca = Math.cos(a), sa = Math.sin(a), ci = Math.cos(i), si = Math.sin(i), cw = Math.cos(W), sw = Math.sin(W);
    const X = three(ca * cw - sa * ci * sw, sa * cw + ca * ci * sw, si * sw), Y = three(-ca * sw - sa * ci * cw, -sa * sw + ca * ci * cw, si * cw), Z = three(sa * si, -ca * si, ci);
    return out.makeBasis(X, Z, Y.negate());
}

/** Direction of the Sun seen from a planet, and its distance from Earth in km */
export function sunFrom(id: string, when: Date, out = new Vector3()) {
    const p = getPositions(dateToDays(when.getTime()))[id];          // scene = (x, z, −y) of the ecliptic
    const x = -p.x, y = p.z, z = -p.y;
    return three(x, y * Math.cos(OBL) - z * Math.sin(OBL), y * Math.sin(OBL) + z * Math.cos(OBL), out).normalize();
}
export function earthKm(id: string, when: Date) { const P = getPositions(dateToDays(when.getTime())); return P[id].distanceTo(P.earth) / 100 * KM_PER_AU; }

/** t (ms UTC) and state: km, km/s */
export type State = [number, number, number, number, number, number, number];

/** Two-body motion from a state vector (elliptic orbits) */
function kepler(s: State, dt: number, gm: number, out: Vector3, vel?: Vector3) {
    const r0 = Math.hypot(s[1], s[2], s[3]), v2 = s[4] ** 2 + s[5] ** 2 + s[6] ** 2, a = 1 / (2 / r0 - v2 / gm);
    if (!(a > 0)) { out.set(s[1] + s[4] * dt, s[2] + s[5] * dt, s[3] + s[6] * dt); vel?.set(s[4], s[5], s[6]); return; }
    const n = Math.sqrt(gm / a ** 3), rv = (s[1] * s[4] + s[2] * s[5] + s[3] * s[6]) / Math.sqrt(gm * a), ec = 1 - r0 / a, M = n * dt;
    let E = M;
    for (let i = 0; i < 30; i++) { const f = E - ec * Math.sin(E) + rv * (1 - Math.cos(E)) - M, d = 1 - ec * Math.cos(E) + rv * Math.sin(E), h = f / d; E -= h; if (Math.abs(h) < 1e-10) break; }
    const c = Math.cos(E), S = Math.sin(E), f = 1 - a / r0 * (1 - c), g = dt - (E - S) / n, r = a * (1 - ec * c + rv * S);
    out.set(f * s[1] + g * s[4], f * s[2] + g * s[5], f * s[3] + g * s[6]);
    if (vel) { const fd = -Math.sqrt(gm * a) / (r * r0) * S, gd = 1 - a / r * (1 - c); vel.set(fd * s[1] + gd * s[4], fd * s[2] + gd * s[5], fd * s[3] + gd * s[6]); }
}
export const periodMin = (s: State, gm: number) => { const r = Math.hypot(s[1], s[2], s[3]), v2 = s[4] ** 2 + s[5] ** 2 + s[6] ** 2, a = 1 / (2 / r - v2 / gm); return a > 0 ? 2 * Math.PI * Math.sqrt(a ** 3 / gm) / 60 : NaN; };

const P = new Vector3(), V = new Vector3();
/** Position (planet radii, three axes) from the nearest Horizons state */
export function track(states: State[], w: World, when: Date, out: Vector3): { out: Vector3; kms: number; km: number } {
    const t = when.getTime(), step = states.length > 1 ? states[1][0] - states[0][0] : 1;
    const i = Math.max(0, Math.min(states.length - 1, Math.round((t - states[0][0]) / step)));
    kepler(states[i], (t - states[i][0]) / 1000, w.gm, P, V);
    three(P.x, P.y, P.z, out).divideScalar(SOLAR_SYSTEM_DATA[w.id].radiusKm);
    return { out, kms: V.length(), km: P.length() };
}
