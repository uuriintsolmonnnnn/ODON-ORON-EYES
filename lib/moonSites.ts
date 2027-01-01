/**
 * Standing on the moons. Real numbers: size, gravity, temperature, how wide the planet looks in the sky.
 * The ground itself is modelled in the style of what spacecraft photographed.
 * Sources: NASA Solar System Exploration, JPL Planetary Satellite Physical Parameters, Huygens (ESA/NASA) for Titan.
 */
import type { SurfaceSite, TerrainStyle } from './surface';
import { JUMP_SPEED } from './surface';
import type { Experience, Moment } from './experience';

type Bi = { mn: string; en: string };
const b = (mn: string, en: string): Bi => ({ mn, en });
const R2D = 180 / Math.PI, D2R = Math.PI / 180;

interface Row {
    parent: string; name: Bi; r: number; a: number; g: number; temp: Bi; air?: Bi; place: Bi; fact: Bi; look?: Bi; notes: [Bi, Bi];
    ground: Partial<TerrainStyle> & { colorA: string; colorB: string; rockColor: string };
    /** height of the planet above the horizon; the Sun's angle from it; season (how far the Sun stands from the equator) */
    el?: number; sun?: number; season?: number;
    plume?: SurfaceSite['plume'];
}
const PLANET: Record<string, { mn: string; en: string; r: number; au: number; el: number; sun: number; season: number }> = {
    mars: { mn: 'Ангараг', en: 'Mars', r: 3396, au: 1.524, el: 34, sun: 95, season: 15 },
    jupiter: { mn: 'Бархасбадь', en: 'Jupiter', r: 71492, au: 5.203, el: 40, sun: 72, season: 1 },
    saturn: { mn: 'Санчир', en: 'Saturn', r: 60268, au: 9.537, el: 36, sun: 84, season: 8 },
    uranus: { mn: 'Тэнгэрийн ван', en: 'Uranus', r: 25559, au: 19.19, el: 42, sun: 170, season: 72 },
    neptune: { mn: 'Далай ван', en: 'Neptune', r: 24764, au: 30.07, el: 38, sun: 105, season: 30 },
};
const ICE = { colorA: '#aeb4ba', colorB: '#dfe3e6', rockColor: '#c9ced3' };

const ROWS: Record<string, Row> = {
    phobos: {
        parent: 'mars', name: b('Фобос', 'Phobos'), r: 11.1, a: 9376, g: 0.0057, temp: b('Өдөр −4 °C, шөнө −112 °C', '−4 °C by day, −112 °C at night'),
        place: b('Ангараг руу харсан тал', 'The side that faces Mars'),
        fact: b('Японы MMX хөлөг 2026 оны 10-р сарын 20-нд хөөрсөн, одоо энд ирж явна. Эндээс хөрсний дээж аваад 2031 онд Дэлхийд авчрах төлөвлөгөөтэй.', 'Japan’s MMX spacecraft launched on 20 October 2026 and is on its way here. It is to scoop up some soil and bring it to Earth in 2031.'),
        notes: [b('Энэ сар маш жижиг тул тэнгэрийн хаяа ердөө 200 метрийн цаана байна. Газар доошоо муруйж байгааг хараарай.', 'The horizon is only about 200 metres away. See how the ground curves down.'), b('Хөрс нь нүүрс шиг хар, нунтаг тоос. Олон сая жилийн турш чулуу мөргөсөөр ийм болсон.', 'The soil is a powder as dark as coal, ground up by ages of impacts.')],
        ground: { colorA: '#4c4641', colorB: '#6e665e', rockColor: '#5d564f', craters: 1, small: 0.5, mid: 14, mountains: 0, rocks: 700, pebbles: 0.6 },
    },
    deimos: {
        parent: 'mars', name: b('Деймос', 'Deimos'), r: 6.2, a: 23463, g: 0.003, temp: b('Дунджаар −40 °C', '−40 °C on average'), place: b('Ангараг руу харсан тал', 'The side that faces Mars'),
        fact: b('50 кг хүн энд ердөө 15 грамм юм шиг хөнгөн болдог. Цагт 20 км хурдтай үсэрвэл сансар руу нисээд буцаж ирэхгүй.', 'A 50 kg person weighs as much as 15 grams here. Leap at 20 km/h and you would fly off into space and never come back.'),
        notes: [b('Тоос нь тогоонуудыг дүүргэсэн учраас газар нь Фобосынхаас толигор.', 'Dust has filled in the craters, so the ground is smoother than on Phobos.'), b('Тэнгэрийн хаяа 150 метр ч хүрэхгүй зайд байна. Чи жижигхэн ертөнц дээр зогсож байна.', 'The horizon is less than 150 metres away. You are standing on a tiny world.')],
        ground: { colorA: '#5e554c', colorB: '#81766a', rockColor: '#6e645a', craters: 0.35, small: 0.35, mid: 8, mountains: 0, rocks: 380, pebbles: 0.4 },
    },
    io: {
        parent: 'jupiter', name: b('Ио', 'Io'), r: 1821.6, a: 421800, g: 1.796, temp: b('−143 °C, лаав нь 1200 °C-аас халуун', '−143 °C, but its lava is hotter than 1,200 °C'), air: b('Бараг байхгүй, хүхрийн хий', 'Almost none, sulphur gas'), place: b('Хүхрийн цастай тал', 'A plain of sulphur frost'),
        fact: b('Бархасбадийн таталцал Иог байнга шахаж, сунгадаг тул дотор нь хайлчихсан байдаг. Энд 400 орчим идэвхтэй галт уул бий.', 'Jupiter’s pull squeezes and stretches Io all the time, which melts it inside. It has about 400 active volcanoes.'),
        look: b('Тэнгэрийн хаяанд галт уул оргилж байна', 'A volcano is erupting on the horizon'),
        notes: [b('Энэ шар, улаан өнгө бол хүхэр. Цагаан толбонууд нь хүхрийн хийн цас юм.', 'The yellow and red is sulphur. The white patches are sulphur dioxide snow.'), b('Галт уулын хий агааргүй газар шүхэр шиг дэлгэрч, хэдэн зуун километр өндөрт хүрдэг.', 'With no air to stop it, volcanic gas spreads like an umbrella hundreds of kilometres high.')],
        ground: { colorA: '#c08a2a', colorB: '#f0d468', rockColor: '#a5762c', craters: 0, small: 0.3, mid: 12, mountains: 700, mountainStart: 2200, rocks: 420, pebbles: 0.5, slabs: 0.5, lava: 1 },
        plume: { kind: 'umbrella', az: 214, wide: 26, tall: 17, color: '#cfd8ee' },
    },
    europa: {
        parent: 'jupiter', name: b('Европа', 'Europa'), r: 1560.8, a: 671100, g: 1.315, temp: b('−160 °C', '−160 °C'), air: b('Бараг байхгүй', 'Almost none'), place: b('Мөсөн тал', 'The ice plains'),
        fact: b('Европагийн мөсөн доор далай байдаг гэж эрдэмтэд үздэг. Тэнд Дэлхийн бүх далайгаас хоёр дахин их ус байж магадгүй. NASA-гийн Europa Clipper хөлөг 2030 онд энд хүрч ирнэ.', 'There is thought to be an ocean under the ice, with perhaps twice the water of all Earth’s seas. NASA’s Europa Clipper arrives in 2030.'),
        notes: [b('Чиний хөл доор олон километр зузаан мөс, түүний доор далай байгаа.', 'Beneath your boots lie many kilometres of ice, and below that an ocean.'), b('Эдгээр бор зураас бол мөс хагарч, доороос нь давстай ус гарч ирсний ул мөр.', 'The brown lines are cracks where salty water came up from below.')],
        ground: { colorA: '#a99a88', colorB: '#e4e4e2', rockColor: '#cfd3d6', craters: 0, small: 0.35, mid: 16, mountains: 130, mountainStart: 700, rocks: 420, pebbles: 0.3, slabs: 0.85 },
    },
    ganymede: {
        parent: 'jupiter', name: b('Ганимед', 'Ganymede'), r: 2631.2, a: 1070400, g: 1.428, temp: b('Дунджаар −160 °C', '−160 °C on average'), air: b('Бараг байхгүй', 'Almost none'), place: b('Ховилтой мөсөн тал', 'A plain of grooved ice'),
        fact: b('Ганимед Буд гаригаас ч том. Өөрийн соронзон оронтой цорын ганц сар тул туйлдаа туяарч байдаг.', 'Bigger than the planet Mercury, and the only moon with its own magnetic field, so it has auroras.'),
        notes: [b('Бараан газар нь эртний царцдас. Цайвар хэсэг нь дараа нь доороос гарч ирсэн шинэ мөс.', 'The dark ground is ancient crust, the bright ground is newer ice.'), b('Европын JUICE хөлөг 2034 онд энэ сарыг тойрч эхэлнэ.', 'Europe’s JUICE spacecraft will go into orbit here in 2034.')],
        ground: { colorA: '#7c756d', colorB: '#c4c0b9', rockColor: '#a9a59e', craters: 0.7, small: 0.35, mid: 16, mountains: 330, mountainStart: 1100, rocks: 700, pebbles: 0.6 },
    },
    callisto: {
        parent: 'jupiter', name: b('Каллисто', 'Callisto'), r: 2410.3, a: 1882700, g: 1.236, temp: b('Дунджаар −139 °C', '−139 °C on average'), air: b('Бараг байхгүй', 'Almost none'), place: b('Тогоотой эртний тал', 'An ancient cratered plain'),
        fact: b('Гадаргуу нь 4 тэрбум орчим жил бараг өөрчлөгдөөгүй. Цацраг багатай учраас Бархасбадийн орчимд хүн амьдрахад хамгийн тохиромжтой газар гэж үздэг.', 'Its surface has hardly changed in about 4 billion years. Radiation is low, so it is thought the best place near Jupiter for people to live.'),
        notes: [b('Цагаан оройтой толгодууд нь мөс. Бараан тоос нь хажуугаар нь доош гулссан байна.', 'The white-topped knobs are ice. Dark dust has slid down their sides.'), b('Энд галт уул, газар хөдлөлт хэзээ ч байгаагүй. Харагдаж байгаа бүх хонхор нь юм мөргөсний ул мөр.', 'There were never volcanoes here. Every hollow you see was made by an impact.')],
        ground: { colorA: '#4f4943', colorB: '#958d83', rockColor: '#b9b6b0', craters: 1, small: 0.45, mid: 14, mountains: 210, mountainStart: 900, rocks: 850, pebbles: 0.7 },
    },
    mimas: {
        parent: 'saturn', name: b('Мимас', 'Mimas'), r: 198.2, a: 185539, g: 0.064, temp: b('−209 °C', '−209 °C'), place: b('Санчир руу харсан тал', 'The side that faces Saturn'),
        fact: b('Гершель тогоо нь энэ сарны гуравны нэгтэй тэнцэх өргөн. Эндээс Санчир манай тэнгэрийн сарнаас 70 гаруй дахин өргөн харагдана.', 'Its crater Herschel is a third as wide as the moon itself. Saturn looks more than 70 times wider than our Moon does.'),
        look: b('Асар том Санчирыг хараарай', 'Look at the enormous Saturn'),
        notes: [b('Цагиргийг яг хажуугаас нь харж байгаа болохоор нарийн зураас шиг харагдаж байна.', 'You see the rings exactly from the side, so they are only a thin line.'), b('Энд мөс чулуу шиг хатуу. Хасах 209 хэмд мөс дээр халтирдаггүй.', 'Ice is as hard as rock here. At −209 °C it is not even slippery.')],
        ground: { ...ICE, craters: 1, small: 0.5, mid: 20, mountains: 260, mountainStart: 260, rocks: 700, pebbles: 0.5 },
    },
    enceladus: {
        parent: 'saturn', name: b('Энцелад', 'Enceladus'), r: 252.1, a: 238042, g: 0.113, temp: b('−198 °C', '−198 °C'), air: b('Бараг байхгүй, усны уур', 'Almost none, water vapour'), place: b('Гейзерүүдийн ойролцоо', 'Near the geysers'),
        fact: b('Энцелад бол нарны аймгийн хамгийн цагаан ертөнц. Мөсөн доор нь далай байдаг. Сансар руу оргилж байгаа уснаас нь Кассини хөлөг давс, органик бодис, фосфор олсон.', 'The whitest world in the Solar System, with an ocean below. In its spray, Cassini’s data revealed salt, organic molecules and phosphorus.'),
        look: b('Мөсөн гейзерүүдийг хараарай', 'Look at the ice geysers'),
        notes: [b('Тэнгэрийн хаяанд ус сансар руу оргилж байна. Санчирын E цагираг энэ мөсөөс бүтдэг.', 'On the horizon water shoots into space. Saturn’s E ring is made of this ice.'), b('Хөл доорх цас бол гейзерээс буцаж унасан нарийн мөс. Зарим газарт 100 метр зузаан байдаг.', 'The snow underfoot is fine ice that fell back from the geysers. In places it is 100 metres deep.')],
        ground: { colorA: '#c3cbd3', colorB: '#f3f6f8', rockColor: '#dfe6ec', craters: 0.12, small: 0.3, mid: 18, mountains: 160, mountainStart: 420, rocks: 420, pebbles: 0.15 },
        plume: { kind: 'jets', az: 150, wide: 62, tall: 30, color: '#dfeaff' },
    },
    tethys: {
        parent: 'saturn', name: b('Тетис', 'Tethys'), r: 531.1, a: 294672, g: 0.146, temp: b('−187 °C', '−187 °C'), place: b('Итака хавцлын ойролцоо', 'Near Ithaca Chasma'),
        fact: b('Тетис бараг дан мөсөөс бүтсэн. Итака хавцал нь 2000 орчим км урт, 100 км өргөн бөгөөд энэ сарыг бараг бүтэн тойрдог.', 'It is almost pure ice. The Ithaca Chasma canyon is about 2,000 km long and 100 km wide, reaching most of the way around it.'),
        notes: [b('Энэ сарны нягт нь уснаас ч бага. Асар том устай саванд хийж чадвал хөвөх байсан.', 'It is less dense than water. In a big enough bath, it would float.'), b('Эргэн тойрны бүх чулуу шиг юм бол мөс.', 'Everything around you that looks like rock is ice.')],
        ground: { ...ICE, craters: 0.9, small: 0.4, mid: 18, mountains: 380, mountainStart: 520, rocks: 700, pebbles: 0.45 },
    },
    dione: {
        parent: 'saturn', name: b('Диона', 'Dione'), r: 561.4, a: 377415, g: 0.233, temp: b('−186 °C', '−186 °C'), air: b('Бараг байхгүй', 'Almost none'), place: b('Мөсөн хаднууд', 'The ice cliffs'),
        fact: b('Холоос харахад цагаан утас шиг судлууд үнэндээ хэдэн зуун метр өндөр, гялалзсан мөсөн хаднууд юм.', 'From far away it shows wispy white threads. They are really shining cliffs of ice, hundreds of metres high.'),
        notes: [b('Алсад харагдаж байгаа хаднууд бол газар хагарахад ил гарсан цэвэр мөс.', 'The far cliffs are clean ice, laid bare where the ground broke.'), b('Санчир эндээс тэнгэрийн нэг газарт хөдлөлгүй харагддаг. Энэ сар үргэлж нэг талаараа түүн рүү харж тойрдог учраас тэр.', 'Saturn never moves in this sky. The moon always keeps the same face toward it.')],
        ground: { colorA: '#9da1a4', colorB: '#dcdfe1', rockColor: '#c5c9cc', craters: 0.7, small: 0.4, mid: 16, mountains: 480, mountainStart: 620, terrace: 90, rocks: 620, pebbles: 0.45 },
    },
    rhea: {
        parent: 'saturn', name: b('Рея', 'Rhea'), r: 763.8, a: 527068, g: 0.264, temp: b('−174 °C-аас −220 °C', '−174 °C to −220 °C'), air: b('Бараг байхгүй', 'Almost none'), place: b('Тогоотой мөсөн тал', 'A cratered plain of ice'),
        fact: b('Рея бол Санчирын хоёр дахь том сар. Дөрөвний гурав нь мөс, үлдсэн нь чулуу.', 'Saturn’s second largest moon: about three quarters ice and one quarter rock.'),
        notes: [b('Эдгээр тогоо хэдэн тэрбум жилийн настай. Энд тэднийг арилгах салхи, бороо хэзээ ч байгаагүй.', 'These craters are billions of years old. There was never wind or rain to wear them away.'), b('Эндээс нар Дэлхийгээс харагддагаас 10 орчим дахин жижиг харагдана.', 'The Sun looks about 10 times narrower than it does from Earth.')],
        ground: { colorA: '#96938d', colorB: '#d2d0ca', rockColor: '#bdbbb5', craters: 1, small: 0.45, mid: 18, mountains: 340, mountainStart: 800, rocks: 760, pebbles: 0.5 },
    },
    titan: {
        parent: 'saturn', name: b('Титан', 'Titan'), r: 2574.7, a: 1221870, g: 1.352, temp: b('−179 °C', '−179 °C'), air: b('Зузаан азот, Дэлхийнхээс 1.5 дахин их даралттай', 'Thick nitrogen, 1.5 times Earth’s pressure'), place: b('Гюйгенс буусан газар', 'Huygens landing site'),
        fact: b('2005 онд Гюйгенс аппарат энд буусан. Хүний хийсэн зүйл үүнээс хол газарт хэзээ ч бууж үзээгүй. NASA-гийн Dragonfly нэртэй нисдэг робот 2034 онд энд ирнэ.', 'The Huygens probe came down here in 2005, still the most distant landing ever made. NASA’s flying robot Dragonfly is due in 2034.'),
        look: b('Гол усны мөлийлгөсөн мөсөн хайрга', 'Pebbles of ice rounded by a river'),
        notes: [b('Эдгээр нь чулуу биш, мөс. Шингэн метан урсдаг гол тэднийг ингэж мөлийлгөсөн.', 'What look like stones are ice, rounded by rivers of liquid methane.'), b('Агаар нь зузаан, таталцал нь сул учраас гартаа далавч зүүвэл чи энд өөрөө нисэж чадна.', 'The air is thick and gravity is weak. With wings on your arms you could fly.')],
        ground: { colorA: '#66574a', colorB: '#8f7d68', rockColor: '#94887a', craters: 0, small: 0.16, mid: 7, mountains: 150, mountainStart: 900, rocks: 1300, rockFlat: 0.72, pebbles: 1 },
    },
    iapetus: {
        parent: 'saturn', name: b('Япет', 'Iapetus'), r: 734.5, a: 3560854, g: 0.223, temp: b('Бараан тал −143 °C, цагаан тал −160 °C', 'Dark side −143 °C, bright side −160 °C'), place: b('Хар, цагаан хоёрын зааг', 'Where the dark meets the bright'),
        fact: b('Япетийн дундуур 20 км хүртэл өндөр уулархаг нуруу тойрсон байдаг тул самар шиг харагддаг. Яаж үүссэнийг нь хэн ч баттай мэдэхгүй.', 'A ridge up to 20 km high runs along its equator, so it looks like a walnut. Nobody knows for sure how it formed.'),
        look: b('Эндээс Санчирын цагираг сайхан харагдана', 'The one large moon with a good view of the rings'),
        notes: [b('Бусад том сарнаас цагираг нь зүгээр л зураас шиг харагддаг. Япетийн тойрог зам хазгай учраас эндээс л дэлгээстэй харагддаг.', 'From the other large moons the rings are just a line. This orbit is tilted, so from here you see them open.'), b('Энэ хар тоос өөр сарнаас ирсэн. Бараан газар нарны дулааныг илүү шингээдэг тул мөс нь ууршиж, улам харласан.', 'The dark dust came from another moon. Warmed by the Sun, the ice beneath it vanished and left it darker still.')],
        ground: { colorA: '#3b332b', colorB: '#c9c3b8', rockColor: '#8d867b', craters: 0.9, small: 0.45, mid: 18, mountains: 620, mountainStart: 900, rocks: 700, pebbles: 0.5 },
    },
    miranda: {
        parent: 'uranus', name: b('Миранда', 'Miranda'), r: 235.8, a: 129390, g: 0.077, temp: b('−213 °C', '−213 °C'), place: b('Верона хад 20 км орчим өндөр байж магадгүй. Энэ бол нарны аймагт мэдэгдэж байгаа хамгийн өндөр хаднуудын нэг бөгөөд тэндээс унавал газарт хүртлээ 12 минут орчим унана.', 'Near Verona Rupes'),
        fact: b('Верона хад 20 км орчим өндөр байж магадгүй. Энэ бол нарны аймагт мэдэгдэж байгаа хамгийн өндөр хаднуудын нэг бөгөөд тэндээс унавал газарт хүртлээ 12 минут орчим унана.', 'The cliff Verona Rupes may be about 20 km high, among the tallest known. A fall from the top would take about 12 minutes.'),
        notes: [b('Газар нь олон хэсгийг эвлүүлж наасан юм шиг харагддаг. Яаж ийм болсныг эрдэмтэд одоо хүртэл маргадаг.', 'The ground looks patched together from pieces. Why is still debated.'), b('Энэ сарыг ойроос харсан цорын ганц хөлөг бол Вояжер 2. Энэ нь 1986 онд болсон.', 'Only Voyager 2 has seen this moon up close, in 1986.')],
        ground: { colorA: '#84878a', colorB: '#bfc2c5', rockColor: '#a5a8ab', craters: 0.5, small: 0.5, mid: 24, mountains: 1500, mountainStart: 420, terrace: 160, strata: 0.4, rocks: 700, pebbles: 0.45 },
    },
    ariel: {
        parent: 'uranus', name: b('Ариэль', 'Ariel'), r: 578.9, a: 191020, g: 0.25, temp: b('−213 °C', '−213 °C'), place: b('Хавцлын ёроол', 'A canyon floor'),
        fact: b('Ариэль бол Тэнгэрийн вангийн хамгийн гэгээтэй сар. Урт хавцлуудынх нь ёроолыг мөсөн лаав дүүргэсэн байж магадгүй.', 'The brightest moon of Uranus. The floors of its long canyons may have been filled by icy lava.'),
        notes: [b('Эндээс нар Дэлхийгээс харагддагаас 19 дахин жижиг харагддаг. Гэхдээ тэргэл сарнаас мянга гаруй дахин тод хэвээрээ.', 'The Sun is 19 times narrower than from Earth, yet over a thousand times brighter than a full Moon.'), b('Тэнгэрийн вангийн сарнууд Шекспир, Александр Поупын баатруудын нэртэй.', 'The moons of Uranus are named after characters of Shakespeare and Alexander Pope.')],
        ground: { colorA: '#909498', colorB: '#cdd1d4', rockColor: '#b4b8bb', craters: 0.5, small: 0.35, mid: 14, mountains: 620, mountainStart: 520, terrace: 120, rocks: 620, pebbles: 0.45 },
    },
    umbriel: {
        parent: 'uranus', name: b('Умбриэль', 'Umbriel'), r: 584.7, a: 266300, g: 0.25, temp: b('−198 °C', '−198 °C'), place: b('Бараан тал', 'The dark plains'),
        fact: b('Умбриэль бол таван том сарны хамгийн бараан нь. Нэг тогооных нь ёроолд цагаан цагираг байдаг бөгөөд юу болохыг нь хэн ч мэдэхгүй.', 'The darkest of the five large moons. One crater holds a bright ring that nobody has explained.'),
        notes: [b('Энэ бараан өнгө зөвхөн дээд талын сийрэг давхарга байж магадгүй. Доор нь мөс байгаа.', 'The dark coat may be sooty material, with ice below it.'), b('Энэ сарны талаас илүү хэсгийг хэн ч зурагласангүй.', 'More than half of this moon has never been photographed.')],
        ground: { colorA: '#4a4c4f', colorB: '#717478', rockColor: '#64676a', craters: 1, small: 0.45, mid: 16, mountains: 330, mountainStart: 700, rocks: 720, pebbles: 0.55 },
    },
    titania: {
        parent: 'uranus', name: b('Титания', 'Titania'), r: 788.9, a: 435910, g: 0.37, temp: b('−203 °C', '−203 °C'), place: b('Мессина хавцлын ойролцоо', 'Near Messina Chasmata'),
        fact: b('Титания бол Тэнгэрийн вангийн хамгийн том сар. Мессина хавцал нь 1500 орчим км урт.', 'The largest moon of Uranus. Its Messina canyon runs for about 1,500 km.'),
        notes: [b('Доторх ус нь хөлдөхдөө тэлж, газрыг ингэж хагалсан байж магадгүй.', 'The canyons may have split open when water inside froze and swelled.'), b('Нарны гэрэл энд хүрэхийн тулд 2 цаг 40 минут явдаг.', 'Sunlight takes 2 hours 40 minutes to get here.')],
        ground: { colorA: '#77736f', colorB: '#b3afaa', rockColor: '#9b9793', craters: 0.7, small: 0.4, mid: 16, mountains: 560, mountainStart: 700, terrace: 110, rocks: 680, pebbles: 0.5 },
    },
    oberon: {
        parent: 'uranus', name: b('Оберон', 'Oberon'), r: 761.4, a: 583520, g: 0.35, temp: b('−198 °C', '−198 °C'), place: b('Уулын ойролцоо', 'Near the great mountain'),
        fact: b('Вояжер 2 хөлөг энд 11 км орчим өндөр уул харсан. Энэ нь Эверестээс ч өндөр.', 'Voyager 2 spotted a mountain here about 11 km high, taller than Everest.'),
        notes: [b('Гадаргуу нь улаавтар саарал өнгөтэй, маш эртний.', 'The surface is a reddish grey and very old.'), b('Энд өвөл, зун тус бүр 21 жил үргэлжилдэг. Одоо нар жаргадаггүй улирал нь болж байна.', 'Summer and winter last 21 years each. Right now, on one half, the Sun never sets.')],
        ground: { colorA: '#655e59', colorB: '#a19891', rockColor: '#8a827b', craters: 1, small: 0.45, mid: 18, mountains: 1100, mountainStart: 1500, rocks: 720, pebbles: 0.5 },
    },
    triton: {
        parent: 'neptune', name: b('Тритон', 'Triton'), r: 1353.4, a: 354759, g: 0.779, temp: b('−235 °C', '−235 °C'), air: b('Маш сийрэг азот', 'Very thin nitrogen'), place: b('Азотын мөстэй өмнөд туйл', 'The nitrogen ice of the south'),
        fact: b('Тритон бол нарны аймгийн хамгийн хүйтэн газруудын нэг. Вояжер 2 хөлөг 1989 онд энд 8 км өндөрт оргилж байгаа бараан гейзер харсан.', 'One of the coldest places in the Solar System. In 1989 Voyager 2 saw dark geysers here rising 8 km high.'),
        look: b('Бараан гейзерийг хараарай', 'Look at the dark geyser'),
        notes: [b('Ягаавтар мөс нь хөлдсөн азот, метан. Өөрөөр хэлбэл чи хөлдсөн агаар дээр зогсож байна.', 'The pinkish ice is frozen nitrogen and methane. You are standing on frozen air.'), b('Гейзерийн утаа дээш хөөрөөд, сийрэг салхинд хажуу тийшээ сунаж байна.', 'The geyser rises, then a thin wind draws its smoke out sideways.')],
        ground: { colorA: '#a3917f', colorB: '#dcd2c8', rockColor: '#bfb3a8', craters: 0.12, small: 0.5, mid: 14, mountains: 150, mountainStart: 700, rocks: 520, pebbles: 0.4, slabs: 0.35 },
        plume: { kind: 'dark', az: 226, wide: 40, tall: 26, color: '#4a4038' },
    },
};

/** Where the planet and the Sun stand for someone on the meridian that faces the planet */
function heavens(el: number, theta: number, season: number) {
    const e = el * D2R, t = theta * D2R, d = season * D2R;
    const p = [0, Math.sin(e), Math.cos(e)], axis = [0, Math.cos(e), -Math.sin(e)];          // +X east, +Y up, −Z north
    const s = p.map((v, i) => Math.cos(d) * (Math.cos(t) * v + Math.sin(t) * (i ? 0 : 1)) + Math.sin(d) * axis[i]);
    return { az: Math.atan2(s[0], -s[2]) * R2D, el: Math.asin(s[1]) * R2D, axis: axis as [number, number, number] };
}
/** How wide the planet looks, in degrees */
const width = (r: Row) => 2 * Math.asin(PLANET[r.parent].r / (r.a - r.r)) * R2D;

const site = (id: string, r: Row): SurfaceSite => {
    const P = PLANET[r.parent], titan = id === 'titan', el = r.el ?? P.el, h = heavens(el, r.sun ?? P.sun, r.season ?? P.season), au = P.au;
    return {
        id, kind: 'rock', gravity: r.g, au, radiusKm: r.r, place: r.place, temp: r.temp, air: r.air ?? b('Байхгүй', 'None'), fact: r.fact, look: r.look ?? b(`Тэнгэрт ${P.mn} харагдана`, `${P.en} is up in the sky`),
        sun: titan ? { az: h.az, el: 30, intensity: 0.7, color: '#ffd39a', visible: false, glow: '#ffcf8a', glowPower: 0.2 } : { az: h.az, el: h.el, intensity: au < 2 ? 3.8 : ['enceladus', 'mimas', 'tethys', 'dione', 'europa'].includes(id) ? 6 : au < 10 ? 4.6 : 3.8, color: '#fffaf0', visible: true, glow: '#ffffff', glowPower: 0.4 },
        view: titan ? { az: 170, pitch: -5 } : { az: r.plume ? (180 + r.plume.az) / 2 : 172, pitch: Math.min(20, el - 21) },
        sky: titan ? { zenith: '#8a5a26', horizon: '#c29a5e' } : { zenith: '#000000', horizon: '#000000' }, fill: titan ? 1.7 : 0.2, fogKm: titan ? 3.2 : 0,
        terrain: { seed: 100 + Object.keys(ROWS).indexOf(id) * 13, small: 0.4, mid: 14, mountains: 300, mountainStart: 1200, craters: 0.5, rocks: 600, rockFlat: 0.75, pebbles: 0.5, prints: titan ? 0.5 : 0.85, ...r.ground },
        planet: titan ? undefined : { id: r.parent, deg: width(r), el, axis: h.axis, tilt: id === 'iapetus' ? 14 : id === 'triton' ? 23 : 0.3 },
        plume: r.plume,
    };
};

export const MOON_SITES: Record<string, SurfaceSite> = Object.fromEntries(Object.entries(ROWS).map(([id, r]) => [id, site(id, r)]));
export const MOON_NAMES: Record<string, Bi> = Object.fromEntries(Object.entries(ROWS).map(([id, r]) => [id, r.name]));
/** Which planet page a moon belongs to */
export const moonParent = (id: string | null | undefined) => (id && ROWS[id]?.parent) || null;

/* ---- What you notice there ---- */
/** Height (m) of a normal jump: gravity weakens as you rise, which matters on the tiniest moons. And its length in seconds. */
export function jumpOf(s: SurfaceSite) {
    const v2 = JUMP_SPEED ** 2, R = (s.radiusKm ?? 6371) * 1000, h = v2 * R / (2 * s.gravity * R - v2);
    return { h, sec: 2 * JUMP_SPEED / s.gravity };
}
export const spell = (sec: number): Bi => sec < 90 ? b(`${Math.round(sec)} секунд`, `${Math.round(sec)} seconds`) : b(`${Math.round(sec / 60)} минут`, `${Math.round(sec / 60)} minutes`);
const m = (t: number, x: Bi): Moment => ({ t, text: x });

const RESCUE = b('Хэрэв 90 секунд орчмын дотор даралттай өрөөнд оруулж чадвал хүнийг аварч болно. Тиймээс сансрын хувцас гэдэг бол өмсдөг жижигхэн сансрын хөлөг юм.', 'Rescue is possible if you are back under pressure within about 90 seconds. That is why a spacesuit is really a tiny spacecraft.');
const experience = (id: string, r: Row): Experience => {
    const P = PLANET[r.parent], titan = id === 'titan', s = MOON_SITES[id], j = jumpOf(s), times = Math.round(width(r) / 0.52), high = j.h < 10 ? j.h.toFixed(1) : String(Math.round(j.h));
    return {
        suit: [
            m(1, titan ? b('Салхи сонсогдож байна. Энд агаар Дэлхийнхээс зузаан тул дуу чимээ сайн дамждаг.', 'You can hear the wind. The air is thicker than ours and carries sound well.') : b('Энд чив чимээгүй байна. Агаар байхгүй учраас чи зөвхөн өөрийнхөө амьсгалыг л сонсоно.', 'Total silence. With no air, you hear only your own breath.')),
            m(9, titan ? b('Улбар шар манангийн цаана Санчир байгаа ч эндээс харагдахгүй.', 'Saturn is up there beyond the orange haze, but you cannot see it from here.') : b(`${P.mn} эндээс манай тэнгэрийн сарнаас ${times} дахин өргөн харагдаж байна.`, `${P.en} looks ${times} times wider here than the Moon does from Earth.`)),
            m(19, r.notes[0]), m(30, r.notes[1]),
            m(41, b(`Үсрээд үзээрэй. Чи ${high} метр өндөрт хүрээд, ${spell(j.sec).mn}ын дараа бууна.`, `Try a jump. You rise ${high} metres and land ${spell(j.sec).en} later.`)),
        ],
        bare: titan ? {
            effect: 'noair', out: 13, title: b('13 секундэд ухаан алдлаа', 'You passed out after 13 seconds'), end: b('Титан дээр даралтын хувцас хэрэггүй. Хүчилтөрөгчийн баг, маш дулаан хувцас хоёр л хангалттай. Дэлхийгээс өөр ийм газар бараг байхгүй.', 'On Titan you need no pressure suit, only an oxygen mask and very warm clothes. Hardly anywhere else beyond Earth is like that.'),
            moments: [m(0, b('Даралт нь зүгээр байна. Гэхдээ агаарт нь хүчилтөрөгч байхгүй.', 'The pressure feels fine! But there is no oxygen in the air.')), m(5, b('Энд хасах 179 хэм хүйтэн. Арьс чинь хэдхэн секундийн дотор хөлдөж байна.', '−179 °C. Your skin freezes within seconds.')), m(9, b('Нүд чинь бүрэлзэж байна.', 'Your vision is closing in...'))],
        } : {
            effect: 'vacuum', out: 14, title: b('14 секундэд ухаан алдлаа', 'You passed out after 14 seconds'), end: RESCUE,
            moments: [m(0, b('Уушгины чинь агаар шууд гараад явчихлаа. Орилсон ч хэн ч сонсохгүй.', 'The air rushes out of your lungs. Even if you shout, nobody can hear.')), m(5, b('Ийм хүйтэнд ч чи шууд хөлдчихгүй. Агааргүй орон халуун савны хана шиг дулааныг удаан алдуулдаг.', 'Even in this cold you do not freeze at once. A vacuum holds heat in, like a thermos.')), m(10, b('Хүчилтөрөгчгүй цус тархинд чинь хүрлээ. Нүд чинь бүрэлзэж эхэллээ.', 'Blood without oxygen reaches your brain. Your vision is closing in...'))],
        },
        sound: titan ? { wind: 0.22, tone: 170, muffled: 0.95 } : { wind: 0, tone: 200, muffled: 0 },
    };
};
export const MOON_EXPERIENCE: Record<string, Experience> = Object.fromEntries(Object.entries(ROWS).map(([id, r]) => [id, experience(id, r)]));
