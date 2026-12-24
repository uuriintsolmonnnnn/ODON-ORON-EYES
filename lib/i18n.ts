import type { Lang } from './store';
import { OBSERVER } from './events';

export const T = {
    skyNews: { mn: 'Тэнгэрийн мэдээ', en: 'Sky News' },
    upcoming: { mn: 'Удахгүй', en: 'Upcoming' },
    stories: { mn: 'Нийтлэл', en: 'Stories' },
    tonight: { mn: 'Өнөө шөнө', en: 'Tonight' },
    from: { mn: 'Улаанбаатараас', en: 'From Ulaanbaatar' },
    look: { mn: 'Харах', en: 'Look' },
    noStories: { mn: 'Удахгүй нийтлэлүүд энд гарна.', en: 'Stories will appear here soon.' },
    nothingTonight: { mn: 'Өнөө шөнө нүцгэн нүдээр харагдах гараг алга.', en: 'No bright planets up tonight.' },
    watchVideos: { mn: 'Сансрын адал явдлыг видеогоор', en: 'Space adventures on video' },
    viewFromEarth: { mn: 'Дэлхийгээс харахад', en: 'As seen from Earth' },
    backLive: { mn: 'Одоо руу буцах', en: 'Back to now' },
    verify: { mn: 'урьдчилсан тооцоо', en: 'preliminary' },
    tracking: { mn: 'Дагаж байна', en: 'Tracking' },
    viewing: { mn: 'Харж байна', en: 'Viewing' },
    solarSystem: { mn: 'Нарны аймаг', en: 'Solar System' },
    distSurface: { mn: 'Гадаргаас', en: 'Distance to surface' },
    distSun: { mn: 'Нараас', en: 'Distance to Sun' },
    // NASA data page (/today)
    nasaToday: { mn: 'NASA-гийн өнөөдрийн зураг', en: "NASA's picture of the day" },
    nasaTodayShort: { mn: 'Өдрийн зураг', en: 'Picture of the day' },
    planetGallery: { mn: 'Гарагуудын бодит зураг', en: 'Real images of the planets' },
    earlierDays: { mn: 'Өмнөх өдрүүд', en: 'Earlier days' },
    explanationEn: { mn: 'NASA-гийн тайлбар (англиар)', en: "NASA's explanation" },
    source: { mn: 'Эх сурвалж', en: 'Source' },
    licence: { mn: 'Лиценз', en: 'Licence' },
    credit: { mn: 'Зохиогч', en: 'Credit' },
    updated: { mn: 'Шинэчилсэн', en: 'Updated' },
    openHd: { mn: 'Том хэмжээгээр нээх', en: 'Open full size' },
    watchVideo: { mn: 'Видеог үзэх', en: 'Watch the video' },
    noData: { mn: 'NASA-гийн өгөгдөл хараахан татагдаагүй байна. Терминалд npm run fetch:nasa гэж ажиллуулна уу.', en: 'NASA data has not been fetched yet. Run npm run fetch:nasa in a terminal.' },
    apodMissing: { mn: 'Өнөөдрийн зураг одоогоор ирээгүй байна. NASA-гийн сервер түр ажиллахгүй байж магадгүй тул дараа дахин татна.', en: "Today's picture has not arrived yet. NASA's server may be busy, so it will be fetched again later." },
    backTo3d: { mn: 'Нарны аймаг руу буцах', en: 'Back to the Solar System' },
    // Shared navigation
    glossary: { mn: 'Нэр томьёо', en: 'Glossary' },
    platformTag: { mn: 'Монголын одон орны платформ', en: 'Mongolia Astronomy Platform' },
    // 3D view controls (HUD)
    realTime: { mn: 'Бодит цагаар', en: 'Real time' },
    overview: { mn: 'Ерөнхий', en: 'Overview' },
    focus: { mn: 'Төвлөрөх', en: 'Focus' },
    closeUp: { mn: 'Ойроос', en: 'Close-up' },
    rate: { mn: 'Хурд', en: 'Rate' },
    paused: { mn: 'Зогссон', en: 'Paused' },
    live: { mn: 'Одоо', en: 'Live' },
    liveTitle: { mn: 'Яг одоогийн бодит цаг руу шилжих', en: 'Jump to the current real time' },
    slower: { mn: 'Удаашруулах эсвэл ухраах', en: 'Slower / reverse' },
    faster: { mn: 'Хурдасгах', en: 'Faster' },
    play: { mn: 'Тоглуулах', en: 'Play' },
    pause: { mn: 'Түр зогсоох', en: 'Pause' },
    millionKm: { mn: 'сая км', en: 'million km' },
    // Info panel
    explore: { mn: 'Судлах биет', en: 'Explore' },
    livePosition: { mn: 'Одоогийн байрлал', en: 'Live position' },
    fromEarth: { mn: 'Дэлхийгээс', en: 'From Earth' },
    fromSun: { mn: 'Нараас', en: 'From Sun' },
    lightTime: { mn: 'Гэрэл нь бидэнд хүрэх хугацаа', en: 'Its light reaches us in' },
    analyzeArchive: { mn: 'Архивын өгөгдөл шинжлэх', en: 'Analyze archive data' },
    pythonLab: { mn: 'Python лаборатори нээх', en: 'Launch Python Lab' },
    flyClose: { mn: 'Ойроос харах', en: 'Fly in close' },
    close: { mn: 'Хаах', en: 'Close' },
    unitS: { mn: 'сек', en: 's' },
    unitMin: { mn: 'мин', en: 'min' },
    unitH: { mn: 'цаг', en: 'h' },
    // Glossary page
    glossaryTitle: { mn: 'Сансрын нэр томьёо', en: 'Space glossary' },
    glossaryIntro: { mn: 'Энэ сайтын бүх хуудас нэр томьёогоо эндээс авдаг. Нэг үгийг хаана ч ижилхэн бичнэ.', en: 'Every page on this site takes its words from here, so a term is always written the same way.' },
    search: { mn: 'Хайх', en: 'Search' },
    all: { mn: 'Бүгд', en: 'All' },
    notUsed: { mn: 'Хэрэглэхгүй хэлбэр', en: 'Form we do not use' },
    draftBadge: { mn: 'Хянагдаагүй', en: 'Not yet reviewed' },
    noMatch: { mn: 'Ийм үг олдсонгүй.', en: 'No matching words.' },
    termsCount: { mn: 'нэр томьёо', en: 'terms' },
} as const;

export const t = (key: keyof typeof T, lang: Lang) => T[key][lang];

const WEEKDAYS = { mn: ['Ням', 'Даваа', 'Мягмар', 'Лхагва', 'Пүрэв', 'Баасан', 'Бямба'], en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] };
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Date in Ulaanbaatar time, e.g. "12-р сарын 14, Даваа" / "Mon, Dec 14" */
export function fmtLocalDate(iso: string, lang: Lang, withTime = false) {
    const d = new Date(Date.parse(iso) + OBSERVER.utcOffsetH * 3_600_000);
    const day = d.getUTCDate(), mon = d.getUTCMonth(), wd = d.getUTCDay();
    const hm = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
    if (lang === 'mn') return `${mon + 1}-р сарын ${day}, ${WEEKDAYS.mn[wd]}${withTime ? ` · ${hm}` : ''}`;
    return `${WEEKDAYS.en[wd]}, ${MONTHS_EN[mon]} ${day}${withTime ? ` · ${hm}` : ''}`;
}
