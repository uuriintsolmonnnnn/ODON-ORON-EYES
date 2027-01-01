/**
 * What happens only there: the one or two things to see and remember on each world.
 * Every claim has a source. Where scientists are not sure, the text says so.
 */
import { MOON_SITES } from './moonSites';
type Bi = { mn: string; en: string };
const b = (mn: string, en: string): Bi => ({ mn, en });

/** what the button does: turn your head, move the Sun, drop something, travel, or wait for night */
export type Act = { kind: 'look'; az: number; alt: number; fov?: number } | { kind: 'sun' } | { kind: 'drop' } | { kind: 'deep'; from: number } | { kind: 'night' } | { kind: 'day'; az: number; alt: number };
export interface Wonder { title: Bi; text: Bi; act?: Act; cta?: Bi; source: string; url: string }
const SEE = b('Харах', 'See it');

export const WONDERS: Record<string, Wonder[]> = {
    mercury: [
        { title: b('Нар зогсоод, ухарна', 'The Sun stops and goes backward'), text: b('Буд Наранд хамгийн ойртох үедээ эргэхээсээ хурдан нисдэг. Тэгэхээр тэнгэрт Нар зогсоод, хэсэг ухарч, дараа нь дахин урагшилдаг. Зарим газар нэг өглөө хоёр удаа нар мандана.', 'When Mercury is closest to the Sun it travels faster than it spins. So the Sun stops in the sky, slides back for a while and then moves on. In some places it rises twice in one morning.'), act: { kind: 'sun' }, cta: b('Нарыг хөдөлгөх', 'Move the Sun'), source: 'NASA, ESO', url: 'https://science.nasa.gov/mercury/facts' },
        { title: b('Галын дэргэдэх мөс', 'Ice next to the fire'), text: b('Туйлын гүн тогоонуудын ёроолд нарны гэрэл хэзээ ч тусдаггүй. Тэнд мөс байгааг NASA-гийн MESSENGER хөлөг илрүүлсэн.', 'Sunlight never reaches the floors of the deep craters at the poles. NASA’s MESSENGER found strong evidence of water ice there.'), source: 'NASA/JPL', url: 'https://www.jpl.nasa.gov/news/nasa-spacecraft-finds-new-mercury-water-ice-evidence/' },
    ],
    venus: [
        { title: b('Газарт хүрдэггүй хүчлийн бороо', 'Acid rain that never lands'), text: b('50 орчим километрийн өндөрт хүхрийн хүчлийн бороо ордог. Гэвч доошлох тусам халуун болж, 30 километрт дусал бүр ууршиж алга болдог.', 'About 50 kilometres up it rains sulfuric acid. But it gets hotter all the way down, and near 30 kilometres every drop has boiled away.'), act: { kind: 'look', az: 20, alt: 34 }, cta: b('Дээшээ харах', 'Look up'), source: 'BIRA-IASB', url: 'https://aeronomy.be/en/encyclopedia/acid-rain-venus-evaporates' },
        { title: b('Металл цас', 'Metal snow'), text: b('Өндөр уулсын орой радарт гялалздаг. Тэнд хар тугалга, висмутын сульфид цан шиг бууж тогтсон гэж тооцоолдог.', 'The high mountains shine on radar. Calculations suggest that lead and bismuth sulfides settle there like frost.'), source: 'Washington University', url: 'https://source.washu.edu/2004/02/heavy-metal-snow-on-venus-is-lead-sulfide/' },
    ],
    earth: [
        { title: b('Мод', 'Trees'), text: b('Мод ургадаг газар гэж бидний мэдэх ганц ертөнц бол Дэлхий. Дэлхий дээр ойролцоогоор 3 их наяд мод бий, нэг хүнд 400 гаруй. Эргэн тойрны чинь модод бол сибирь шинэс.', 'Earth is the only world we know where trees grow. It has about 3 trillion of them, more than 400 for every person. The trees around you are Siberian larches.'), act: { kind: 'day', az: 64, alt: 7 }, cta: b('Ойг харах', 'See the forest'), source: 'Yale, Nature 2015', url: 'https://environment.yale.edu/news/article/Yale-study-reveals-there-are-3-trillion-trees-on-earth' },
        { title: b('Задгай ус', 'Open water'), text: b('Гадаргуу дээрээ шингэн устай нуур, далай өөр хаана ч олдоогүй. Хөвсгөл нуур 2 сая гаруй жилийн настай, хамгийн гүн газраа 260 гаруй метр.', 'No other known world has lakes and seas of liquid water on its surface. Lake Khuvsgul is over 2 million years old and more than 260 metres deep.'), act: { kind: 'day', az: 30, alt: -3 }, cta: b('Нуурыг харах', 'See the lake'), source: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Lake_Kh%C3%B6vsg%C3%B6l' },
        { title: b('Монгол тэнгэр', 'The Mongolian sky'), text: b('Гурван марал, Долоон бурхан, Алтан гадас, Мичид. Шөнө болгоод нэр дээр нь дарж домгийг нь уншаарай.', 'The Three Deer, the Seven Gods, the Golden Stake and Michid. Turn day into night and choose a name to read its legend.'), act: { kind: 'night' }, cta: b('Шөнө болгох', 'Make it night'), source: '', url: '' },
    ],
    moon: [
        { title: b('Алх, өд хоёр зэрэг унана', 'A hammer and a feather fall together'), text: b('Агаар байхгүй тул өдийг юу ч саатуулахгүй. 1971 онд Аполло 15-ын нисгэгч Дэвид Скотт яг ингэж туршиж үзүүлсэн.', 'With no air, nothing slows the feather down. In 1971 Apollo 15 commander David Scott showed it live on television.'), act: { kind: 'drop' }, cta: b('Унагаах', 'Drop them'), source: 'NASA', url: 'https://nssdc.gsfc.nasa.gov/planetary/lunar/apollo_15_feather_drop.html' },
        { title: b('Байрнаасаа хөдөлдөггүй Дэлхий', 'An Earth that never moves'), text: b('Сар үргэлж нэг талаараа бидэн рүү хардаг. Тиймээс эндээс Дэлхий мандаж жаргадаггүй, тэнгэрийн нэг цэгт байсаар зөвхөн гэрэлтсэн хэсэг нь өөрчлөгдөнө.', 'The Moon always keeps the same face toward us. So from here Earth never rises or sets. It stays in one place in the sky and only its phase changes.'), act: { kind: 'look', az: 262, alt: 22, fov: 30 }, cta: b('Дэлхийг харах', 'See Earth'), source: 'NASA', url: 'https://spaceplace.nasa.gov/all-about-the-moon/en/' },
    ],
    mars: [
        { title: b('Оч цацруулдаг тоосон хуй', 'Dust devils that spark'), text: b('Хуйлрах тоосны ширхгүүд үрэлцэж цахилгаанждаг. Персеверанс роуверын микрофон 55 удаа ийм очны дууг бичсэн.', 'Grains of dust rub together in the whirlwind and build up charge. Perseverance’s microphone has recorded 55 of these sparks.'), act: { kind: 'day', az: 30, alt: 4 }, cta: b('Хуйг харах', 'See one'), source: 'NASA/JPL', url: 'https://www.jpl.nasa.gov/news/nasa-rover-detects-electric-sparks-in-mars-dust-devils-storms/' },
        { title: b('Цэнхэр нар жаргалт', 'A blue sunset'), text: b('Дэлхийд өдөр цэнхэр, нар жаргахад улаан. Ангарагт эсрэгээрээ. Нарийн тоос нь цэнхэр гэрлийг Нарны зүг рүү илүү нэвтрүүлдэг.', 'On Earth the day is blue and the sunset red. On Mars it is the other way round. The fine dust lets blue light through best around the Sun.'), act: { kind: 'night' }, cta: b('Нар жаргаах', 'Let the Sun set'), source: 'NASA', url: 'https://science.nasa.gov/resource/sunset-in-mars-gale-crater/' },
    ],
    jupiter: [
        { title: b('Аммиакийн мөндөр', 'Hail made of ammonia'), text: b('Аварга шуурга усны мөсийг дээш шидэхэд аммиактай холилдож, зутан шиг бөөн мөндөр болдог гэж Juno хөлгийн эрдэмтэд үздэг.', 'Giant storms throw water ice high up, where it mixes with ammonia into balls of slush. Juno scientists call them mushballs.'), act: { kind: 'look', az: 25, alt: -12 }, source: 'NASA Juno', url: 'https://www.nasa.gov/missions/juno/shallow-lightning-and-mushballs-reveal-ammonia-to-nasas-juno-scientists/' },
        { title: b('Үүлэн дундах аянга', 'Lightning in the clouds'), text: b('Дэлхийд аянга усны үүлнээс гардаг. Энд аммиак, усны уусмалтай үүлнээс ч гардаг.', 'On Earth lightning comes from water clouds. Here it also flashes in clouds of ammonia and water.'), act: { kind: 'night' }, cta: b('Шөнө харах', 'See it at night'), source: 'NASA Juno', url: 'https://www.nasa.gov/missions/juno/shallow-lightning-and-mushballs-reveal-ammonia-to-nasas-juno-scientists/' },
        { title: b('Гелийн бороо', 'Helium rain'), text: b('10 000 орчим километрийн гүнд гели дусал болж, шингэн металл устөрөгчөөр дамжин унадаг байж магадгүй.', 'About 10,000 kilometres down, helium may form drops that fall through liquid metal hydrogen.'), act: { kind: 'deep', from: 0.44 }, cta: b('Гүн рүү шумбах', 'Dive down'), source: 'UC Berkeley', url: 'https://news.berkeley.edu/2021/05/26/experiments-validate-the-possibility-of-helium-rain-in-jupiter-and-saturn' },
    ],
    saturn: [
        { title: b('Цагирагнаас орох бороо', 'Rain from the rings'), text: b('Цагиргийн мөсөн тоос Санчир руу унасаар байдаг. Хагас цаг тутамд олимпийн усан сан дүүргэх хэмжээний ус алдана. 300 сая жилийн дараа цагираг алга болж магадгүй.', 'Icy dust keeps falling from the rings onto Saturn, enough water to fill an Olympic pool every half hour. In 300 million years the rings may be gone.'), act: { kind: 'look', az: 180, alt: 26 }, cta: b('Цагиргийг харах', 'See the rings'), source: 'NASA', url: 'https://science.nasa.gov/missions/cassini/nasa-research-reveals-saturn-is-losing-its-rings-at-worst-case-scenario-rate/' },
        { title: b('Зургаан өнцөгт шуурга', 'A storm with six sides'), text: b('Хойд туйлыг нь 30 000 километр өргөн, зургаан өнцөгт салхи тойрдог. Ийм юм өөр хаана ч харагдаагүй.', 'A six-sided wind, 30,000 kilometres across, circles the north pole. Nothing like it has been seen anywhere else.'), source: 'NASA Cassini', url: 'https://www.nasa.gov/news-release/nasas-cassini-spacecraft-obtains-best-views-of-saturn-hexagon/' },
        { title: b('Гелийн бороо', 'Helium rain'), text: b('Гүнд нь гели дусал болж унадаг байж магадгүй. Лабораторид хийсэн туршилт үүнийг боломжтой гэж харуулсан.', 'Deep inside, helium may fall as drops. Laboratory experiments show that it is possible.'), act: { kind: 'deep', from: 0.44 }, cta: b('Гүн рүү шумбах', 'Dive down'), source: 'UC Berkeley', url: 'https://news.berkeley.edu/2021/05/26/experiments-validate-the-possibility-of-helium-rain-in-jupiter-and-saturn' },
    ],
    uranus: [
        { title: b('Алмаазан бороо', 'Diamond rain'), text: b('Хэдэн мянган километрийн гүнд даралт метаныг задалж, нүүрстөрөгчийг нь алмааз болгодог байж магадгүй. Алмаазууд цөм рүү бороо шиг унана. Лабораторид ийм жижиг алмааз үүсгэж чадсан.', 'Thousands of kilometres down, pressure may split methane and squeeze its carbon into diamonds that fall toward the core like rain. In the laboratory, tiny diamonds have been made this way.'), act: { kind: 'deep', from: 0.45 }, cta: b('Алмаазан бороонд орох', 'Into the diamond rain'), source: 'SLAC, Nature Astronomy', url: 'https://www6.slac.stanford.edu/news/2024-01-08-diamond-rain-icy-planets-offers-clues-magnetic-field-mysteries' },
        { title: b('21 жилийн шөнө', 'A night of 21 years'), text: b('98 градус хазайсан тул хажуугаараа хэвтэж эргэдэг. Өвөл болоход гаригийн тал нь 21 жил харанхуй байна.', 'Tilted by 98 degrees, it rolls around the Sun on its side. In winter, half of the planet is dark for 21 years.'), act: { kind: 'night' }, cta: b('Шөнө болгох', 'Make it night'), source: 'NASA', url: 'https://science.nasa.gov/uranus/facts/' },
    ],
    neptune: [
        { title: b('Алмаазан бороо', 'Diamond rain'), text: b('10 000 орчим километрийн гүнд алмааз бороо шиг ордог байж магадгүй. Эрдэмтэд тэр гүний халуун, даралтыг лазераар дуурайлгахад жижиг алмаазууд үүссэн.', 'About 10,000 kilometres down it may rain diamonds. When scientists copied the heat and pressure of that depth with lasers, tiny diamonds appeared.'), act: { kind: 'deep', from: 0.45 }, cta: b('Алмаазан бороонд орох', 'Into the diamond rain'), source: 'Nature Astronomy', url: 'https://www.nature.com/articles/s41550-017-0219-9' },
        { title: b('Дуунаас хурдан салхи', 'Wind faster than sound'), text: b('Салхи нь цагт 2000 километр хүрдэг. Дэлхий дээрх дууны хурд цагт 1200 орчим километр.', 'The wind reaches 2,000 kilometres per hour. Sound on Earth travels at about 1,200.'), act: { kind: 'look', az: 28, alt: -10 }, cta: b('Үүлсийг харах', 'Watch the clouds'), source: 'NASA', url: 'https://science.nasa.gov/neptune/neptune-facts/' },
    ],
};
/** Every landable moon has its own sight too */
Object.values(MOON_SITES).forEach(s => {
    const p = s.plume;
    WONDERS[s.id] = [{ title: s.look, text: s.fact, act: p ? { kind: 'look', az: p.az, alt: p.tall * 0.35 } : s.planet ? { kind: 'look', az: 180, alt: s.planet.el - 6 } : undefined, cta: SEE, source: 'NASA', url: 'https://science.nasa.gov/solar-system/moons/' }];
});
export const actLabel = (w: Wonder) => w.cta ?? SEE;

/** What the night looks like from there */
const N: Record<string, Bi> = {
    mercury: b('Агаар байхгүй тул од огт анивчихгүй. Хамгийн тод хоёр цэг нь Сугар, Дэлхий.', 'With no air the stars do not twinkle at all. The two brightest points are Venus and Earth.'),
    venus: b('Үүл хэзээ ч цэлмэдэггүй. Эндээс нэг ч од харагдахгүй, харин газар нь халуундаа бүдэгхэн улайрна.', 'The clouds never clear. You cannot see a single star, but the ground glows a dull red with heat.'),
    earth: b('Хөвсгөлийн шөнийн тэнгэр. Одны монгол нэр дээр дарж домгийг нь уншаарай.', 'Night over Lake Khuvsgul. Choose a Mongolian star name to read its legend.'),
    moon: b('Сарны шөнө Дэлхий тэргэл болж, газрыг цэнхэр гэрлээр гийгүүлнэ. Нэг шөнө хоёр долоо хоног үргэлжилнэ.', 'At night on the Moon, Earth is full and lights the ground blue. One night lasts two weeks.'),
    mars: b('Тэнгэр нь бидний мэдэх оддоор дүүрэн. Дэлхий нь энд зүгээр л нэг тод цэг.', 'The sky is full of the stars we know. From here Earth is just one bright point.'),
    jupiter: b('Оддын доор үүлэн дотор аянга цахилж байна. Нэг шөнө ердөө 5 цаг.', 'Under the stars, lightning flickers in the clouds. One night is only 5 hours long.'),
    saturn: b('Цагираг шөнө ч гэрэлтэж, дундуур нь Санчирын сүүдэр харлана.', 'The rings shine even at night, cut by the dark shadow of Saturn.'),
    uranus: b('Эндээс Нар ч бараг од шиг. Дэлхийг нүдээр олж харахад хэцүү.', 'From here even the Sun is almost a star. Earth is hard to find by eye.'),
    neptune: b('Нарны аймгийн захад ч одод яг л адилхан харагдана. Тэд тэгж их хол байдаг.', 'Even at the edge of the planets the stars look exactly the same. That is how far away they are.'),
    titan: b('Зузаан улбар шар манан оддыг бүрэн халхалдаг.', 'Thick orange haze hides the stars completely.'),
};
export const nightText = (id: string): Bi => N[id] ?? b('Нар жаргахад гариг нь газрыг зөөлөн гийгүүлнэ. Одод нь манай тэнгэрийнхтэй яг адил.', 'When the Sun sets, the planet lights the ground softly. The stars are exactly the ones we know.');
