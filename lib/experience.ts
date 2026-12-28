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
const RESCUE = { mn: '90 секунд орчмын дотор даралттай өрөөнд оруулбал аврагдах боломжтой. Тийм ч учраас сансрын хувцас бол жижигхэн хөлөг гэсэн үг.', en: 'Rescue is possible if you are back under pressure within about 90 seconds. That is why a spacesuit is really a tiny spacecraft.' };
const NO_AIR = {
    moments: [
        m(0, 'Амьсгалахад хүчилтөрөгч огт алга. Зөвхөн устөрөгч, гели.', 'You breathe in, but there is no oxygen. Only hydrogen and helium.'),
        m(5, 'Аймшигтай хүйтэн салхи арьсыг чинь хөлдөөж эхэллээ.', 'The brutally cold wind starts to freeze your skin.'),
        m(9, 'Нүд чинь бүрэлзэж байна...', 'Your vision is closing in...'),
    ],
    out: 13, effect: 'noair' as const, title: { mn: '13 секундэд ухаан алдлаа', en: 'You passed out after 13 seconds' },
    end: { mn: 'Хүчилтөрөгчгүй хийгээр амьсгалахад тархи 10–15 секундэд унтардаг. Доор нь газар байхгүй тул уналт үргэлжилсээр.', en: 'Breathing a gas with no oxygen shuts the brain down in 10 to 15 seconds. With no ground below, the fall just goes on.' },
};

export const EXPERIENCE: Record<string, Experience> = {
    mercury: {
        suit: [
            m(1, 'Чив чимээгүй. Агааргүй учраас өөрийн амьсгалаа л сонсоно.', 'Total silence. With no air, you hear only your own breath.'),
            m(9, 'Сүүдэр тас хар, ирмэг нь хутга шиг хурц. Гэрлийг сарниах агаар алга.', 'Shadows are pitch black with razor-sharp edges. There is no air to soften them.'),
            m(18, 'Хөл доорх газар 430 °C хүрдэг. Энгийн хувцасны ул удаан тэсэхгүй.', 'The ground under your boots can reach 430 °C. Ordinary soles would not last.'),
            m(28, 'Өдөр хэдий ч од харагдахгүй. Гэрэлтсэн газар нүдийг чинь гялбуулж байна.', 'It is daytime, so you see no stars. The bright ground dazzles your eyes.'),
        ],
        bare: {
            effect: 'vacuum', out: 13, title: { mn: '13 секундэд ухаан алдлаа', en: 'You passed out after 13 seconds' }, end: RESCUE,
            moments: [
                m(0, 'Уушгины агаар чинь шууд гарч одлоо. Амьсгаагаа түгжвэл уушги гэмтэнэ.', 'The air rushes out of your lungs. Holding your breath would injure them.'),
                m(4, 'Улаан халуун газар гутлыг чинь төөнөж байна.', 'The scorching ground burns through your shoes.'),
                m(8, 'Арьсан доорх ус ууршиж, бие хавагнана. Гэхдээ кинон дээрх шиг дэлбэрэхгүй.', 'Water under your skin turns to vapour and you swell. You do not explode like in films.'),
            ],
        },
        sound: { wind: 0, tone: 200, muffled: 0 },
    },
    venus: {
        suit: [
            m(1, 'Чи энд тусгай хуягтай. Энгийн сансрын хувцас шууд няцарна.', 'You are wearing special armour here. A normal spacesuit would be crushed.'),
            m(10, 'Агаар нь ус шиг өтгөн. Алхах бүрд эсэргүүцэл мэдрэгдэнэ.', 'The air is so thick it pushes back like water with every step.'),
            m(20, 'Чулуунууд үнэндээ саарал. Зузаан агаар бүхнийг улбар шар болгож байна.', 'The rocks are really grey. The thick air paints everything orange.'),
            m(30, 'Салхи удаан ч маш хүчтэй түлхэнэ. Сүүдэр бараг алга, гэрэл бүх талаас ирнэ.', 'The wind is slow but shoves hard. There are almost no shadows because light comes from everywhere.'),
        ],
        bare: {
            effect: 'heat', out: 2.6, title: { mn: 'Хэдхэн хормын дотор дууслаа', en: 'It was over in moments' },
            end: { mn: 'Даралт нь усанд 900 метр шумбасантай адил, халуун нь пицца шатаах зуухнаас ч их. Хамгийн бат бөх аппарат ч энд ердөө 2 цаг орчим тэссэн.', en: 'The pressure equals diving 900 metres under the sea, and it is hotter than a pizza oven. Even the toughest lander lasted only about 2 hours.' },
            moments: [m(0, '465 °C. Далайн 900 метрийн гүн шиг даралт!', '465 °C. Pressure like 900 metres under the sea!')],
        },
        sound: { wind: 0.5, tone: 130, muffled: 0.9 },
    },
    earth: {
        suit: [
            m(1, 'Дуулгаа тайл. Энд л чи хамгаалалтгүй амьсгалж чадна.', 'Take off your helmet. This is the one place you can breathe freely.'),
            m(9, 'Салхины чимээ сонсогдож байна. Дуу агаараар дамждаг.', 'You can hear the wind. Sound travels through air.'),
            m(18, 'Агаар цэнхэр гэрлийг хамгийн их сарниадаг учраас тэнгэр цэнхэр.', 'The sky is blue because air scatters blue light the most.'),
            m(27, 'Агаарын даралт, температур, ус гурав нь чамд яг таарсан.', 'The pressure, temperature and water are all just right for you.'),
        ],
        bare: null,
        sound: { wind: 0.3, tone: 520, muffled: 1 },
    },
    moon: {
        suit: [
            m(1, 'Чив чимээгүй. Хөлийн чимээ зөвхөн хувцсаар чинь дамжина.', 'Total silence. You feel your footsteps only through the suit.'),
            m(9, 'Тэнгэрт Дэлхий харагдаж байна. Чиний мэдэх бүх хүн тэнд байгаа.', 'Earth is up in the sky. Everyone you know is there.'),
            m(18, 'Эргэж хар: чиний мөр сая сая жил үлдэж магадгүй. Арилгах салхи алга.', 'Look back: your footprints could last millions of years. There is no wind to erase them.'),
            m(28, 'Space дарж үсрээд үз. Удаан хөвөөд буцаж бууна.', 'Try a jump. You float up and drift back down slowly.'),
        ],
        bare: {
            effect: 'vacuum', out: 14, title: { mn: '14 секундэд ухаан алдлаа', en: 'You passed out after 14 seconds' }, end: RESCUE,
            moments: [
                m(0, 'Уушгины агаар чинь шууд гарч одлоо. Орилсон ч хэн ч сонсохгүй.', 'The air rushes out of your lungs. Even if you shout, nobody can hear.'),
                m(5, 'Шууд хөлдөхгүй. Вакуум халуун савны хана шиг дулааныг удаан алдуулдаг.', 'You do not freeze at once. A vacuum holds heat in, like a thermos.'),
                m(10, 'Тархинд хүчилтөрөгчгүй цус хүрлээ. Нүд бүрэлзэж байна...', 'Blood without oxygen reaches your brain. Your vision is closing in...'),
            ],
        },
        sound: { wind: 0, tone: 200, muffled: 0 },
    },
    mars: {
        suit: [
            m(1, 'Салхи үлээж байгаа ч бараг сонсогдохгүй. Агаар нь Дэлхийнхээс 100 дахин сийрэг.', 'The wind blows, but you barely hear it. The air is about 100 times thinner than ours.'),
            m(11, 'Агаарт хөвөх улаан тоос тэнгэрийг шаравтар болгодог.', 'Fine red dust in the air turns the sky butterscotch.'),
            m(20, 'Найз чинь 8 метрийн цаанаас ярихад өндөр авиа нь бараг алга болно.', 'If a friend spoke from 8 metres away, the high sounds would vanish.'),
            m(30, 'Нар арай жижиг, намхан байхдаа эргэн тойрноо цэнхэр туяатай.', 'The Sun is smaller, and when it is low it wears a blue glow.'),
        ],
        bare: {
            effect: 'vacuum', out: 14, title: { mn: '14 секундэд ухаан алдлаа', en: 'You passed out after 14 seconds' }, end: RESCUE,
            moments: [
                m(0, 'Агаар байгаа ч хэтэрхий сийрэг. Амьсгалахад юу ч орохгүй байна.', 'There is air, but far too thin. You breathe in and get almost nothing.'),
                m(5, 'Даралт маш бага тул нүд, хэлэн дээрх чийг ууршиж эхэллээ.', 'The pressure is so low that moisture on your eyes and tongue boils away.'),
                m(10, 'Толгой эргэж, нүд бүрэлзэж байна...', 'You feel dizzy and your vision is closing in...'),
            ],
        },
        sound: { wind: 0.1, tone: 150, muffled: 0.12 },
    },
    jupiter: {
        suit: [m(1, 'Хөл доор чинь газар алга. Чи унаж байна.', 'There is no ground beneath you. You are falling.'), m(8, 'Чи Дэлхий дээрхээс 2.5 дахин хүнд. Гараа өргөхөд ч хэцүү.', 'You weigh 2.5 times more than on Earth. Even lifting an arm is hard.')],
        bare: NO_AIR, sound: { wind: 0.7, tone: 420, muffled: 0 },
    },
    saturn: {
        suit: [m(1, 'Хөл доор чинь газар алга. Дээшээ хар: цагираг!', 'There is no ground beneath you. Look up: the rings!'), m(5, 'Үүлэнд орохоос өмнө тэнгэрийг хөндөлсөн мөсөн нумыг хараарай.', 'See the arch of ice across the sky before you sink into the clouds.')],
        bare: NO_AIR, sound: { wind: 0.7, tone: 380, muffled: 0 },
    },
    uranus: {
        suit: [m(1, 'Хөл доор чинь газар алга. Чи цэнхэр манан руу унаж байна.', 'There is no ground beneath you. You are falling into blue haze.'), m(8, 'Дээд үүлэнд нь өмхий өндөг үнэртүүлдэг хий бий.', 'The clouds here contain the gas that makes rotten eggs stink.')],
        bare: NO_AIR, sound: { wind: 0.6, tone: 360, muffled: 0 },
    },
    neptune: {
        suit: [m(1, 'Хөл доор чинь газар алга. Нарны аймгийн хамгийн хүчтэй салхинд унаж байна.', 'There is no ground beneath you. You are falling through the fastest winds in the Solar System.'), m(8, 'Салхи чамайг онгоцноос ч хурдан хажуу тийш нь авч одно.', 'The wind sweeps you sideways faster than a jet plane.')],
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
    if (q.p > 17) return { mn: 'Тас харанхуй. Нарны гэрэл энд хүрэхгүй.', en: 'Total darkness. Sunlight does not reach this deep.' };
    if (c > 0 && c < 28) return { mn: 'Гадаа тааламжтай дулаан боллоо! Гэвч амьсгалах агаар алга, даралт улам нэмэгдсээр.', en: 'It is pleasantly warm outside! But there is nothing to breathe, and the pressure keeps climbing.' };
    if (q.p > 9 && q.p < 13) return { mn: `${Math.round(q.p)} бар. Усанд ${Math.round((q.p - 1) * 10)} метр шумбасантай адил шахаж байна.`, en: `${Math.round(q.p)} bar. It squeezes like diving ${Math.round((q.p - 1) * 10)} metres under water.` };
    const last = d[d.length - 1];
    if (q.p > last * 1.12 && q.p < last * 1.5) return { mn: 'Сүүлчийн үүлийг өнгөрлөө. Доор нь зөвхөн харанхуй.', en: 'You are past the last clouds. Below is only darkness.' };
    if (q.p > d[1] * 0.6 && q.p < d[1] * 0.95) return { mn: 'Доор дахин нэг үүлэн давхарга харагдаж байна.', en: 'Another layer of cloud appears below.' };
    if (d.some(x => q.p > x * 0.93 && q.p < x * 1.12)) return { mn: 'Үүлэн дотор орлоо. Юу ч харагдахгүй байна.', en: 'You are inside the cloud. You can see nothing.' };
    return null;
}
