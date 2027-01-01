/**
 * The trip before the landing: cruise → arrival → atmospheric entry (or braking burn) → out of the hatch,
 * and the imagined dive far below the clouds of the giants.
 * Entry speeds: Galileo 47.4 km/s and 228 g (NASA), Perseverance about 5.4 km/s; elsewhere close to escape speed.
 * Speed through the air follows the classic ballistic-entry solution v = v0·exp(−½·e^(−(h−hp)/H)).
 * Jupiter's interior: Juno mission (SwRI). Layer heights are approximate.
 */
type Bi = { mn: string; en: string };
const b = (mn: string, en: string): Bi => ({ mn, en });

export interface Layer { top: number; name: Bi }           // km above ground (or the 1-bar level)
export interface Trip {
    R: number;                // radius, km
    v0: number;               // arrival speed, km/s
    top: number;              // where the story of the descent begins, km
    end: number;              // where the ship hands over, km
    air: null | { peak: number; H: number; g: number; thick: number; layers: Layer[]; plasma: string };
    tex: string;
    time: Bi;                 // how long real missions took
    cruise: Bi; near: Bi;
    texts: { below: number; text: Bi }[];                   // by altitude, km
}

const HOT = b('Хуяг чинь улайсаж байна! Урд чинь шахагдсан агаар маш их халж, плазм болсон.', 'The heat shield glows! The air squeezed ahead of you turns into plasma.');
const HATCH = b('Доор чинь хатуу газар байхгүй. Хаалга нээгдлээ. Үсрэхэд бэлэн үү?', 'There is no solid ground below. The hatch is open. Ready?');

export const TRIPS: Record<string, Trip> = {
    mercury: {
        R: 2439.7, v0: 4.3, top: 300, end: 6, air: null, tex: 'mercury.jpg',
        time: b('MESSENGER хөлөг тойрог замд нь ортол 6.6 жил ниссэн', 'MESSENGER needed 6.6 years to get into orbit'),
        cruise: b('Буд руу нисэж байна. Нар ойртох тусам кабин халж байна.', 'Flying to Mercury. The cabin warms up as the Sun gets closer.'),
        near: b('Нарны таталцал хөлгийг хурдасгадаг тул Буд дээр зогсох маш хэцүү.', 'The Sun’s pull keeps speeding you up, so stopping at Mercury is very hard.'),
        texts: [{ below: 280, text: b('Энд агаар бараг байхгүй учраас шүхэр ажиллахгүй. Зөвхөн хөдөлгүүрээр тоормослоно.', 'There is almost no atmosphere. Parachutes are useless, only engines can brake.') }, { below: 40, text: b('Тогоонууд томорсоор байна. Буухад бэлдээрэй!', 'The craters keep growing. Get ready to land!') }],
    },
    venus: {
        R: 6051.8, v0: 10.7, top: 200, end: 30, tex: 'venus.jpg',
        air: { peak: 92, H: 6, g: 160, thick: 1.4, plasma: '#ffb070', layers: [{ top: 200, name: b('Дээд агаар мандал', 'Upper atmosphere') }, { top: 90, name: b('Манан', 'Haze') }, { top: 70, name: b('Хүхрийн хүчлийн үүл', 'Sulfuric acid clouds') }, { top: 48, name: b('Халуун, өтгөн агаар', 'Hot, dense air') }] },
        time: b('Венера-13 дөрвөн сар ниссэн', 'Venera 13 flew for four months'),
        cruise: b('Сугар руу нисэж байна. Энэ бол манай тэнгэрт хамгийн тод харагддаг гариг.', 'Flying to Venus, the brightest planet in our sky.'),
        near: b('Зузаан цагаан үүл бүрхсэн тул гадаргуу нь огт харагдахгүй.', 'Thick pale clouds hide the surface completely.'),
        texts: [{ below: 190, text: b('Агаар мандалд орлоо. Хөлөг чичирч эхэллээ.', 'You hit the atmosphere. The ship begins to shake.') }, { below: 115, text: HOT }, { below: 82, text: b('Хурд чинь саарлаа. Доор үүлэн далай харагдаж байна.', 'You have slowed down. A sea of clouds lies below.') }, { below: 70, text: b('Чи хүхрийн хүчлийн үүлэн дотор орлоо. Салхи нь цагт 360 км хурдтай үлээж байна.', 'You are inside clouds of sulfuric acid. The wind blows at 360 km/h.') }, { below: 47, text: b('Чи үүлнээс гарлаа. Одооноос халуун, даралт хоёр хурдан нэмэгдэнэ.', 'You are below the clouds. Now heat and pressure rise fast.') }],
    },
    earth: {
        R: 6371, v0: 11, top: 600, end: 8, tex: 'earth.jpg',
        air: { peak: 60, H: 7, g: 6.5, thick: 0.75, plasma: '#ff9a5c', layers: [{ top: 600, name: b('Термосфер', 'Thermosphere') }, { top: 85, name: b('Мезосфер', 'Mesosphere') }, { top: 50, name: b('Стратосфер', 'Stratosphere') }, { top: 12, name: b('Тропосфер', 'Troposphere') }] },
        time: b('Сарнаас буцахад ойролцоогоор гурван хоног', 'The trip home from the Moon takes about three days'),
        cruise: b('Гэр лүүгээ нисэж байна. Тэр жижигхэн цэнхэр бөмбөлөг дээр бүх хүн амьдардаг.', 'Flying home. Everyone lives on that small blue ball.'),
        near: b('Тэр нимгэн цэнхэр хүрээ бол агаар мандал. Дэлхийг алим гэвэл агаар нь хальс шиг л нимгэн.', 'That thin blue line is the atmosphere. It is as thin as the skin of an apple.'),
        texts: [{ below: 590, text: b('Чи термосферт байна. Сансрын станц яг энд, 400 км-ийн өндөрт нисдэг.', 'The thermosphere. The Space Station flies here, 400 km up.') }, { below: 95, text: HOT }, { below: 48, text: b('Чи стратосферт байна. Энд байдаг озоны давхарга биднийг нарны хортой туяанаас хамгаалдаг.', 'The stratosphere. The ozone layer here shields us from harmful sunlight.') }, { below: 14, text: b('Чи тропосферт байна. Үүл, бороо, цас бүгд энд үүсдэг.', 'The troposphere. All our clouds, rain and snow form here.') }],
    },
    moon: {
        R: 1737.4, v0: 2.4, top: 200, end: 5, air: null, tex: 'moon.jpg',
        time: b('Аполло хөлгүүд гурван хоног орчим ниссэн', 'The Apollo ships took about three days'),
        cruise: b('Сар руу нисэж байна. Энэ бол Дэлхийгээс гадна хүн хөл тавьсан цорын ганц газар.', 'Flying to the Moon, the only other world where people have walked.'),
        near: b('Эдгээр хар толбо бол эртний лаав дүүргэсэн тал газрууд.', 'The dark patches are plains filled with ancient lava.'),
        texts: [{ below: 190, text: b('Энд агаар байхгүй учраас дуу чимээ ч, гал ч байхгүй. Хөдөлгүүрээ асааж тоормослоно.', 'No air means no fire and no roar. You fire the engine to slow down.') }, { below: 30, text: b('Хад чулуу ялгарч харагдаж эхэллээ. Буухад бэлдээрэй!', 'You can make out boulders. Get ready to land!') }],
    },
    mars: {
        R: 3389.5, v0: 5.4, top: 220, end: 7, tex: 'mars.jpg',
        air: { peak: 34, H: 9, g: 10, thick: 0.5, plasma: '#ff9c78', layers: [{ top: 220, name: b('Термосфер', 'Thermosphere') }, { top: 100, name: b('Мезосфер', 'Mesosphere') }, { top: 45, name: b('Тропосфер', 'Troposphere') }] },
        time: b('Персеверанс долоон сар орчим ниссэн', 'Perseverance flew for about seven months'),
        cruise: b('Ангараг руу нисэж байна. Нэг талдаа долоон сар нисдэг.', 'Flying to Mars. It takes seven months one way.'),
        near: b('Энэ улаан өнгө бол зэв. Төмөртэй тоос бүх гаригийг бүрхсэн байдаг.', 'The red colour is rust. Iron-rich dust covers the whole planet.'),
        texts: [{ below: 210, text: b('“Аймшгийн 7 минут” эхэллээ. Агаарт нэвтэрснээс газарт буух хүртэл ердөө 7 минут үргэлжилдэг.', 'The “7 minutes of terror” begin. That is all the time from the top of the air to the ground.') }, { below: 62, text: HOT }, { below: 22, text: b('Персеверанс роуверын хуяг энд 1300 хэм хүртэл халсан. Одоо асар том шүхэр дэлгэгдэнэ.', 'Perseverance’s shield reached 1,300 °C here. Now a giant parachute opens.') }, { below: 11, text: b('Агаар нь хэт сийрэг учраас шүхэр дангаараа хүрэлцэхгүй. Хөдөлгүүрээ асаалаа.', 'The air is too thin for a parachute alone. Engines on.') }],
    },
    jupiter: {
        R: 69911, v0: 47.4, top: 1000, end: 34, tex: 'jupiter.jpg',
        air: { peak: 120, H: 27, g: 228, thick: 1, plasma: '#ff8fb0', layers: [{ top: 1000, name: b('Термосфер', 'Thermosphere') }, { top: 320, name: b('Стратосфер', 'Stratosphere') }, { top: 50, name: b('Тропосфер', 'Troposphere') }] },
        time: b('Юнона хөлөг таван жил ниссэн', 'Juno flew for five years'),
        cruise: b('Бархасбадь руу нисэж байна. Энэ бол нарны аймгийн хамгийн том гариг.', 'Flying to Jupiter, king of the planets.'),
        near: b('Бархасбадийн дотор 1300 гаруй Дэлхий багтана. Судал шиг харагдаж байгаа нь салхинд сунасан үүл.', 'More than 1,300 Earths would fit inside. The stripes are clouds stretched by the wind.'),
        texts: [{ below: 980, text: b('Бархасбадийн таталцал чамайг секундэд 47 км хурдтай татаж байна. Энэ нь сумнаас 50 орчим дахин хурдан!', 'Gravity pulls you in at 47 km per second. That is about 50 times faster than a bullet!') }, { below: 230, text: HOT }, { below: 135, text: b('Галилео датчик энд жингээсээ 228 дахин их ачааллыг давсан. Хүн ийм ачааллыг тэсэхгүй тул манай хөлөг бол төсөөлөл.', 'The Galileo probe endured 228 g here. No human could, so our ship is imaginary.') }, { below: 60, text: b('Хурд чинь саарлаа. Доор аммиакийн үүл харагдаж байна.', 'You have slowed down. Ammonia clouds spread out below.') }, { below: 36, text: HATCH }],
    },
    saturn: {
        R: 58232, v0: 30, top: 1200, end: 50, tex: 'saturn.jpg',
        air: { peak: 210, H: 55, g: 35, thick: 1, plasma: '#ffa0a8', layers: [{ top: 1200, name: b('Термосфер', 'Thermosphere') }, { top: 450, name: b('Стратосфер', 'Stratosphere') }, { top: 80, name: b('Тропосфер', 'Troposphere') }] },
        time: b('Кассини бараг долоон жил ниссэн', 'Cassini flew for almost seven years'),
        cruise: b('Санчир руу нисэж байна. Цагираг нь холоос харагдаж эхэллээ.', 'Flying to Saturn. You can already see the rings.'),
        near: b('Цагираг нь тоосны ширхгээс эхлээд байшингийн хэмжээтэй хүртэлх олон мөсөөс бүтдэг.', 'The rings are pieces of ice, from dust grains to chunks as big as houses.'),
        texts: [{ below: 1180, text: b('2017 онд Кассини хөлөг яг ингэж нисэн орж, шатаж дууссан.', 'In 2017 the Cassini spacecraft dived in just like this and burned up.') }, { below: 400, text: HOT }, { below: 110, text: b('Хурд чинь саарлаа. Шаравтар манангийн доор үүл харагдаж байна.', 'You have slowed down. There is golden haze, with clouds underneath.') }, { below: 53, text: HATCH }],
    },
    uranus: {
        R: 25362, v0: 22, top: 1500, end: 30, tex: 'uranus.jpg',
        air: { peak: 130, H: 28, g: 50, thick: 1.1, plasma: '#c8a8ff', layers: [{ top: 1500, name: b('Дээд стратосфер', 'Upper stratosphere') }, { top: 500, name: b('Стратосфер', 'Stratosphere') }, { top: 50, name: b('Тропосфер', 'Troposphere') }] },
        time: b('Вояжер-2 найм хагас жил ниссэн', 'Voyager 2 flew for eight and a half years'),
        cruise: b('Тэнгэрийн ван руу нисэж байна. Нар эндээс аль хэдийн тод од шиг харагдаж байна.', 'Flying to Uranus. The Sun already looks like a bright star.'),
        near: b('Энэ гариг хажуу тийшээ хэвтээд өнхрөх мэт эргэдэг.', 'This planet lies on its side and rolls around the Sun.'),
        texts: [{ below: 1450, text: b('Хүний хийсэн ямар ч аппарат энд орж үзээгүй. Чи анхных нь.', 'No machine from Earth has ever entered here. You are the first.') }, { below: 260, text: HOT }, { below: 62, text: b('Энэ бол нарны аймгийн хамгийн хүйтэн агаар. Хасах 224 хэм хүртэл хүйтэрдэг.', 'This is the coldest atmosphere in the Solar System, down to −224 °C.') }, { below: 32, text: HATCH }],
    },
    neptune: {
        R: 24622, v0: 24, top: 1000, end: 28, tex: 'neptune.jpg',
        air: { peak: 105, H: 20, g: 75, thick: 1, plasma: '#b8a0ff', layers: [{ top: 1000, name: b('Термосфер', 'Thermosphere') }, { top: 600, name: b('Стратосфер', 'Stratosphere') }, { top: 50, name: b('Тропосфер', 'Troposphere') }] },
        time: b('Вояжер-2 арван хоёр жил ниссэн', 'Voyager 2 flew for twelve years'),
        cruise: b('Далай ван руу нисэж байна. Нарны гэрэл энд хүртэл 4 цаг явдаг.', 'Flying to Neptune. Sunlight needs four hours to get here.'),
        near: b('Энэ бол хамгийн хол гариг. Нарыг нэг тойроход нь 165 жил болдог.', 'The most distant planet. One trip around the Sun takes 165 years.'),
        texts: [{ below: 980, text: b('Хүний хийсэн ямар ч аппарат энд орж үзээгүй. Чи анхных нь.', 'No machine from Earth has ever entered here. You are the first.') }, { below: 200, text: HOT }, { below: 60, text: b('Хурд чинь саарлаа. Гэхдээ энд салхи цагт 2000 км хурдтай үлээж байна.', 'You have slowed down, but the wind here blows at 2,000 km/h.') }, { below: 30, text: HATCH }],
    },
};

export const CRUISE_S = 17, ENTRY_S = 25;                   // seconds on screen
export const TRIP_S = CRUISE_S + ENTRY_S;

export interface TripPoint { alt: number; v: number; g: number; heat: number; layer: number }

export function tripAt(T: Trip, t: number): TripPoint {
    // Altitude falls exponentially, with a gentle change of pace where the entry begins
    const far = Math.log(44 * T.R), mid = Math.log(T.top), end = Math.log(T.end), w = 1.1;
    const s1 = (far - mid) / CRUISE_S, s2 = (mid - end) / ENTRY_S;
    const soft = w * Math.log(1 + Math.exp((Math.min(t, TRIP_S) - CRUISE_S) / w));
    const alt = Math.exp(far - s1 * Math.min(t, TRIP_S) + (s1 - s2) * soft);
    let v = T.v0 / Math.sqrt(1 + alt / T.R), g = 0, heat = 0, layer = -1;
    if (T.air) {
        const k = 0.5 * Math.exp(-(alt - T.air.peak) / T.air.H), f = Math.exp(-k);
        v = Math.max(v * f, 0.12);
        g = T.air.g * f * f * 2 * Math.E * k;
        heat = Math.min(1, (f ** 3) * Math.sqrt(2 * k) / 0.44);  // relative to its peak
        T.air.layers.forEach((l, i) => { if (alt <= l.top * 1.001) layer = i; });
    } else if (alt < T.top) {
        v *= Math.max(0.03, Math.log(alt / T.end) / Math.log(T.top / T.end));
    }
    return { alt, v, g, heat, layer };
}

export function tripText(T: Trip, t: number, alt: number): Bi {
    let out = t < 6 ? T.cruise : t < 11 ? T.time : T.near;
    for (const x of T.texts) if (alt < x.below && t > CRUISE_S - 2) out = x.text;
    return out;
}

/* ---------------- Far below the clouds (nobody has been there: models only) ---------------- */

export interface DeepPoint { km: number; bar: number; c: number }
export interface Deep { points: DeepPoint[]; texts: { at: number; text: Bi }[]; glow: [string, string] }
export const DEEP_S = 34;

const gas = (r: 'j' | 's'): Deep['texts'] => [
    { at: 0, text: b('Үүнээс цааш ямар ч аппарат очиж үзээгүй. Одооноос эрдэмтдийн тооцоо, загвараар л аялна.', 'No probe has gone deeper. From here we travel by calculation only.') },
    { at: 0.24, text: b('Чи 1000 км гүнд ирлээ. Устөрөгч маш их шахагдаад шингэн шиг болсон. Гэхдээ энд ямар ч гадаргуу байхгүй.', '1,000 km down. The hydrogen is squeezed until it behaves like a liquid. There is no surface to splash into.') },
    { at: 0.44, text: b('Энд гели дусал болж, гүн рүү бороо шиг унадаг байж магадгүй.', 'Here helium may condense into drops and fall like rain.') },
    { at: 0.6, text: b('Устөрөгч металл болж хувирлаа! Энэ металл цахилгаан дамжуулдаг бөгөөд гаригийн соронзон орныг үүсгэдэг.', 'The hydrogen has turned into metal! It conducts electricity and creates the planet’s magnetic field.') },
    { at: 0.86, text: r === 'j' ? b('Чи цөмд нь ойртлоо. Цөм нь хатуу бөмбөлөг биш, бүдгэрч тархсан байж магадгүйг Юнона хөлөг илрүүлсэн.', 'You are near the core. Juno found that it may be fuzzy and spread out, not a solid ball.') : b('Чи цөмд нь ойртлоо. Энд чулуу, мөс, металл холилдсон байж магадгүй.', 'You are near the core. It may be a blurry mix of rock, ice and metal.') },
];
const ice: Deep['texts'] = [
    { at: 0, text: b('Үүнээс цааш ямар ч аппарат очиж үзээгүй. Одооноос эрдэмтдийн тооцоо, загвараар л аялна.', 'No probe has gone deeper. From here we travel by calculation only.') },
    { at: 0.24, text: b('Хий улам өтгөрсөөр, халуун өтгөн шингэн болж байна.', 'The gas thickens into a hot, dense fluid.') },
    { at: 0.43, text: b('Чи ус, аммиак, метаны халуун далайд ирлээ. Энд алмаазан бороо ордог байж магадгүй!', 'A hot ocean of water, ammonia and methane. It may rain diamonds here!') },
    { at: 0.64, text: b('Маш их даралт метанаас нүүрстөрөгчийг салгаж, алмааз болгож байна. Алмаазууд гаригийн төв рүү живсээр.', 'Pressure tears carbon out of methane and squeezes it into diamonds. They keep sinking toward the core.') },
    { at: 0.86, text: b('Чи Дэлхийн хэмжээтэй чулуурхаг цөмд нь ойртлоо.', 'You are near a rocky core about the size of Earth.') },
];
export const DEEP: Record<string, Deep> = {
    jupiter: { glow: ['#ff5a1e', '#fff1c8'], texts: gas('j'), points: [{ km: 140, bar: 22, c: 147 }, { km: 1000, bar: 5e3, c: 1700 }, { km: 14000, bar: 2e6, c: 6500 }, { km: 60000, bar: 4e7, c: 18000 }] },
    saturn: { glow: ['#ff6a24', '#ffe9b0'], texts: gas('s'), points: [{ km: 260, bar: 22, c: 69 }, { km: 1000, bar: 1e3, c: 800 }, { km: 28000, bar: 2e6, c: 6000 }, { km: 48000, bar: 1e7, c: 11000 }] },
    uranus: { glow: ['#3fa0c8', '#fff0dc'], texts: ice, points: [{ km: 145, bar: 22, c: -79 }, { km: 1000, bar: 2e3, c: 700 }, { km: 7000, bar: 3e5, c: 2500 }, { km: 19500, bar: 5e6, c: 5000 }] },
    neptune: { glow: ['#3c6ee0', '#ffeedd'], texts: ice, points: [{ km: 110, bar: 22, c: -89 }, { km: 1000, bar: 3e3, c: 900 }, { km: 7000, bar: 4e5, c: 2800 }, { km: 18500, bar: 7e6, c: 5100 }] },
};
export function deepAt(D: Deep, k: number): DeepPoint {
    const marks = [0, 0.24, 0.52, 1], x = Math.min(0.99999, Math.max(0, k));
    let i = 0; while (x >= marks[i + 1]) i++;
    const f = (x - marks[i]) / (marks[i + 1] - marks[i]), p = D.points[i], q = D.points[i + 1];
    const e = (u: number, v: number) => u * Math.pow(v / u, f);
    return { km: e(p.km, q.km), bar: e(p.bar, q.bar), c: p.c + (q.c - p.c) * f };
}
