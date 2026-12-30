/**
 * The shapes of the spacecraft. The best known ones use NASA's own 3D models (public/models);
 * the others are built here after the layout of the real craft: how many wings, which side they
 * are on, where the dish sits.
 *
 * Axes: +X = the way it flies, +Y = away from the planet, Z = across the orbit.
 */
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, SphereGeometry, Vector3 } from 'three';
import { mergeBufferGeometries } from 'three-stdlib';
import type { Mover } from './satellites';

const GOLD = '#c99a3c', WHITE = '#dfe2e6', GREY = '#8b9098', DARK = '#3a3e46', CELL = '#26407a', CELL2 = '#1c2f5c', GREEN = '#98a08a', TAN = '#b08a55';

type G = BufferGeometry;
const paint = (g: G, color: string) => {
    const n = g.index ? g.toNonIndexed() : g, c = new Color(color), k = n.attributes.position.count, a = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) c.toArray(a, i * 3);
    n.setAttribute('color', new BufferAttribute(a, 3)); n.deleteAttribute('uv');
    return n;
};
const at = (g: G, x: number, y: number, z: number) => g.translate(x, y, z);
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: string) => at(paint(new BoxGeometry(w, h, d), c), x, y, z);
/** a tube along x, y or z */
const tube = (r0: number, r1: number, len: number, axis: 'x' | 'y' | 'z', x: number, y: number, z: number, c: string, open = false) => {
    const g = new CylinderGeometry(r1, r0, len, 20, 1, open); if (axis === 'x') g.rotateZ(-Math.PI / 2); if (axis === 'z') g.rotateX(Math.PI / 2);
    return at(paint(g, c), x, y, z);
};
const ball = (r: number, x: number, y: number, z: number, c: string) => at(paint(new SphereGeometry(r, 18, 12), c), x, y, z);
/** a dish that looks along a direction */
const dish = (r: number, x: number, y: number, z: number, dir: 'x' | '-x' | 'y' | '-y' | 'z', c = WHITE) => {
    const cup = new CylinderGeometry(r, r * 0.18, r * 0.36, 28, 1, true), back = new CylinderGeometry(r * 0.99, r * 0.17, r * 0.35, 28, 1, true); back.scale(-1, 1, 1);
    const horn = new ConeGeometry(r * 0.1, r * 0.3, 10); horn.translate(0, r * 0.32, 0);
    const turn = (g: G) => { if (dir === 'x') g.rotateZ(-Math.PI / 2); if (dir === '-x') g.rotateZ(Math.PI / 2); if (dir === '-y') g.rotateX(Math.PI); if (dir === 'z') g.rotateX(Math.PI / 2); return at(g, x, y, z); };
    return [turn(paint(cup, c)), turn(paint(back, c)), turn(paint(horn, DARK))];
};
/** a solar wing: panels in a row along z (or y), lying in the plane given by their thin side */
const wing = (from: number, len: number, width: number, n: number, o: { axis?: 'z' | 'y'; thin?: 'x' | 'y'; x?: number; y?: number; z?: number; c?: string; side?: 1 | -1 } = {}) => {
    const { axis = 'z', thin = 'y', x = 0, y = 0, z = 0, c = CELL, side = 1 } = o, out: G[] = [], p = len / n, t = width * 0.02;
    for (let i = 0; i < n; i++) {
        const m = side * (from + p * (i + 0.5));
        const size: [number, number, number] = axis === 'z' ? (thin === 'y' ? [width, t, p * 0.94] : [t, width, p * 0.94]) : [thin === 'x' ? t : width, p * 0.94, thin === 'x' ? width : t];
        out.push(box(...size, x, y + (axis === 'y' ? m : 0), z + (axis === 'z' ? m : 0), c));
        const inner = size.map(v => v < width * 0.03 ? v * 1.6 : v * 0.86) as [number, number, number];
        out.push(box(...inner, x, y + (axis === 'y' ? m : 0), z + (axis === 'z' ? m : 0), CELL2));
    }
    const a = side * from / 2;
    out.push(axis === 'z' ? box(width * 0.05, width * 0.05, from, x, y, z + a, GREY) : box(width * 0.05, from, width * 0.05, x, y + a, z, GREY));
    return out;
};
const wings = (from: number, len: number, width: number, n: number, o: Parameters<typeof wing>[4] = {}) => [...wing(from, len, width, n, { ...o, side: 1 }), ...wing(from, len, width, n, { ...o, side: -1 })];

const SHAPES: Record<string, () => G[]> = {
    // truss across, eight long wings, modules along the flight direction
    iss: () => [
        box(0.05, 0.05, 1.0, 0, 0, 0, GREY), ...[-0.46, -0.34, 0.34, 0.46].flatMap(z => [-1, 1].flatMap(s => [box(0.33, 0.004, 0.032, s * 0.2, 0, z - 0.02, TAN), box(0.33, 0.004, 0.032, s * 0.2, 0, z + 0.02, TAN)])),
        tube(0.022, 0.022, 0.42, 'x', -0.06, -0.05, 0, WHITE), tube(0.02, 0.02, 0.2, 'z', 0.12, -0.05, 0, WHITE), tube(0.018, 0.018, 0.14, 'y', -0.22, -0.08, 0, WHITE), box(0.12, 0.004, 0.13, -0.13, -0.02, 0.13, WHITE), box(0.12, 0.004, 0.13, -0.13, -0.02, -0.13, WHITE),
    ],
    // Tianhe along the orbit, Wentian and Mengtian to the sides, a T from above
    tiangong: () => [
        tube(0.05, 0.05, 0.2, 'x', -0.14, 0, 0, WHITE), tube(0.034, 0.034, 0.16, 'x', 0.03, 0, 0, WHITE), ball(0.045, 0.14, 0, 0, GREY),
        ...[1, -1].flatMap(s => [tube(0.045, 0.045, 0.24, 'z', 0.14, 0, s * 0.17, WHITE), tube(0.033, 0.033, 0.12, 'z', 0.14, 0, s * 0.35, GREY), ...wing(0.03, 0.42, 0.07, 6, { axis: 'y', thin: 'x', x: 0.14, z: s * 0.42, c: GOLD }), ...wing(0.03, 0.42, 0.07, 6, { axis: 'y', thin: 'x', x: 0.14, z: s * 0.42, c: GOLD, side: -1 })]),
        ...wings(0.05, 0.2, 0.06, 4, { x: 0.02, c: GOLD }), tube(0.03, 0.03, 0.12, 'x', -0.31, 0, 0, GREEN), ...wings(0.03, 0.1, 0.035, 3, { x: -0.31 }),
    ],
    hubble: () => [tube(0.12, 0.12, 0.62, 'y', 0, 0.16, 0, GREY), tube(0.16, 0.16, 0.3, 'y', 0, -0.28, 0, GREY), ...wings(0.17, 0.32, 0.26, 2, { c: TAN }), ...dish(0.06, 0.2, 0.1, 0, 'x')],
    // a box, two wings, and a bed of antennas looking down at Earth
    gps: () => [
        box(0.2, 0.18, 0.18, 0, 0, 0, WHITE), box(0.17, 0.02, 0.17, 0, -0.1, 0, GOLD), ...wings(0.13, 0.36, 0.17, 4, { thin: 'x' }),
        ...[-0.05, 0, 0.05].flatMap(x => [-0.05, 0, 0.05].map(z => tube(0.012, 0.006, 0.09, 'y', x, -0.15, z, TAN))),
    ],
    sat: () => [box(0.17, 0.24, 0.17, 0, 0, 0, GOLD), box(0.18, 0.03, 0.18, 0, 0.13, 0, WHITE), ...wings(0.12, 0.38, 0.17, 3, { thin: 'x' }), ...dish(0.08, 0, -0.16, 0, '-y'), tube(0.008, 0.008, 0.22, 'x', 0.17, 0.08, 0, GREY)],
    // one wing only, instruments looking down
    onewing: () => [box(0.42, 0.13, 0.15, 0, 0, 0, GOLD), box(0.1, 0.05, 0.12, 0.1, -0.09, 0, WHITE), box(0.08, 0.06, 0.1, -0.08, -0.09, 0, GREY), ...dish(0.05, -0.16, -0.11, 0, '-y'), ...wing(0.1, 0.6, 0.18, 7, { thin: 'x' })],
    // the last stage of a rocket: tank, engine bell, no wings
    rocket: () => [tube(0.13, 0.13, 0.68, 'x', 0.05, 0, 0, WHITE), tube(0.13, 0.08, 0.1, 'x', 0.44, 0, 0, GREY), tube(0.08, 0.13, 0.06, 'x', -0.32, 0, 0, DARK), tube(0.1, 0.035, 0.16, 'x', -0.42, 0, 0, DARK, true), tube(0.132, 0.132, 0.03, 'x', 0.2, 0, 0, DARK), tube(0.132, 0.132, 0.02, 'x', -0.14, 0, 0, GREEN)],
    // three parts: round living room, bell-shaped cabin, engine part with two wings
    soyuz: () => [ball(0.13, 0.27, 0, 0, GREEN), tube(0.14, 0.09, 0.16, 'x', 0.1, 0, 0, GREEN), tube(0.14, 0.14, 0.24, 'x', -0.1, 0, 0, WHITE), tube(0.17, 0.14, 0.08, 'x', -0.26, 0, 0, WHITE), tube(0.03, 0.03, 0.08, 'x', 0.43, 0, 0, GREY), ...wings(0.17, 0.33, 0.13, 4, { x: -0.13 })],
    dragon: () => [tube(0.2, 0.1, 0.3, 'x', 0.18, 0, 0, WHITE), ball(0.1, 0.33, 0, 0, WHITE), tube(0.2, 0.2, 0.3, 'x', -0.13, 0, 0, CELL2), box(0.22, 0.12, 0.01, -0.16, 0.24, 0, WHITE), box(0.22, 0.12, 0.01, -0.16, -0.24, 0, WHITE)],
    cargo: () => [tube(0.15, 0.15, 0.5, 'x', 0.05, 0, 0, WHITE), tube(0.13, 0.15, 0.14, 'x', -0.27, 0, 0, GREY), ...[1, -1].flatMap(s => [tube(0.15, 0.15, 0.008, 'x', -0.27, 0, s * 0.32, CELL), box(0.02, 0.02, 0.08, -0.27, 0, s * 0.17, GREY)])],
    cubesat: () => [box(0.3, 0.9, 0.3, 0, 0, 0, GREY), box(0.31, 0.38, 0.24, 0, 0.22, 0, CELL2), box(0.31, 0.38, 0.24, 0, -0.22, 0, CELL2), box(0.24, 0.38, 0.31, 0, 0.22, 0, CELL2), box(0.24, 0.38, 0.31, 0, -0.22, 0, CELL2)],
    // three long wings, 120 degrees apart, dish on top
    juno: () => [tube(0.09, 0.09, 0.1, 'y', 0, 0, 0, GOLD), ...dish(0.08, 0, 0.08, 0, 'y'), ...[0, 1, 2].flatMap(i => wing(0.1, 0.4, 0.12, 4, {}).map(g => g.rotateY(i * Math.PI * 2 / 3)))],
    mro: () => [box(0.16, 0.24, 0.16, 0, 0, 0, GOLD), ...dish(0.17, 0, 0.24, 0, 'y'), ...wings(0.12, 0.38, 0.17, 2, { c: CELL })],
    lro: () => [box(0.22, 0.3, 0.22, 0, 0, 0, GOLD), ...wing(0.13, 0.4, 0.3, 3, {}), ...dish(0.09, -0.2, 0.2, 0, 'y'), box(0.06, 0.1, 0.1, 0.14, -0.1, 0, WHITE)],
    // Mars Express: a squarish box, two wings, a fixed dish on one side, a 40 m radar whisker
    mex: () => [box(0.17, 0.14, 0.19, 0, 0, 0, GOLD), ...wings(0.13, 0.37, 0.13, 4, { thin: 'x' }), ...dish(0.1, 0.13, 0, 0, 'x'), box(0.6, 0.004, 0.004, -0.02, -0.08, 0, WHITE), tube(0.02, 0.05, 0.06, 'y', 0, 0.1, 0, DARK)],
    // Trace Gas Orbiter: big box, two wings, 2.2 m dish
    tgo: () => [box(0.17, 0.2, 0.17, 0, 0, 0, DARK), box(0.174, 0.1, 0.174, 0, -0.03, 0, GOLD), ...wings(0.12, 0.38, 0.11, 3, { thin: 'x' }), ...dish(0.12, 0.17, 0.02, 0, 'x'), tube(0.03, 0.05, 0.07, 'y', 0, 0.13, 0, GREY)],
    // Hope: six-sided box, two wings, dish on top
    hope: () => [at(paint(new CylinderGeometry(0.17, 0.17, 0.34, 6), GOLD), 0, 0, 0), ...dish(0.12, 0, 0.24, 0, 'y'), ...wings(0.18, 0.32, 0.22, 2, { y: 0.14 })],
    // Chandrayaan-2 orbiter: a box with one wing
    chandra: () => [box(0.26, 0.32, 0.24, 0, 0, 0, GOLD), ...wing(0.16, 0.42, 0.24, 2, {}), ...dish(0.08, 0.18, 0.05, 0, 'x'), box(0.12, 0.06, 0.12, 0, -0.18, 0, GREY)],
    // BepiColombo's planetary orbiter: a box with one long wing and a white radiator
    bepi: () => [box(0.24, 0.17, 0.28, 0, 0, 0, WHITE), box(0.004, 0.16, 0.36, -0.124, 0, 0, GREY), ...wing(0.17, 0.62, 0.14, 3, {}), ...dish(0.085, 0.05, 0.15, -0.08, 'y')],
};

/** NASA's 3D models, loaded when you go close: file and how to turn it into our axes */
export const NASA: Record<string, { file: string; turn?: [number, number, number] }> = {
    iss: { file: 'iss', turn: [0, Math.PI, 0] }, hubble: { file: 'hubble' }, juno: { file: 'juno' }, mro: { file: 'mro' }, lro: { file: 'lro' }, cubesat: { file: 'cubesat' }, aqua: { file: 'aqua' }, suomi: { file: 'suomi' },
};
/** What the simple shape of a kind is called, when it differs */
const LOOKS: Record<string, string> = { aqua: 'onewing', suomi: 'onewing' };
const FAR: Record<string, string> = { '-61': 'juno', '-74': 'mro', '-41': 'mex', '-143': 'tgo', '-62': 'hope', '-85': 'lro', '-152': 'chandra', '-121': 'bepi' };

export function kindOf(m: Mover): string {
    if (FAR[m.id]) return FAR[m.id];
    if (m.group === 'gps') return 'gps';
    const n = m.name.en.toUpperCase(), id = m.id;
    if (id === '20580' || n === 'HST') return 'hubble';
    if (id === '25544' || n.startsWith('ISS')) return 'iss';
    if (id === '48274' || n.startsWith('CSS')) return 'tiangong';
    if (/R\/B|CENTAUR|DEB/.test(n)) return 'rocket';
    if (/SOYUZ|PROGRESS|SHENZHOU|TIANZHOU/.test(n)) return 'soyuz';
    if (/DRAGON/.test(n)) return 'dragon';
    if (/CYGNUS|HTV/.test(n)) return 'cargo';
    if (n === 'AQUA' || n === 'AURA') return 'aqua';
    if (/SUOMI|NOAA 2\d|JPSS/.test(n)) return 'suomi';
    if (/^TERRA|ENVISAT|METOP|LANDSAT|SENTINEL|HELIOS|SPOT|RESURS/.test(n)) return 'onewing';
    return m.group === 'station' ? 'cubesat' : 'sat';
}

const made = new Map<string, BufferGeometry>();
/** Merged shape with colours, centred, longest side = 1 */
export function shapeOf(kind: string): BufferGeometry {
    const k = LOOKS[kind] ?? (SHAPES[kind] ? kind : 'sat');
    let g = made.get(k);
    if (!g) {
        g = mergeBufferGeometries(SHAPES[k]())!; g.computeBoundingBox();
        const c = g.boundingBox!.getCenter(new Vector3()), s = g.boundingBox!.getSize(new Vector3());
        g.translate(-c.x, -c.y, -c.z); g.scale(1 / Math.max(s.x, s.y, s.z), 1 / Math.max(s.x, s.y, s.z), 1 / Math.max(s.x, s.y, s.z)); g.computeVertexNormals();
        made.set(k, g);
    }
    return g;
}
