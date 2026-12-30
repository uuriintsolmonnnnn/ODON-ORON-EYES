/**
 * Where the moons of the other planets are, for the main solar system view.
 * Starts from one JPL Horizons state per moon (30 December 2026, km and km/s), so they show at once;
 * fresh states replace these when they arrive. Between states the motion is a two-body orbit.
 */
import { Quaternion, Matrix4, Vector3 } from 'three';
import { daysToDate, KM_TO_UNITS } from './kepler';
import { SOLAR_SYSTEM_DATA } from './data';
import { bodyMatrix, State, track, WORLDS } from './worlds';

const T0 = 1798623000000;
const START: Record<string, number[]> = {
    '401': [2697.149, 8424.815, 2724.136, -1.8424733, 0.2503854, 1.1092456], '402': [21325.386, 6650.063, -7172.957, -0.1396718, 1.1664245, 0.6672797],
    '501': [-201588.04, 337299.711, 157778.117, -15.1941282, -7.3082731, -3.7305886], '502': [543281.45, 353247.306, 177786.436, -8.1730997, 10.0476302, 4.5374398], '503': [-71705.96, -961678.39, -462519.27, 10.8641666, -0.7047166, -0.1616193], '504': [1852090.235, 215852.044, 129243.012, -1.1093441, 7.4137338, 3.4774376],
    '601': [182253.806, -23949.164, -14257.21, 1.481339, 14.2437803, -1.5750639], '602': [-34669.794, -235378.619, 20303.165, 12.4200887, -1.8655545, -0.9296037], '603': [159879.471, -247336.132, 9499.981, 9.5036669, 6.0973956, -1.1683471], '604': [-321040.984, 197085.509, 13073.447, -5.2071461, -8.5181365, 1.0706976],
    '605': [409831.217, 325495.815, -59586.659, -5.2819354, 6.6462342, -0.0804344], '606': [-175991.583, -1202513.97, 96232.807, 5.5253979, -0.6820148, -0.4438338], '608': [2619594.201, -2128138.248, -915639.62, 2.0512288, 2.6144244, 0.0763237],
    '701': [133154.312, 8011.844, -136451.661, -3.7727258, 1.8413806, -3.57187], '702': [-214624.53, 84839.868, -132396.092, -2.5636707, -0.5020457, 3.8661724], '703': [205229.557, -145158.743, 356918.817, 3.1191495, -0.1831687, -1.8722455], '704': [264117.178, -191905.397, 483837.53, 2.7270486, -0.180127, -1.5661433], '705': [122783.969, -29737.508, -30376.239, -1.0432178, 2.0550103, -6.2656711],
    '801': [-231144.363, -225389.185, -147111.121, -2.3893876, 0.047888, 3.6820527],
};
/** One known state per moon, for when fresh data does not arrive */
export const startStates = (): Record<string, State[]> => Object.fromEntries(Object.entries(START).map(([k, v]) => [k, [[T0, ...v] as State]]));
const states: Record<string, State[]> = startStates();

const asked = new Set<string>();
/** Fetch today's states for the moons of a planet, once */
export function refreshMoons(world: string) {
    if (asked.has(world)) return;
    asked.add(world);
    fetch(`/api/orbits?at=${world}`).then(r => r.ok ? r.json() : null).then(d => { if (d) for (const k in d.states) if (k in START && d.states[k]?.length) states[k] = d.states[k]; }).catch(() => asked.delete(world));
}

export const moonsOf = (id: string | null | undefined) => (id && WORLDS[id] ? WORLDS[id].list.filter(o => o.kind === 'moon') : []);

/** From the equator of the sky to the plane of the planets */
const TILT = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -23.4393 * Math.PI / 180);
/** Place of a moon relative to its planet, in scene units */
export function moonAt(world: string, moon: string, days: number, out: Vector3) {
    track(states[moon], WORLDS[world], daysToDate(days), out);
    return out.multiplyScalar(SOLAR_SYSTEM_DATA[world].radiusKm * KM_TO_UNITS).applyQuaternion(TILT);
}

const M = new Matrix4(), Q = new Quaternion();
/** How a planet really stands (pole and spin), in scene directions */
export function standOf(world: string, days: number, out: Quaternion) {
    bodyMatrix(WORLDS[world], daysToDate(days), M);
    return out.copy(TILT).multiply(Q.setFromRotationMatrix(M));
}
