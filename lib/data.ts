import { KM_TO_UNITS, OrbitalElements, JplElements, MOON_A_AU } from './kepler';

export interface RingData {
    innerRadius: number; // scene units
    outerRadius: number;
    color: string;
    textureUrl?: string;
    name?: string;
    thetaStart?: number;
    thetaLength?: number;
    opacity?: number;
    /** Which end of the 1-D ring strip texture is the outer edge */
    textureOuterAtTop?: boolean;
}

export interface CelestialBodyData {
    id: string;
    name: string;
    type: 'star' | 'planet' | 'moon';
    /** TRUE equatorial radius in scene units (see KM_TO_UNITS) */
    radius: number;
    radiusKm: number;
    color: string;
    textureUrl?: string;
    cloudUrl?: string;
    /** City lights, shown on the night side */
    nightUrl?: string;
    specularUrl?: string;
    normalUrl?: string;
    ring?: RingData;
    rings?: RingData[];
    /** JPL elements + rates (planets). Moon uses its own model. */
    jpl?: JplElements;
    /** Legacy J2000 elements (derived from jpl), kept for older components */
    elements: OrbitalElements;
    /** Axial tilt (obliquity) in degrees */
    tilt?: number;
    /** Sidereal rotation period in hours */
    rotationPeriodH?: number;
    rotationSpeed?: number;
    atmosphere?: { color: string; strength: number; thickness: number };
    metalness?: number;
    roughness?: number;
    description?: string;
    temp?: string;
    diameter?: string;
    dist?: string;
    parentId?: string;
    orbitColor?: string;
    /** polar / equatorial radius */
    flattening?: number;
}

const km = (v: number) => v * KM_TO_UNITS;

/** Build legacy elements from JPL set at J2000. */
function legacy(j: JplElements): OrbitalElements {
    const [a, e, I, L, varpi, Om] = j.el;
    return { a, e, i: I, om: Om, w: varpi - Om, ma: L - varpi, n: j.rate[3] / 36525 };
}

// JPL Table 1 (1800–2050 AD): [a, e, I, L, long.peri, long.node] + rates per century
const JPL: Record<string, JplElements> = {
    mercury: { el: [0.38709927, 0.20563593, 7.00497902, 252.25032350, 77.45779628, 48.33076593], rate: [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081] },
    venus: { el: [0.72333566, 0.00677672, 3.39467605, 181.97909950, 131.60246718, 76.67984255], rate: [0.00000390, -0.00004107, -0.00078890, 58517.81538729, 0.00268329, -0.27769418] },
    earth: { el: [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0.0], rate: [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0.0] },
    mars: { el: [1.52371034, 0.09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891], rate: [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343] },
    jupiter: { el: [5.20288700, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909], rate: [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106] },
    saturn: { el: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448], rate: [-0.00125060, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794] },
    uranus: { el: [19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.95427630, 74.01692503], rate: [-0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589] },
    neptune: { el: [30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574], rate: [0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664] },
};

const R = {
    sun: 696_000, mercury: 2_439.7, venus: 6_051.8, earth: 6_378.1, mars: 3_396.2,
    jupiter: 71_492, saturn: 60_268, uranus: 25_559, neptune: 24_764, moon: 1_737.4,
};

export const SOLAR_SYSTEM_DATA: Record<string, CelestialBodyData> = {
    sun: {
        id: 'sun', name: 'Sun', type: 'star',
        radius: km(R.sun), radiusKm: R.sun,
        color: '#ffcc33',
        textureUrl: '/textures/sun.webp',
        elements: { a: 0, e: 0, i: 0, om: 0, w: 0, ma: 0, n: 0 },
        tilt: 7.25, rotationPeriodH: 609.12,
        description: "G-type Main-Sequence Star (Yellow Dwarf)",
        temp: "5,778 K", diameter: "1,392,700 km", dist: "0 AU"
    },
    mercury: {
        id: 'mercury', name: 'Mercury', type: 'planet',
        radius: km(R.mercury), radiusKm: R.mercury,
        color: '#a5a5a5', orbitColor: '#9a9a9a',
        textureUrl: '/textures/mercury.webp',
        jpl: JPL.mercury, elements: legacy(JPL.mercury),
        tilt: 0.03, rotationPeriodH: 1407.6,
        description: "The smallest planet and closest to the Sun, a cratered world of temperature extremes.",
        temp: "440 K", diameter: "4,879 km", dist: "0.39 AU"
    },
    venus: {
        id: 'venus', name: 'Venus', type: 'planet',
        radius: km(R.venus), radiusKm: R.venus,
        color: '#e3bb76', orbitColor: '#d9a85b',
        textureUrl: '/textures/venus.webp',
        jpl: JPL.venus, elements: legacy(JPL.venus),
        tilt: 177.36, rotationPeriodH: 5832.5,
        atmosphere: { color: '#ffd9a0', strength: 1.1, thickness: 0.06 },
        description: "A refined radar-mapped surface of the Venusian landscape.",
        temp: "737 K", diameter: "12,104 km", dist: "0.72 AU"
    },
    earth: {
        id: 'earth', name: 'Earth', type: 'planet',
        radius: km(R.earth), radiusKm: R.earth,
        color: '#4f9cff', orbitColor: '#3f8cff',
        textureUrl: '/textures/earth.webp',
        cloudUrl: '/textures/earth_clouds.webp',
        nightUrl: '/textures/earth_lights.webp',
        specularUrl: '/textures/earth_specular.webp',
        normalUrl: '/textures/earth_normal.webp',
        jpl: JPL.earth, elements: legacy(JPL.earth),
        tilt: 23.44, rotationPeriodH: 23.9345,
        atmosphere: { color: '#6eb1ff', strength: 1.05, thickness: 0.05 },
        description: "Our home planet — the only world known to harbor life.",
        temp: "288 K", diameter: "12,742 km", dist: "1.00 AU"
    },
    mars: {
        id: 'mars', name: 'Mars', type: 'planet',
        radius: km(R.mars), radiusKm: R.mars,
        color: '#e27b58', orbitColor: '#d0603b',
        textureUrl: '/textures/mars.webp',
        jpl: JPL.mars, elements: legacy(JPL.mars),
        tilt: 25.19, rotationPeriodH: 24.6229,
        atmosphere: { color: '#ff9a6a', strength: 0.5, thickness: 0.03 },
        description: "The Red Planet — a cold desert world with the largest volcano in the Solar System.",
        temp: "210 K", diameter: "6,779 km", dist: "1.52 AU"
    },
    jupiter: {
        id: 'jupiter', name: 'Jupiter', type: 'planet',
        radius: km(R.jupiter), radiusKm: R.jupiter,
        color: '#d39c7e', orbitColor: '#c08a5f',
        textureUrl: '/textures/jupiter.webp',
        jpl: JPL.jupiter, elements: legacy(JPL.jupiter),
        tilt: 3.13, rotationPeriodH: 9.925, flattening: 0.935,
        atmosphere: { color: '#ffd8b8', strength: 0.5, thickness: 0.03 },
        description: "The largest planet — a gas giant with a storm bigger than Earth.",
        temp: "165 K", diameter: "139,820 km", dist: "5.20 AU"
    },
    saturn: {
        id: 'saturn', name: 'Saturn', type: 'planet',
        radius: km(R.saturn), radiusKm: R.saturn,
        color: '#c5ab6e', orbitColor: '#5baeb1',
        textureUrl: '/textures/saturn.webp',
        jpl: JPL.saturn, elements: legacy(JPL.saturn),
        flattening: 0.902,
        ring: {
            innerRadius: km(R.saturn * 1.11),
            outerRadius: km(R.saturn * 2.27),
            color: '#e8d8b0',
            textureUrl: '/textures/saturn_rings.png'
        },
        tilt: 26.73, rotationPeriodH: 10.656,
        atmosphere: { color: '#ffe8b0', strength: 0.4, thickness: 0.03 },
        description: "The jewel of the Solar System, with a vast system of icy rings.",
        temp: "134 K", diameter: "116,460 km", dist: "9.54 AU"
    },
    uranus: {
        id: 'uranus', name: 'Uranus', type: 'planet',
        radius: km(R.uranus), radiusKm: R.uranus,
        color: '#b5e3e3', orbitColor: '#7fc8d0',
        textureUrl: '/textures/uranus.webp',
        jpl: JPL.uranus, elements: legacy(JPL.uranus),
        ring: {
            innerRadius: km(R.uranus * 1.64),
            outerRadius: km(R.uranus * 2.05),
            color: '#e0f0ff',
            textureUrl: '/textures/uranus_rings.png',
            textureOuterAtTop: true,
            opacity: 0.6
        },
        tilt: 97.77, rotationPeriodH: 17.24, flattening: 0.977,
        atmosphere: { color: '#9fe6ff', strength: 0.8, thickness: 0.04 },
        description: "An ice giant that rolls around the Sun on its side.",
        temp: "76 K", diameter: "50,724 km", dist: "19.19 AU"
    },
    neptune: {
        id: 'neptune', name: 'Neptune', type: 'planet',
        radius: km(R.neptune), radiusKm: R.neptune,
        color: '#4b70dd', orbitColor: '#4b70dd',
        textureUrl: '/textures/neptune.webp',
        jpl: JPL.neptune, elements: legacy(JPL.neptune),
        rings: [
            { name: 'Galle', innerRadius: km(41_900), outerRadius: km(43_900), color: '#88aadd', opacity: 0.08 },
            { name: 'Le Verrier', innerRadius: km(53_150), outerRadius: km(53_250), color: '#88aadd', opacity: 0.2 },
            { name: 'Lassell', innerRadius: km(53_200), outerRadius: km(57_200), color: '#6b8dbd', opacity: 0.06 },
            { name: 'Adams', innerRadius: km(62_900), outerRadius: km(62_950), color: '#9bbef2', opacity: 0.25 },
        ],
        tilt: 28.32, rotationPeriodH: 16.11, flattening: 0.983,
        atmosphere: { color: '#6a8cff', strength: 0.9, thickness: 0.04 },
        description: "The windiest world — a dark, cold ice giant at the edge of the planets.",
        temp: "72 K", diameter: "49,244 km", dist: "30.07 AU"
    },
    moon: {
        id: 'moon', name: 'Moon', type: 'moon', parentId: 'earth',
        radius: km(R.moon), radiusKm: R.moon,
        color: '#bfbfbf', orbitColor: '#9aa4b5',
        textureUrl: '/textures/moon.webp',
        tilt: 1.54, rotationPeriodH: 655.72,
        elements: { a: MOON_A_AU, e: 0.0549, i: 5.145, om: 125.08, w: 318.06, ma: 115.37, n: 13.176 },
        description: "Earth's only natural satellite, tidally locked so one face always looks at us.",
        temp: "250 K", diameter: "3,474 km", dist: "384,400 km from Earth"
    }
};

export const BODY_ORDER = ['sun', 'mercury', 'venus', 'earth', 'moon', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
