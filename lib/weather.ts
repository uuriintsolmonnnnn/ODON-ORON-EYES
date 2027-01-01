/**
 * The weather a visitor can choose after landing. Only weather that has been measured, or that
 * published studies predict. Where scientists are not sure, the text says so.
 */
type Bi = { mn: string; en: string };
const b = (mn: string, en: string): Bi => ({ mn, en });

/** How it looks. Everything is optional; clear weather is an empty object. */
export interface Fx {
    over?: number; overCol?: string;    // how far clouds or dust cover the sky, and their colour
    sun?: number;                       // how much sunlight is left
    see?: number;                       // how far you can see, compared with a clear day
    rain?: { speed: number; size: number; n: number; col: string; slant: number };
    snow?: { speed: number; size: number; n: number; col: string; cube?: boolean; /** shapeless grains */ plain?: boolean; drift: number };
    dust?: { speed: number; n: number; col: string };
    hail?: boolean; bolt?: 'near' | 'glow'; often?: number;      // seconds between flashes
    acid?: number; melt?: boolean; frost?: number; devils?: boolean;
    wind?: number;                      // km per second, for the clouds of the giants
    shake?: number; sound?: 'rain' | 'wind' | 'storm';
}
export interface Weather {
    id: string; icon: 'sun' | 'rain' | 'snow' | 'fog' | 'bolt' | 'wind' | 'hot' | 'cold' | 'hail' | 'gem' | 'drop' | 'cloud' | 'fall';
    name: Bi; text: Bi; rows: [Bi, Bi][]; source?: string; url?: string;
    fx?: Fx; go?: { deep: number } | 'day' | 'night'; aim?: { az: number; alt: number; fov?: number };
}
const TEMP = b('Температур', 'Temperature'), WIND = b('Салхи', 'Wind'), PRESS = b('Даралт', 'Pressure'), SEE = b('Үзэгдэх орчин', 'Visibility'), FALL = b('Унах хурд', 'Falling speed');

const DIAMOND: Weather = {
    id: 'diamond', icon: 'gem', name: b('Алмаазан бороо', 'Diamond rain'), go: { deep: 0.45 }, rows: [],
    text: b('Гүн рүү шумбаж алмаазан бороог харна.', 'Dive down to see the diamond rain.'),
};

export const WEATHER: Record<string, Weather[]> = {
    mercury: [
        { id: 'heat', icon: 'hot', name: b('Өдрийн халуун', 'Heat of the day'), go: 'day', rows: [[TEMP, b('430 °C', '430 °C')], [WIND, b('Агаар бараг байхгүй', 'Almost no air')]],
            text: b('Буд гариг нарнаас маш ойрхон тул өдөртөө зуухнаас ч халуун болдог. Агаар бараг байхгүй учраас салхи, үүл, бороо гэж энд хэзээ ч байдаггүй.', 'Mercury is so close to the Sun that by day it is hotter than an oven. It has almost no air, so there is never any wind, cloud or rain.'), source: 'NASA', url: 'https://science.nasa.gov/mercury/facts/' },
        { id: 'cold', icon: 'cold', name: b('Шөнийн хүйтэн', 'Cold of the night'), go: 'night', rows: [[TEMP, b('−180 °C', '−180 °C')], [WIND, b('Агаар бараг байхгүй', 'Almost no air')]],
            text: b('Дулааныг барьж үлдэх агаар байхгүй болохоор нар жаргамагц газар хурдан хөрдөг. Өдөр, шөнийн температурын зөрүү 600 хэм давдаг.', 'There is no air to hold the warmth, so the ground cools fast once the Sun is down. Day and night differ by more than 600 degrees.'), source: 'NASA', url: 'https://science.nasa.gov/mercury/facts/' },
    ],
    venus: [
        { id: 'heat', icon: 'hot', name: b('Аагим халуун', 'Crushing heat'), fx: { melt: true, see: 0.8 }, rows: [[TEMP, b('465 °C', '465 °C')], [PRESS, b('Дэлхийнхээс 92 дахин их', '92 times Earth’s')], [WIND, b('Цагт 10 км хүрэхгүй', 'Under 10 km/h')]],
            text: b('Сугар бол хамгийн халуун гариг. Чиний өмнө байгаа хар тугалга 327 хэмд хайлдаг болохоор энд шууд л шалбааг болно. Халуун агаар алсын зүйлсийг долгиолуулж харагдуулдаг. Ийм халуун өдөр, шөнөгүй үргэлжилдэг.', 'Venus is the hottest planet. Lead melts at 327 degrees, so the block in front of you turns into a puddle here. The hot air makes distant things ripple. It stays this hot by day and by night.'), source: 'NASA', url: 'https://www.nasa.gov/sites/default/files/files/Venus_Lithograph.pdf', aim: { az: 13, alt: -25, fov: 56 } },
        { id: 'acid', icon: 'rain', name: b('Хүчлийн бороо', 'Acid rain'), fx: { acid: 1, over: 0.3, overCol: '#8a5a24', sun: 0.7 }, rows: [[b('Бороо ордог өндөр', 'It rains at'), b('50 км орчим', 'about 50 km up')], [b('Ууршиж дуусах өндөр', 'It is gone by'), b('30 км орчим', 'about 30 km up')]],
            text: b('Үүлэнд нь хүхрийн хүчлийн бороо ордог. Гэхдээ доошлох тусам улам халуун болдог учраас дусал бүр газарт хүрэлгүй ууршчихдаг. Дээшээ харвал үүлнээс унжсан саарал судлуудыг олж харна.', 'Its clouds rain sulfuric acid. But the air gets hotter all the way down, so every drop boils away before it can reach the ground. Look up and you will see the grey streaks hanging from the clouds.'), source: 'BIRA-IASB', url: 'https://aeronomy.be/en/encyclopedia/acid-rain-venus-evaporates', aim: { az: 20, alt: 34 } },
        { id: 'bolt', icon: 'bolt', name: b('Аянга', 'Lightning'), fx: { bolt: 'glow', often: 3.2, over: 0.45, overCol: '#6a3f18', sun: 0.45 }, rows: [[b('Баталгаа', 'Proof'), b('Маргаантай хэвээр', 'Still debated')]],
            text: b('Сугар дээр аянга цахидаг эсэхийг эрдэмтэд 40 шахам жил маргаж байна. Зарим хөлөг аянгатай төстэй дохио барьсан ч сүүлийн судалгаа өөр шалтгаантай байж болохыг харуулсан. Тиймээс энэ бол таамаг дүрслэл юм.', 'Scientists have argued for about 40 years over whether there is lightning on Venus. Some spacecraft picked up signals that look like it, but recent studies suggest another cause. What you see here is therefore only a possibility.'), source: 'CU Boulder', url: 'https://www.colorado.edu/today/2023/10/02/does-lightning-strike-venus-maybe-not-study-suggests', aim: { az: 20, alt: 16 } },
    ],
    earth: [
        { id: 'clear', icon: 'sun', name: b('Цэлмэг', 'Clear'), fx: {}, rows: [[SEE, b('Хэдэн арван километр', 'Tens of kilometres')]], text: b('Цэлмэг өдөр агаар цэнхэр гэрлийг бусад өнгөнөөс илүү сарниулдаг учраас тэнгэр цэнхэр харагддаг.', 'On a clear day the air scatters blue light more than any other colour, and that is why the sky looks blue.') },
        { id: 'rain', icon: 'rain', name: b('Бороо', 'Rain'), fx: { rain: { speed: 8.5, size: 0.42, n: 5200, col: '#dfe9f2', slant: 0.16 }, over: 0.93, overCol: '#87929c', sun: 0.12, see: 0.16, sound: 'rain' }, rows: [[FALL, b('Секундэд 9 м хүртэл', 'up to 9 m per second')], [b('Дуслын голч', 'Drop width'), b('6 мм хүртэл', 'up to 6 mm')]],
            text: b('Далай, нуурын ус ууршаад дээшээ хөөрч, хүйтэн агаарт үүл болж, дараа нь бороо болоод буцаж унадаг. Шингэн усан бороо ордог газар гэж бидний мэдэх ганц ертөнц бол Дэлхий.', 'Water from seas and lakes evaporates, rises, turns into cloud in the cold air and falls back as rain. Earth is the only world we know where it rains liquid water.'), source: 'Astronomy', url: 'https://www.astronomy.com/science/how-big-would-methane-raindrops-be-on-titan/' },
        { id: 'storm', icon: 'bolt', name: b('Аадар, аянга', 'Thunderstorm'), fx: { rain: { speed: 9, size: 0.55, n: 7600, col: '#cfdbe6', slant: 0.42 }, over: 0.97, overCol: '#4a545f', sun: 0.05, see: 0.12, bolt: 'near', often: 3.4, sound: 'storm' }, rows: [[b('Аянгын халуун', 'Heat of lightning'), b('30 000 °C орчим', 'about 30,000 °C')]],
            text: b('Үүлэн доторх мөс, усны ширхгүүд хоорондоо мөргөлдөж цахилгаанждаг. Тэр цахилгаан газар руу буух үедээ агаарыг нарны гадаргаас тав дахин халуун болгож халаадаг. Халсан агаар тэлэхэд тэнгэр дуугардаг.', 'Bits of ice and water collide inside the cloud and build up charge. When it strikes the ground it heats the air to five times the temperature of the Sun’s surface. Thunder is the sound of that air bursting outward.'), source: 'NOAA', url: 'https://www.weather.gov/safety/lightning-temperature', aim: { az: 30, alt: 8 } },
        { id: 'snow', icon: 'snow', name: b('Цас', 'Snow'), fx: { snow: { speed: 1.3, size: 0.05, n: 6500, col: '#ffffff', drift: 0.9 }, over: 0.95, overCol: '#c4ccd4', sun: 0.2, see: 0.07, frost: 1, sound: 'wind' }, rows: [[FALL, b('Секундэд 1.5 м орчим', 'about 1.5 m per second')], [b('Хэлбэр', 'Shape'), b('Зургаан талтай', 'Six sides')]],
            text: b('Ус хөлдөхдөө зургаан талтай талст үүсгэдэг тул Дэлхийн цасан ширхэг үргэлж зургаан талтай байдаг. Ангарагийн цас харин дөрвөлжин шоо хэлбэртэй.', 'Water freezes into crystals with six sides, so every snowflake on Earth has six sides. Snow on Mars is shaped like tiny cubes instead.'), source: 'NASA', url: 'https://www.nasa.gov/solar-system/nasa-explores-a-winter-wonderland-on-mars/' },
        { id: 'fog', icon: 'fog', name: b('Манан', 'Fog'), fx: { over: 0.97, overCol: '#b3bec6', sun: 0.2, see: 0.0036 }, rows: [[SEE, b('1 км хүрэхгүй', 'Less than 1 km')]],
            text: b('Манан гэдэг бол газарт тулсан үүл юм. Шөнө нуурын чийгтэй агаар хөрөхөд маш жижиг усан дуслууд агаарт тогтдог.', 'Fog is simply a cloud that touches the ground. When the moist air over the lake cools at night, tiny drops of water stay hanging in it.') },
    ],
    mars: [
        { id: 'clear', icon: 'sun', name: b('Цэлмэг', 'Clear'), fx: {}, rows: [[TEMP, b('Дунджаар −65 °C', '−65 °C on average')], [PRESS, b('Дэлхийнхээс 100 дахин бага', '100 times less than Earth’s')]], text: b('Цэлмэг өдөр ч агаарт нь нарийн улаан тоос хөвж байдаг тул тэнгэр нь шаравтар өнгөтэй харагддаг.', 'Even on a clear day fine red dust floats in the air, which is why the sky looks butterscotch.') },
        { id: 'dust', icon: 'wind', name: b('Шороон шуурга', 'Dust storm'), fx: { dust: { speed: 27, n: 9000, col: '#f0b482' }, over: 0.98, overCol: '#a8623a', sun: 0.05, see: 0.011, shake: 0.5, sound: 'wind' }, rows: [[WIND, b('Цагт 97 км хүртэл', 'up to 97 km/h')], [b('Үргэлжлэх хугацаа', 'How long'), b('Хэдэн долоо хоног', 'For weeks')]],
            text: b('Ангарагийн шороон шуурга заримдаа бүтэн гаригийг хэдэн долоо хоногоор бүрхдэг. Салхи нь хурдан ч агаар нь Дэлхийнхээс 100 дахин сийрэг учраас чамайг түлхэхгүй, зөвхөн сэвшээ салхи шиг мэдрэгдэнэ.', 'A dust storm on Mars can wrap the whole planet for weeks. The wind is fast, but the air is 100 times thinner than ours, so it would not knock you over. It would feel like a light breeze.'), source: 'NASA', url: 'https://www.nasa.gov/solar-system/the-fact-and-fiction-of-martian-dust-storms/' },
        { id: 'devil', icon: 'wind', name: b('Тоосон хуй', 'Dust devil'), fx: { devils: true }, aim: { az: 30, alt: 4 }, rows: [[WIND, b('Цагт 160 км хүртэл', 'up to 160 km/h')]],
            text: b('Наранд халсан газраас дулаан агаар эргэлдэн хөөрөхдөө тоос өргөж, өндөр багана үүсгэдэг. Тоосны ширхгүүд хоорондоо үрэлцэж жижигхэн оч цацруулдаг.', 'Warm air rises from the sunlit ground, starts to spin and lifts the dust into a tall column. The grains rub together and give off tiny sparks.'), source: 'NASA/JPL', url: 'https://www.jpl.nasa.gov/news/nasa-rover-detects-electric-sparks-in-mars-dust-devils-storms/' },
        { id: 'snow', icon: 'snow', name: b('Хуурай мөсөн цас', 'Dry ice snow'), fx: { snow: { speed: 0.7, size: 0.026, n: 5200, col: '#f6f8ff', cube: true, drift: 0.4 }, over: 0.8, overCol: '#8b8f9a', sun: 0.18, see: 0.12, frost: 0.75, sound: 'wind' }, rows: [[TEMP, b('−125 °C', '−125 °C')], [b('Юунаас бүтсэн', 'Made of'), b('Хөлдсөн нүүрсхүчлийн хий', 'Frozen carbon dioxide')]],
            text: b('Энэ цас уснаас биш, хөлдсөн нүүрсхүчлийн хийнээс бүтдэг бөгөөд ширхэг бүр нь өчүүхэн шоо хэлбэртэй. Жинхэнэдээ ийм цас зөвхөн туйлд нь, шөнө ордог. Чи харах гэж энд орууллаа.', 'This snow is made of frozen carbon dioxide, not water, and every flake is a tiny cube. In reality it falls only near the poles, at night. We brought it here so that you can see it.'), source: 'NASA', url: 'https://www.jpl.nasa.gov/news/nasa-observations-point-to-dry-ice-snowfall-on-mars/' },
    ],
    jupiter: [
        { id: 'storm', icon: 'bolt', name: b('Аянгатай шуурга', 'Lightning storm'), fx: { bolt: 'near', often: 1.5, over: 0.88, overCol: '#33261f', sun: 0.2, wind: 0.15, shake: 1, sound: 'storm' }, aim: { az: 25, alt: -4 }, rows: [[WIND, b('Цагт 540 км орчим', 'about 540 km/h')]],
            text: b('Бархасбадь дээр аянга байнга цахидаг. Дэлхий дээр аянга усны үүлнээс гардаг бол энд аммиак холилдсон үүлнээс ч гардгийг Юнона хөлөг илрүүлсэн.', 'Lightning flashes all the time on Jupiter. On Earth it comes from clouds of water. The Juno spacecraft found that here it also flashes in clouds mixed with ammonia.'), source: 'NASA Juno', url: 'https://www.nasa.gov/missions/juno/shallow-lightning-and-mushballs-reveal-ammonia-to-nasas-juno-scientists/' },
        { id: 'hail', icon: 'hail', name: b('Аммиакийн мөндөр', 'Ammonia hail'), fx: { hail: true, over: 0.35, overCol: '#8d725c', sun: 0.6, wind: 0.15, shake: 0.6, sound: 'wind' }, aim: { az: 25, alt: -3 }, rows: [[b('Юунаас бүтсэн', 'Made of'), b('Ус, аммиак', 'Water and ammonia')]],
            text: b('Хүчтэй шуурга усны мөсийг маш өндөрт шиддэг. Тэнд мөс аммиактай холилдоод зутан шиг зөөлөн мөндөр болж, буцаад гүн рүү унадаг гэж Юнона хөлгийн эрдэмтэд үздэг.', 'Strong storms throw water ice very high. There it mixes with ammonia into balls of slush and falls back into the depths. That is what the scientists of the Juno mission think.'), source: 'NASA Juno', url: 'https://www.nasa.gov/missions/juno/shallow-lightning-and-mushballs-reveal-ammonia-to-nasas-juno-scientists/' },
        { id: 'fall', icon: 'fall', name: b('Үүл рүү унах', 'Fall into the clouds'), rows: [], text: b('Бархасбадьд газар байхгүй тул үүлэн дундуур доошоо унасаар байна. Унах тусам даралт, температур яаж өөрчлөгдөхийг ажиглаарай.', 'Jupiter has no ground, so you keep falling through its clouds. Watch how the pressure and the temperature change on the way down.') },
    ],
    saturn: [
        { id: 'wind', icon: 'wind', name: b('Хүчтэй салхи', 'Fierce wind'), fx: { wind: 0.5, dust: { speed: 60, n: 1500, col: '#fff3d6' }, shake: 1.3, sound: 'wind' }, aim: { az: 180, alt: 2 }, rows: [[WIND, b('Цагт 1800 км', '1,800 km/h')]],
            text: b('Санчирын экватор орчимд салхи цагт 1800 километр хүртэл хурдтай үлээдэг. Энэ нь зорчигч тээврийн онгоцноос хоёр дахин хурдан гэсэн үг.', 'Near Saturn’s equator the wind blows at up to 1,800 kilometres per hour. That is twice as fast as an airliner.'), source: 'Astronomy', url: 'https://www.astronomy.com/?p=41513' },
        { id: 'storm', icon: 'bolt', name: b('Аварга шуурга', 'Giant storm'), fx: { bolt: 'near', often: 0.9, over: 0.86, overCol: '#3b3120', sun: 0.2, wind: 0.3, shake: 1, sound: 'storm' }, aim: { az: 180, alt: -4 }, rows: [[b('Давтагдах хугацаа', 'How often'), b('30 жилд нэг удаа', 'About every 30 years')]],
            text: b('Ойролцоогоор 30 жил тутамд Санчир дээр гаригийг бүтэн тойрсон аварга шуурга босдог. 2010 онд эхэлсэн шуурганы ид үед Кассини хөлөг секунд тутамд 10 аянга бүртгэж байсан.', 'About every 30 years a storm grows on Saturn until it circles the whole planet. At the height of the one that began in 2010, the Cassini spacecraft counted 10 flashes of lightning every second.'), source: 'NASA/JPL', url: 'https://www.jpl.nasa.gov/news/cassini-sees-saturn-storms-explosive-power/' },
        { id: 'helium', icon: 'drop', name: b('Гелийн бороо', 'Helium rain'), go: { deep: 0.44 }, rows: [], text: b('Гүн рүү шумбаж гелийн бороог харна.', 'Dive down to see the helium rain.') },
        { id: 'fall', icon: 'fall', name: b('Үүл рүү унах', 'Fall into the clouds'), rows: [], text: b('Санчирт газар байхгүй тул үүлэн дундуур доошоо унасаар байна.', 'Saturn has no ground, so you keep falling through its clouds.') },
    ],
    uranus: [
        { id: 'cloud', icon: 'cloud', name: b('Метаны үүл', 'Methane clouds'), fx: { over: 0.3, overCol: '#e6f6f5', see: 0.5, snow: { speed: 0.4, size: 0.02, n: 2200, col: '#f2ffff', plain: true, drift: 2 }, wind: 0.1, sound: 'wind' }, aim: { az: 28, alt: 3 }, rows: [[TEMP, b('−197 °C', '−197 °C')], [b('Юунаас бүтсэн', 'Made of'), b('Хөлдсөн метан', 'Frozen methane')]],
            text: b('Энд Дэлхийнх шиг бороо, цас ордоггүй. Маш хүйтэн учраас метан хий өөрөө хөлдөж, өчүүхэн мөсөн ширхэгтэй цагаан үүл үүсгэдэг. Доорх үүлэнд нь өмхий өндөг шиг үнэртэй хүхэрт устөрөгч бий.', 'It never rains or snows here the way it does on Earth. It is so cold that methane gas itself freezes and forms white clouds of tiny ice grains. The clouds below hold hydrogen sulfide, which smells of rotten eggs.'), source: 'The Planetary Society', url: 'https://www.planetary.org/articles/simon-the-realm-of-the-ice-giants' },
        { id: 'wind', icon: 'wind', name: b('Хүчтэй салхи', 'Fierce wind'), fx: { wind: 0.25, dust: { speed: 45, n: 1500, col: '#eaffff' }, shake: 1, sound: 'wind' }, aim: { az: 28, alt: -4 }, rows: [[WIND, b('Цагт 900 км', '900 km/h')], [TEMP, b('Хамгийн багадаа −224 °C', 'Down to −224 °C')]],
            text: b('Тэнгэрийн ван алсаас тайван харагддаг ч салхи нь цагт 900 километр хүрдэг. Зарим газраа Далай вангаас ч хүйтэн болдог.', 'Uranus looks calm from afar, but its wind reaches 900 kilometres per hour. In places it gets even colder than Neptune.'), source: 'NASA', url: 'https://science.nasa.gov/uranus/facts/' },
        DIAMOND,
        { id: 'fall', icon: 'fall', name: b('Үүл рүү унах', 'Fall into the clouds'), rows: [], text: b('Тэнгэрийн ванд газар байхгүй тул цэнхэр манан дундуур доошоо унасаар байна.', 'Uranus has no ground, so you keep falling through blue haze.') },
    ],
    neptune: [
        { id: 'wind', icon: 'wind', name: b('Дуунаас хурдан салхи', 'Supersonic wind'), fx: { wind: 0.56, dust: { speed: 80, n: 2200, col: '#eaf2ff' }, shake: 1.6, sound: 'wind' }, aim: { az: 28, alt: -5 }, rows: [[WIND, b('Цагт 2000 км', '2,000 km/h')], [b('Дэлхий дээрх дууны хурд', 'Sound on Earth'), b('Цагт 1200 км орчим', 'about 1,200 km/h')]],
            text: b('Далай вангийн салхи нарны аймагт хамгийн хурдан нь. Дэлхий дээр дуу чимээ тархах хурднаас ч илүү хурдан үлээдэг.', 'Neptune has the fastest winds of all the planets. They blow faster than sound travels on Earth.'), source: 'NASA', url: 'https://science.nasa.gov/neptune/neptune-facts/' },
        { id: 'cloud', icon: 'cloud', name: b('Метаны үүл', 'Methane clouds'), fx: { over: 0.34, overCol: '#dbe8ff', see: 0.45, snow: { speed: 0.4, size: 0.02, n: 2400, col: '#ffffff', plain: true, drift: 3 }, wind: 0.3, shake: 0.5, sound: 'wind' }, aim: { az: 28, alt: 3 }, rows: [[TEMP, b('−201 °C', '−201 °C')], [b('Юунаас бүтсэн', 'Made of'), b('Хөлдсөн метан', 'Frozen methane')]],
            text: b('Харанхуй шуурганы дээгүүр агаар хөөрөхөд метан хий хөлдөж, тод цагаан үүл болдог. Хаббл дуран ийм үүл гарч ирээд алга болохыг олон жил ажиглаж байна.', 'When air is pushed up over a dark storm, methane freezes into bright white clouds. The Hubble telescope has watched them come and go for many years.'), source: 'NASA Hubble', url: 'https://science.nasa.gov/asset/hubble/uranus-and-neptune' },
        DIAMOND,
        { id: 'fall', icon: 'fall', name: b('Үүл рүү унах', 'Fall into the clouds'), rows: [], text: b('Далай ванд газар байхгүй тул шуурган дундуур доошоо унасаар байна.', 'Neptune has no ground, so you keep falling through the storm.') },
    ],
    titan: [
        { id: 'clear', icon: 'fog', name: b('Улбар шар манан', 'Orange haze'), fx: {}, rows: [[TEMP, b('−179 °C', '−179 °C')]], text: b('Титаны агаар Дэлхийнхээс ч өтгөн бөгөөд улбар шар манан үргэлж бүрхэж байдаг.', 'Titan’s air is even thicker than ours, and an orange haze always fills it.') },
        { id: 'rain', icon: 'rain', name: b('Метаны бороо', 'Methane rain'), fx: { rain: { speed: 1.6, size: 0.07, n: 2600, col: '#ffe2b0', slant: 0.05 }, over: 0.5, overCol: '#6e4a22', sun: 0.6, see: 0.5, sound: 'rain' }, rows: [[FALL, b('Секундэд 1.6 м', '1.6 m per second')], [b('Дуслын голч', 'Drop width'), b('1 см шахам', 'almost 1 cm')]],
            text: b('Дэлхийгээс өөр бороо нь газартаа хүрдэг ганц газар бол Титан. Энд уснаас биш, шингэн метанаас бүтсэн том дуслууд цас шиг удаан унадаг.', 'Titan is the only place besides Earth where we know rain reaches the ground. The drops are liquid methane, not water. They are large and fall as slowly as snow.'), source: 'Astronomy', url: 'https://www.astronomy.com/science/how-big-would-methane-raindrops-be-on-titan/' },
    ],
};
/** What is chosen when you arrive */
export const firstWeather = (id: string) => (id === 'venus' ? 'heat' : WEATHER[id]?.some(w => w.id === 'fall') ? 'fall' : WEATHER[id]?.some(w => w.id === 'clear') ? 'clear' : null);
