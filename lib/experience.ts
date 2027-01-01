/**
 * What would actually happen to you there.
 * Sources: vacuum — NASA SP-3006 / Scientific American (conscious 10–15 s, survivable for about 90 s if rescued);
 * Venus — Venera 13; Mars sound — Perseverance microphones (NASA/JPL); Jupiter — Galileo probe (NASA).
 */
type Bi = { mn: string; en: string };
export interface Moment { t: number; text: Bi }

export interface Experience {
    /** exploring in a suit: what you notice, seconds after stepping out */
    suit: Moment[];
    /** stepping out without a suit, in real time; null on Earth */
    bare: { moments: Moment[]; out: number; title: Bi; end: Bi; effect: 'vacuum' | 'heat' | 'noair' } | null;
    sound: { wind: number; tone: number; muffled: number }; // loudness 0..1, low-pass Hz, footsteps through air 0..1
}

const m = (t: number, mn: string, en: string): Moment => ({ t, text: { mn, en } });
const RESCUE = { mn: 'Хэрэв 90 секунд орчмын дотор даралттай өрөөнд оруулж чадвал хүнийг аварч болно. Тиймээс сансрын хувцас гэдэг бол өмсдөг жижигхэн сансрын хөлөг юм.', en: 'Rescue is possible if you are back under pressure within about 90 seconds. That is why a spacesuit is really a tiny spacecraft.' };
const NO_AIR = {
    moments: [
        m(0, 'Чи амьсгалсан ч хүчилтөрөгч байхгүй байна. Энэ агаар зөвхөн устөрөгч, гелиэс бүтдэг.', 'You breathe in, but there is no oxygen. Only hydrogen and helium.'),
        m(5, 'Маш хүйтэн салхи арьсыг чинь хөлдөөж эхэллээ.', 'The brutally cold wind starts to freeze your skin.'),
        m(9, 'Нүд чинь бүрэлзэж байна.', 'Your vision is closing in...'),
    ],
    out: 13, effect: 'noair' as const, title: { mn: '13 секундэд ухаан алдлаа', en: 'You passed out after 13 seconds' },
    end: { mn: 'Хүчилтөрөгчгүй агаараар амьсгалбал хүн 10-аас 15 секундийн дотор ухаан алддаг. Доор нь газар байхгүй тул чи үргэлжлүүлээд унасаар байна.', en: 'Breathing a gas with no oxygen shuts the brain down in 10 to 15 seconds. With no ground below, the fall just goes on.' },
};

export const EXPERIENCE: Record<string, Experience> = {
    mercury: {
        suit: [
            m(1, 'Энд чив чимээгүй байна. Агаар байхгүй учраас чи зөвхөн өөрийнхөө амьсгалыг л сонсоно.', 'Total silence. With no air, you hear only your own breath.'),
            m(9, 'Гэрлийг сарниулах агаар байхгүй тул сүүдэр нь тас хар, ирмэг нь хутга шиг хурц харагдаж байна.', 'Shadows are pitch black with razor-sharp edges. There is no air to soften them.'),
            m(18, 'Чиний хөл доорх газар 430 хэм хүртэл халдаг. Энгийн гутлын ул ийм халуунд удаан тэсэхгүй.', 'The ground under your boots can reach 430 °C. Ordinary soles would not last.'),
            m(28, 'Тэнгэр хар ч гэсэн од харагдахгүй байна. Нарны гэрэлд гялбасан газар нүдийг чинь гялбуулж байгаа юм.', 'It is daytime, so you see no stars. The bright ground dazzles your eyes.'),
        ],
        bare: {
            effect: 'vacuum', out: 13, title: { mn: '13 секундэд ухаан алдлаа', en: 'You passed out after 13 seconds' }, end: RESCUE,
            moments: [
                m(0, 'Уушгины чинь агаар шууд гараад явчихлаа. Амьсгаагаа түгжвэл уушги чинь гэмтэнэ.', 'The air rushes out of your lungs. Holding your breath would injure them.'),
                m(4, 'Улайсан халуун газар гутлыг чинь төөнөж байна.', 'The scorching ground burns through your shoes.'),
                m(8, 'Арьсан доорх ус ууршиж, бие чинь хавагнаж байна. Гэхдээ кинон дээр гардаг шиг дэлбэрчихгүй.', 'Water under your skin turns to vapour and you swell. You do not explode like in films.'),
            ],
        },
        sound: { wind: 0, tone: 200, muffled: 0 },
    },
    venus: {
        suit: [
            m(1, 'Чи энд тусгай хуяг өмссөн байгаа. Энгийн сансрын хувцас энэ даралтад шууд няцарчихна.', 'You are wearing special armour here. A normal spacesuit would be crushed.'),
            m(10, 'Энд агаар нь маш өтгөн болохоор алхах бүрд чинь ус шиг эсэргүүцнэ.', 'The air is so thick it pushes back like water with every step.'),
            m(20, 'Эдгээр чулуу үнэндээ саарал өнгөтэй. Зузаан агаар гэрлийг шүүдэг учраас бүх юм улбар шар харагдаж байна.', 'The rocks are really grey. The thick air paints everything orange.'),
            m(30, 'Салхи нь удаан мөртлөө өтгөн агаар болохоор чамайг хүчтэй түлхэнэ. Гэрэл бүх талаас ирдэг тул сүүдэр бараг байхгүй.', 'The wind is slow but shoves hard. There are almost no shadows because light comes from everywhere.'),
        ],
        bare: {
            effect: 'heat', out: 2.6, title: { mn: 'Хэдхэн хормын дотор дууслаа', en: 'It was over in moments' },
            end: { mn: 'Энэ даралт далайн 900 метрийн гүнд шумбасантай адил, халуун нь пицца шарах зуухнаас ч их. Хамгийн бат бөх хийсэн аппарат хүртэл энд ердөө 2 цаг орчим л ажилласан.', en: 'The pressure equals diving 900 metres under the sea, and it is hotter than a pizza oven. Even the toughest lander lasted only about 2 hours.' },
            moments: [m(0, 'Энд 465 хэм халуун байна. Даралт нь далайн 900 метрийн гүнд байгаатай адил!', '465 °C. Pressure like 900 metres under the sea!')],
        },
        sound: { wind: 0.5, tone: 130, muffled: 0.9 },
    },
    earth: {
        suit: [
            m(1, 'Дуулгаа тайлж болно. Хүн хамгаалалтгүй амьсгалж чадах цорын ганц газар бол Дэлхий.', 'Take off your helmet. This is the one place you can breathe freely.'),
            m(9, 'Салхины чимээ сонсогдож байна. Дуу чимээ агаараар дамждаг учраас чи үүнийг сонсож чадаж байгаа юм.', 'You can hear the wind. Sound travels through air.'),
            m(18, 'Агаар цэнхэр гэрлийг бусад өнгөнөөс илүү сарниулдаг учраас тэнгэр цэнхэр харагддаг.', 'The sky is blue because air scatters blue light the most.'),
            m(27, 'Агаарын даралт, температур, ус гээд бүх зүйл нь чамд яг таарч байгаа.', 'The pressure, temperature and water are all just right for you.'),
        ],
        bare: null,
        sound: { wind: 0.3, tone: 520, muffled: 1 },
    },
    moon: {
        suit: [
            m(1, 'Энд чив чимээгүй. Хөлийнхөө чимээг чи зөвхөн хувцсаараа дамжуулж мэдэрнэ.', 'Total silence. You feel your footsteps only through the suit.'),
            m(9, 'Тэнгэрт Дэлхий харагдаж байна. Чиний таньдаг бүх хүн яг тэнд байгаа.', 'Earth is up in the sky. Everyone you know is there.'),
            m(18, 'Эргээд мөрөө хараарай. Энд салхи байхгүй тул чиний мөр сая сая жил арилахгүй үлдэж магадгүй.', 'Look back. Your footprints could last millions of years. There is no wind to erase them.'),
            m(28, 'Үсрээд үзээрэй. Чи удаан хөвж өгсөөд, аажуухан буцаж бууна.', 'Try a jump. You float up and drift back down slowly.'),
        ],
        bare: {
            effect: 'vacuum', out: 14, title: { mn: '14 секундэд ухаан алдлаа', en: 'You passed out after 14 seconds' }, end: RESCUE,
            moments: [
                m(0, 'Уушгины чинь агаар шууд гараад явчихлаа. Орилсон ч хэн ч сонсохгүй.', 'The air rushes out of your lungs. Even if you shout, nobody can hear.'),
                m(5, 'Чи шууд хөлдчихгүй. Агааргүй орон халуун савны хана шиг дулааныг удаан алдуулдаг.', 'You do not freeze at once. A vacuum holds heat in, like a thermos.'),
                m(10, 'Хүчилтөрөгчгүй цус тархинд чинь хүрлээ. Нүд чинь бүрэлзэж эхэллээ.', 'Blood without oxygen reaches your brain. Your vision is closing in...'),
            ],
        },
        sound: { wind: 0, tone: 200, muffled: 0 },
    },
    mars: {
        suit: [
            m(1, 'Салхи үлээж байгаа ч бараг сонсогдохгүй байна. Ангарагийн агаар Дэлхийнхээс 100 дахин сийрэг.', 'The wind blows, but you barely hear it. The air is about 100 times thinner than ours.'),
            m(11, 'Агаарт хөвж байдаг нарийн улаан тоос тэнгэрийг шаравтар өнгөтэй болгодог.', 'Fine red dust in the air turns the sky butterscotch.'),
            m(20, 'Хэрэв найз чинь 8 метрийн цаанаас ярьвал хоолойных нь өндөр авиа чамд бараг сонсогдохгүй.', 'If a friend spoke from 8 metres away, the high sounds would vanish.'),
            m(30, 'Эндээс нар арай жижиг харагддаг. Намхан байхдаа эргэн тойрондоо цэнхэр туяатай болдог.', 'The Sun is smaller, and when it is low it wears a blue glow.'),
        ],
        bare: {
            effect: 'vacuum', out: 14, title: { mn: '14 секундэд ухаан алдлаа', en: 'You passed out after 14 seconds' }, end: RESCUE,
            moments: [
                m(0, 'Агаар байгаа ч хэтэрхий сийрэг тул амьсгалахад уушгинд чинь бараг юу ч орохгүй байна.', 'There is air, but far too thin. You breathe in and get almost nothing.'),
                m(5, 'Даралт маш бага учраас нүд, хэлэн дээрх чийг чинь ууршиж эхэллээ.', 'The pressure is so low that moisture on your eyes and tongue boils away.'),
                m(10, 'Толгой чинь эргэж, нүд чинь бүрэлзэж байна.', 'You feel dizzy and your vision is closing in...'),
            ],
        },
        sound: { wind: 0.1, tone: 150, muffled: 0.12 },
    },
    jupiter: {
        suit: [m(1, 'Хөл доор чинь газар байхгүй тул чи унаж байна.', 'There is no ground beneath you. You are falling.'), m(8, 'Чи энд Дэлхий дээрхээсээ 2.5 дахин хүнд болсон. Гараа өргөхөд ч хэцүү.', 'You weigh 2.5 times more than on Earth. Even lifting an arm is hard.')],
        bare: NO_AIR, sound: { wind: 0.7, tone: 420, muffled: 0 },
    },
    saturn: {
        suit: [m(1, 'Хөл доор чинь газар байхгүй. Дээшээ харвал цагираг харагдана.', 'There is no ground beneath you. Look up at the rings!'), m(5, 'Үүлэнд орохоосоо өмнө тэнгэрийг хөндөлсөн мөсөн цагиргийг хараарай.', 'See the arch of ice across the sky before you sink into the clouds.')],
        bare: NO_AIR, sound: { wind: 0.7, tone: 380, muffled: 0 },
    },
    uranus: {
        suit: [m(1, 'Хөл доор чинь газар байхгүй. Чи цэнхэр манан руу унаж байна.', 'There is no ground beneath you. You are falling into blue haze.'), m(8, 'Энэ үүлэнд өмхий өндөг үнэртүүлдэг хий байдаг.', 'The clouds here contain the gas that makes rotten eggs stink.')],
        bare: NO_AIR, sound: { wind: 0.6, tone: 360, muffled: 0 },
    },
    neptune: {
        suit: [m(1, 'Хөл доор чинь газар байхгүй. Чи нарны аймгийн хамгийн хүчтэй салхин дунд унаж байна.', 'There is no ground beneath you. You are falling through the fastest winds in the Solar System.'), m(8, 'Салхи чамайг онгоцноос ч хурдан хажуу тийш авч явж байна.', 'The wind sweeps you sideways faster than a jet plane.')],
        bare: NO_AIR, sound: { wind: 0.9, tone: 460, muffled: 0 },
    },
};

/* ---------------- Falling into a giant planet ---------------- */

/** t1: temperature (K) at 1 bar; mu: mean molar mass (g/mol); decks: cloud layers (bar, approximate) */
export const GIANTS: Record<string, { t1: number; mu: number; start: number; decks: number[] }> = {
    jupiter: { t1: 165, mu: 2.3, start: 0.28, decks: [0.75, 2.2, 5.5] },
    saturn: { t1: 134, mu: 2.2, start: 0.55, decks: [1.5, 5, 11] },
    uranus: { t1: 76, mu: 2.6, start: 0.5, decks: [1.4, 4.5] },
    neptune: { t1: 72, mu: 2.6, start: 0.5, decks: [1.4, 5] },
};
/** The Galileo probe fell silent in Jupiter at roughly this pressure (bar) */
export const FALL_END = 22;
const KAPPA = 0.305;
const FALL_SECONDS = 80;          // how long the whole fall takes on screen

export interface FallPoint { t: number; depth: number; p: number; temp: number; v: number }

/** Terminal-velocity fall of a person (100 kg with suit) through a dry-adiabatic atmosphere */
export function makeFall(id: string, g: number) {
    const G = GIANTS[id];
    const pts: FallPoint[] = [];
    let p = G.start, depth = 0, t = 0;
    const dt = 2;
    while (p < FALL_END && pts.length < 20000) {
        const temp = G.t1 * Math.pow(p, KAPPA);
        const rho = (p * 1e5 * G.mu * 1e-3) / (8.314 * temp);
        const v = Math.sqrt((2 * 100 * g) / (rho * 0.75));
        pts.push({ t, depth, p, temp, v });
        depth += v * dt; p += (rho * g * v * dt) / 1e5; t += dt;
    }
    const total = pts[pts.length - 1].t;
    const rate = Math.round(total / FALL_SECONDS);
    const at = (sec: number): FallPoint => {
        const k = Math.min(pts.length - 1.001, Math.max(0, (sec * rate) / dt));
        const i = Math.floor(k), f = k - i, a = pts[i], b = pts[i + 1];
        const l = (x: number, y: number) => x + (y - x) * f;
        return { t: l(a.t, b.t), depth: l(a.depth, b.depth), p: l(a.p, b.p), temp: l(a.temp, b.temp), v: l(a.v, b.v) };
    };
    const depthAt = (bar: number) => (pts.find(q => q.p >= bar) ?? pts[pts.length - 1]).depth;
    return { at, rate, seconds: total / rate, decks: G.decks.map(depthAt) };
}

/** Messages on the way down, by pressure */
export function fallMoment(id: string, q: FallPoint): Bi | null {
    const c = q.temp - 273.15, d = GIANTS[id].decks;
    if (q.p > 17) return { mn: 'Энд тас харанхуй байна. Нарны гэрэл ийм гүнд хүрдэггүй.', en: 'Total darkness. Sunlight does not reach this deep.' };
    if (c > 0 && c < 28) return { mn: 'Гадаа тааламжтай дулаан боллоо. Гэхдээ амьсгалах агаар байхгүй, даралт нь улам нэмэгдсээр байна.', en: 'It is pleasantly warm outside! But there is nothing to breathe, and the pressure keeps climbing.' };
    if (q.p > 9 && q.p < 13) return { mn: `Даралт ${Math.round(q.p)} бар боллоо. Усанд ${Math.round((q.p - 1) * 10)} метр шумбасантай адил шахаж байна.`, en: `${Math.round(q.p)} bar. It squeezes like diving ${Math.round((q.p - 1) * 10)} metres under water.` };
    const last = d[d.length - 1];
    if (q.p > last * 1.12 && q.p < last * 1.5) return { mn: 'Чи сүүлчийн үүлийг өнгөрлөө. Доор нь зөвхөн харанхуй байна.', en: 'You are past the last clouds. Below is only darkness.' };
    if (q.p > d[1] * 0.6 && q.p < d[1] * 0.95) return { mn: 'Доор чинь бас нэг үүлэн давхарга харагдаж байна.', en: 'Another layer of cloud appears below.' };
    if (d.some(x => q.p > x * 0.93 && q.p < x * 1.12)) return { mn: 'Чи үүлэн дотор орчихлоо. Юу ч харагдахгүй байна.', en: 'You are inside the cloud. You can see nothing.' };
    return null;
}
