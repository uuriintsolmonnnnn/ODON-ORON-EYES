import type { Lang } from './store';

type Bi = Record<Lang, string>;
const b = (mn: string, en: string): Bi => ({ mn, en });

export interface SkyStar {
    ra: number; dec: number;
    /** what the legend calls it; drawn next to the star */
    label?: Bi;
    /** scientific name and distance, for the table */
    name: string; ly?: number; about?: boolean;
}
export interface Figure {
    id: string;
    name: Bi; western: Bi;
    /** where the camera looks, and how wide */
    fov: number;
    stars: SkyStar[];
    /** pairs of star indexes joined by a line; the last flag marks a dotted (storytelling) line */
    lines: [number, number, boolean?][];
    /** centre the view on these stars only (default: all) */
    centre?: number[];
    legend: Bi; science: Bi;
    source: { title: string; url: string }[];
}

const S = {
    tserensodnom: { title: 'Ли Хёнбук, Г. Нандинбилиг. Studia Folclorica XLVI, 2025 (Д. Цэрэнсодном 1989, Х. Сампилдэндэв 1999)', url: 'https://www.mongoliajol.info/index.php/SF/article/download/5171/4604' },
    starsOfAsia: { title: 'Stars of Asia, Mongolia (Altantsetseg Chimedtseren)', url: 'https://fumiyoshidaermei.wixsite.com/starsofasia/projects-3' },
    toli: { title: 'Монгол хэлний их тайлбар толь: Алтан гадас', url: 'https://mongoltoli.mn/dictionary/detail/4005' },
    nasaOrion: { title: 'NASA: Discovering the Universe Through the Constellation Orion', url: 'https://science.nasa.gov/universe/stories/quick-reads/discovering-the-universe-through-the-constellation-orion/' },
    pleiades: { title: 'Мичид, Википедиа', url: 'https://mn.wikipedia.org/wiki/%D0%9C%D0%B8%D1%87%D0%B8%D0%B4' },
    dipper: { title: 'go-astronomy: Constellation distances', url: 'https://go-astronomy.com/articles/constellation-distances.htm' },
    dulam: { title: 'Мичид од, түүнтэй холбогдох домгийн задлан шинжлэл (С. Дулам, Г. Н. Потанин)', url: 'https://bodonguudbatchuka.blogspot.com/2011/12/blog-post_638.html' },
};

export const FIGURES: Figure[] = [
    {
        id: 'maral', name: b('Гурван марал', 'The Three Deer'), western: b('Орионы бүс ба Сириус', 'Orion’s Belt and Sirius'), fov: 44,
        stars: [
            { ra: 85.1897, dec: -1.9426, name: 'Alnitak', ly: 800, about: true },
            { ra: 84.0534, dec: -1.2019, name: 'Alnilam', ly: 1300, about: true },
            { ra: 83.0017, dec: -0.2991, name: 'Mintaka', ly: 900, about: true, label: b('Гурван марал', 'The three deer') },
            { ra: 83.8466, dec: -4.8385, name: '42 Orionis' },
            { ra: 83.8186, dec: -5.3897, name: 'Theta Orionis' },
            { ra: 83.8583, dec: -5.9099, name: 'Hatysa', label: b('Янзаганууд', 'Fawns') },
            { ra: 88.7929, dec: 7.4071, name: 'Betelgeuse', ly: 550, about: true, label: b('Цустай сум', 'The bloody arrow') },
            { ra: 101.2872, dec: -16.7161, name: 'Sirius', ly: 8.6, label: b('Хөхдэй мэргэн', 'Khukhdei the hunter') },
        ],
        lines: [[0, 1], [1, 2], [3, 4], [4, 5], [7, 1, true], [1, 6, true]],
        legend: b(
            'Хөхдэй мэргэн гэдэг гарамгай харваач янзагаа дагуулсан гурван согоо маралтай тааралджээ. Нэгийг нь сумаар онох боловч марлууд тэнгэр өөд давхиж, од болон хувирав. Мэргэн цагаан мориороо одоо ч тэднийг нэхсээр яваа. Биеийг нь нэвт гарсан сум цусанд будагдсан болохоор тэр од улаан харагддаг гэдэг.',
            'Khukhdei, a master archer, came upon three does running with their fawns. His arrow struck one, but the herd galloped up into the sky and turned into stars. The hunter still chases them on his white horse. The arrow went right through the deer, people say, and that is why its star shines red.'),
        science: b(
            'Гурван марал бол нарнаас хэдэн арван мянга дахин гэрэлтэй хөх аварга одод. Зэрэгцэж харагдавч өөр өөр зайд бий. Сум болсон Бетельгейзе үнэхээр улаан. Энэ хөгшин улаан хэт аварга од хэзээ нэгэн цагт дэлбэрнэ. Янзаганы дундах бүдэг толбо нь Орионы мананцар, шинэ одод төрдөг газар. Хөхдэй мэргэн буюу Сириус шөнийн тэнгэрийн хамгийн тод од.',
            'The three deer are blue giants, tens of thousands of times brighter than the Sun. They look like neighbours but lie at different distances. Betelgeuse, the arrow, really is red: an old red supergiant that will one day explode. The misty spot among the fawns is the Orion Nebula, where new stars are being born. Sirius, the hunter, is the brightest star of the night.'),
        source: [S.starsOfAsia, S.nasaOrion],
    },
    {
        id: 'burkhan', name: b('Долоон бурхан', 'The Seven Gods'), western: b('Их Баавгайн долоон од', 'The Big Dipper'), fov: 48,
        stars: [
            { ra: 165.932, dec: 61.751, name: 'Dubhe', ly: 123 },
            { ra: 165.4603, dec: 56.3824, name: 'Merak', ly: 80 },
            { ra: 178.4577, dec: 53.6948, name: 'Phecda', ly: 83 },
            { ra: 183.8565, dec: 57.0326, name: 'Megrez', ly: 81 },
            { ra: 193.5073, dec: 55.9598, name: 'Alioth', ly: 83 },
            { ra: 200.9814, dec: 54.9254, name: 'Mizar', ly: 83 },
            { ra: 206.8852, dec: 49.3133, name: 'Alkaid', ly: 104 },
            { ra: 37.9545, dec: 89.2641, name: 'Polaris', label: b('Отгон дүү', 'The youngest brother') },
        ],
        lines: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6], [0, 7, true]],
        centre: [0, 1, 2, 3, 4, 5, 6, 7],
        legend: b(
            'Хангарди шувуу хааны гүнжийг шүүрэн одоход найман ах дүү эрдмээ нийлүүлэн аварчээ. Шагналын алтан сумыг хуваах аргагүй тул хаан тэнгэр өөд харваж, түрүүлж барьсанд нь өгөхөөр болов. Отгон нь барьж аваад Алтан гадас, долоон ах нь Долоон бурхан болсон гэдэг. Ах нар нь дүүгээ шөнөжин тойрон манана.',
            'When the giant bird Khangardi carried off a king’s daughter, eight brothers joined their gifts and saved her. The reward was one golden arrow, so the king shot it into the sky for whoever caught it first. The youngest did, and became the Pole Star. His seven brothers became the Seven Gods, who circle him all night, keeping watch.'),
        science: b(
            'Ах нар шөнөжин тойрдог нь үнэн. Дэлхий эргэдэг учраас тэд 24 цагт нэг тойрог хийнэ, тиймээс малчид цаг барьдаг байв. Дундах тав нь үнэхээр ах дүүс. Нэг дор төрсөн, 80 орчим гэрлийн жилийн зайд хамт нисдэг. Захын хоёр нь санамсаргүй энэ чиглэлд таарсан. Мерак, Дубхе хоёрыг холбоод тав дахин сунгавал Алтан гадасыг олно.',
            'The brothers really do circle all night. Earth’s turning carries them around once in 24 hours, which let herders tell the time. The middle five are true siblings: born together, they travel together about 80 light-years away. The two at the ends only happen to lie in the same direction. Follow the line from Merak through Dubhe five times over and you reach the Pole Star.'),
        source: [S.tserensodnom, S.starsOfAsia, S.dipper],
    },
    {
        id: 'gadas', name: b('Алтан гадас', 'The Golden Stake'), western: b('Туйлын од, Поларис', 'The Pole Star, Polaris'), fov: 55,
        stars: [{ ra: 37.9545, dec: 89.2641, name: 'Polaris', ly: 430, about: true, label: b('Алтан гадас', 'The Golden Stake') }],
        lines: [],
        legend: b(
            'Тэнгэрт шаасан алтан гадас. Хөхдэй мэргэн хоёр шарга морио үүнээс аргамждаг. Морьд нь гадсаа тойрон идээшилж, харин гадас өөрөө хэзээ ч хөдөлдөггүй. Нэг домогт долоон өвгөн тэр морьдыг шөнөжин манадаг гэжээ. Тэд бол Долоон бурхан.',
            'A golden stake driven into the sky. Khukhdei the archer tethers his two pale horses to it. The horses graze in circles around it, but the stake never moves. In one telling seven old men guard those horses through the night. They are the Seven Gods.'),
        science: b(
            'Дэлхийн тэнхлэг бараг яг энэ од руу чиглэдэг тул тэнгэр бүхэлдээ түүнийг тойрон эргэж байгаа мэт харагдана. Тэнгэрийн хаяанаас дээш өндөр нь чиний өргөрөгтэй тэнцүү. Улаанбаатараас 48 хэм орчим. Тиймээс энэ нэг од хойд зүг, өргөрөг хоёрыг зэрэг хэлж өгнө. Доорх цагийн гулсуурыг хөдөлгөөд бусад од нь тойрохыг хараарай.',
            'Earth’s axis points almost exactly at this star, so the whole sky seems to turn around it. Its height above the horizon equals your latitude: about 48 degrees from Ulaanbaatar. One star gives you both north and how far north you are. Move the time slider below and watch the other stars circle it.'),
        source: [S.toli, S.tserensodnom],
    },
    {
        id: 'michid', name: b('Мичид', 'Michid'), western: b('Плеяд, M45', 'The Pleiades, M45'), fov: 9,
        stars: [
            { ra: 56.8712, dec: 24.1051, name: 'Alcyone' }, { ra: 57.2906, dec: 24.0534, name: 'Atlas' }, { ra: 56.2189, dec: 24.1133, name: 'Electra' },
            { ra: 56.4567, dec: 24.3677, name: 'Maia' }, { ra: 56.5816, dec: 23.9484, name: 'Merope' }, { ra: 56.3021, dec: 24.4673, name: 'Taygeta' },
        ],
        lines: [[1, 0], [0, 4], [4, 2], [2, 5], [5, 3], [3, 0]],
        legend: b(
            'Зургаан ах дүү эрдэмд суралцаад хүчээ нийлүүлэн отгоноо, бас түүний хайртай гүнжийг авчирчээ. Гэвч гүнж хэнийх болох дээр маргалдав. Тэгэхэд гүнж бүгдээрээ од болъё гэсэн юм. Ах дүүс Мичид, гүнж Үүрийн цолмон болсон бөгөөд тэд хааяа л уулздаг. Өөр нэг домогт Мичид эртээд долоон од байсан гэдэг.',
            'Six brothers learned six powers and used them to bring home the youngest and the princess he loved. Then they quarrelled over who should marry her. Let us all become stars, she said. The brothers became Michid and she became the Morning Star, and they meet only now and then. Another legend says Michid once had seven stars.'),
        science: b(
            'Домгийнх шиг тэд үнэхээр ах дүүс. Мянга гаруй од нэг үүлнээс 100 сая орчим жилийн өмнө төрсөн, одны хувьд нялх нас. Ихэнх хүн зургааг нь нүдээр тоолдог. Үүрийн цолмон буюу Сугар гариг заримдаа Мичдийн дэргэдүүр өнгөрдөг нь уулзалт нь юм. Малчид сар, Мичид хоёрын ойртох өдрөөр улирлыг тоолдог байв.',
            'As in the legend, they really are siblings: over a thousand stars born from one cloud about 100 million years ago, which is young for stars. Most people can count six by eye. Venus, the Morning Star, sometimes passes right beside them, and that is the meeting. Herders used to count the seasons by the nights when the Moon came close to Michid.'),
        source: [S.starsOfAsia, S.dulam, S.pleiades],
    },
];

/** Distance shown for a whole figure when its stars share one */
export const CLUSTER_LY: Record<string, number> = { michid: 444 };
