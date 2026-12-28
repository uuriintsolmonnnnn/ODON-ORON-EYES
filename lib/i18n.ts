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
    landOn: { mn: 'Гадаргуу дээр буух', en: 'Land on the surface' },
    landClouds: { mn: 'Үүл рүү нь унах', en: 'Fall into the clouds' },
    sfTemp: { mn: 'Температур', en: 'Temperature' },
    sfAir: { mn: 'Агаар', en: 'Air' },
    sfWeight: { mn: '50 кг хүний жин', en: 'A 50 kg person feels like' },
    sfSun: { mn: 'Нарны харагдах өргөн', en: 'Sun’s apparent width' },
    sfSame: { mn: 'Дэлхийнхтэй адил', en: 'Same as from Earth' },
    sfHidden: { mn: 'Үүлэнд далдлагдсан', en: 'Hidden by clouds' },
    sfBare: { mn: 'Хувцасгүй бол?', en: 'Without a suit?' },
    sfSuitOn: { mn: 'Хувцсаа өмсөх', en: 'Put the suit on' },
    sfNoSuit: { mn: 'Сансрын хувцасгүй', en: 'No spacesuit' },
    sfAgain: { mn: 'Хувцастай дахин үзэх', en: 'Try again with a suit' },
    sfFallAgain: { mn: 'Дахин унах', en: 'Fall again' },
    sfSim: { mn: 'Энэ бол шинжлэх ухааны баримтад тулгуурласан загварчлал.', en: 'This is a simulation based on scientific findings.' },
    sfFallTitle: { mn: 'Хувцас чинь цааш тэсэхгүй', en: 'Your suit cannot take any more' },
    sfDepth: { mn: 'Унасан зам', en: 'Fallen' },
    sfPressure: { mn: 'Даралт', en: 'Pressure' },
    sfSpeed: { mn: 'Хурд', en: 'Speed' },
    sfFaster: { mn: 'Хугацаа хурдасгасан', en: 'Time sped up' },
    sfSoundOn: { mn: 'Дуу асаах', en: 'Sound on' },
    sfSoundOff: { mn: 'Дуу хаах', en: 'Sound off' },
    jyAlt: { mn: 'Гадаргуу хүртэл', en: 'To the surface' },
    jyAltGas: { mn: 'Үүл хүртэл', en: 'To the clouds' },
    jyLoad: { mn: 'Ачаалал ба халалт', en: 'G-load and heat' },
    jyHeat: { mn: 'Хуягны халалт', en: 'Heat shield' },
    jySkip: { mn: 'Шууд буух', en: 'Skip the flight' },
    jyJump: { mn: 'Үсрэх', en: 'Jump out' },
    jyDeeper: { mn: 'Цааш, цөм рүү', en: 'Deeper, to the core' },
    jyCoreTitle: { mn: 'Гаригийн төвд ирлээ', en: 'You reached the heart of the planet' },
    jyModel: { mn: 'Эрдэмтдийн загварт тулгуурласан төсөөлөл', en: 'Imagined, based on scientific models' },
    jyApprox: { mn: 'Ойролцоо тоо', en: 'Approximate values' },
    jyAgain: { mn: 'Эхнээс нь нисэх', en: 'Fly again from space' },
    sfTakeOff: { mn: 'Хөөрөх', en: 'Take off' },
    sfDescending: { mn: 'Бууж байна', en: 'Descending' },
    sfSinking: { mn: 'Үүл рүү доошилж байна', en: 'Dropping toward the clouds' },
    sfWalk: { mn: 'Урагш', en: 'Walk' },
    sfJump: { mn: 'Үсрэх', en: 'Jump' },
    sfJumped: { mn: 'Чи үсэрсэн:', en: 'You jumped' },
    sfHintRock: { mn: 'Чирж эргэн тойрноо хар · WASD алхах · Shift гүйх · Space үсрэх · Esc хөөрөх', en: 'Drag to look · WASD to walk · Shift to run · Space to jump · Esc to take off' },
    sfHintCloud: { mn: 'Чирж эргэн тойрноо хар · Esc хөөрөх', en: 'Drag to look around · Esc to take off' },
    sfModelRock: { mn: 'Тоонууд бодит. Газрын хэлбэрийг компьютерээр загварчилсан.', en: 'The numbers are real. The terrain is a computer model of the area.' },
    sfModelCloud: { mn: 'Тоонууд бодит. Үүлсийг компьютерээр загварчилсан.', en: 'The numbers are real. The clouds are a computer model.' },
    distSun: { mn: 'Нараас', en: 'Distance to Sun' },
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
