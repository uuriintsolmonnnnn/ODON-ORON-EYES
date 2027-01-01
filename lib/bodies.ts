import type { Lang } from './store';

type Bi = Record<Lang, string>;
const b = (mn: string, en: string): Bi => ({ mn, en });

/** What the main screen says about each body: one line, a few facts, one accent colour */
export interface BodyCopy { accent: string; line: Bi; diameterKm: number; temp: Bi; day: Bi; year: Bi }

export const BODIES: Record<string, BodyCopy> = {
    sun: { accent: '#ffc65c', diameterKm: 1_392_000, line: b('Нарны аймгийг бүхэлд нь гэрэлтүүлж, халааж байдаг од.', 'The star that lights everything we know.'), temp: b('Гадаргуу 5500 °C', '5,500 °C at the surface'), day: b('Экватор дээрээ 25 хоног', '25 Earth days at the equator'), year: b('', '') },
    mercury: { accent: '#d8c2a6', diameterKm: 4_879, line: b('Наранд хамгийн ойр, хамгийн жижиг гариг.', 'The smallest planet, and the closest to the Sun.'), temp: b('−180-аас 430 °C', '−180 to 430 °C'), day: b('Дэлхийн 176 хоног', '176 Earth days'), year: b('88 хоног', '88 days') },
    venus: { accent: '#f3c581', diameterKm: 12_104, line: b('Зузаан үүлнийхээ доор хар тугалга хайлмаар халуун байдаг гариг.', 'Under its thick clouds it is hot enough to melt lead.'), temp: b('465 °C', '465 °C'), day: b('Дэлхийн 117 хоног', '117 Earth days'), year: b('225 хоног', '225 days') },
    earth: { accent: '#8cc4ff', diameterKm: 12_756, line: b('Амьдрал байдаг гэдгийг нь бид мэддэг цорын ганц гариг.', 'The only world we know that has life.'), temp: b('Дунджаар 15 °C', '15 °C on average'), day: b('24 цаг', '24 hours'), year: b('365 хоног', '365 days') },
    moon: { accent: '#dfe3ea', diameterKm: 3_474, line: b('Дэлхийгээс гадна хүн хөл тавьсан ганц газар.', 'The only place beyond Earth where people have walked.'), temp: b('−130-аас 120 °C', '−130 to 120 °C'), day: b('Дэлхийн 29.5 хоног', '29.5 Earth days'), year: b('Дэлхийг 27 хоногт тойрно', 'Circles Earth in 27 days') },
    mars: { accent: '#ff9468', diameterKm: 6_792, line: b('Эрт цагт голтой, нууртай байсан улаан гариг.', 'A red planet that once had rivers and lakes.'), temp: b('Дунджаар −65 °C', '−65 °C on average'), day: b('24 цаг 39 минут', '24 h 39 min'), year: b('687 хоног', '687 days') },
    jupiter: { accent: '#f2bd90', diameterKm: 142_984, line: b('Дэлхийгээс ч том шуургатай, хамгийн аварга гариг.', 'The giant of them all, with a storm wider than Earth.'), temp: b('Үүлэндээ −108 °C', '−108 °C in the clouds'), day: b('9 цаг 56 минут', '9 h 56 min'), year: b('11.9 жил', '11.9 years') },
    saturn: { accent: '#efd596', diameterKm: 120_536, line: b('Мөсөн цагирагтай, уснаас ч хөнгөн гариг.', 'Ringed with ice, and less dense than water.'), temp: b('Үүлэндээ −139 °C', '−139 °C in the clouds'), day: b('10 цаг 33 минут', '10 h 33 min'), year: b('29 жил', '29 years') },
    uranus: { accent: '#9de4e4', diameterKm: 51_118, line: b('Хажуу тийшээ хэвтээд эргэдэг хүйтэн гариг.', 'A cold world that spins lying on its side.'), temp: b('Үүлэндээ −197 °C', '−197 °C in the clouds'), day: b('17 цаг 14 минут', '17 h 14 min'), year: b('84 жил', '84 years') },
    neptune: { accent: '#8badff', diameterKm: 49_528, line: b('Нарнаас хамгийн хол, хамгийн хүчтэй салхитай гариг.', 'The farthest planet, with the fastest winds.'), temp: b('Үүлэндээ −201 °C', '−201 °C in the clouds'), day: b('16 цаг 6 минут', '16 h 6 min'), year: b('165 жил', '165 years') },
};

export const DEFAULT_ACCENT = '#f1e7d6';           // warm starlight, when nothing is selected
export const accentOf = (id: string | null | undefined) => (id && BODIES[id]?.accent) || DEFAULT_ACCENT;

export const RATE_NAMES: Bi[] = [
    b('Бодит хугацаа', 'Real time'), b('1 секундэд 1 минут', '1 min per second'), b('1 секундэд 15 минут', '15 min per second'),
    b('1 секундэд 1 цаг', '1 hour per second'), b('1 секундэд 6 цаг', '6 hours per second'), b('1 секундэд 1 хоног', '1 day per second'),
    b('1 секундэд 7 хоног', '1 week per second'), b('1 секундэд 1 сар', '1 month per second'), b('1 секундэд 1 жил', '1 year per second'),
];

/** 1234567 → "1 234 567" */
export const groupDigits = (v: number) => Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
