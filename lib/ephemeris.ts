import { Vector3 } from 'three';
import { SOLAR_SYSTEM_DATA } from './data';
import { jplPosition, moonPosition, toScene, AU_SCALE } from './kepler';

/**
 * Per-frame cache of every body's scene position.
 * Any component can call getPositions(time) inside useFrame; the work is only
 * done once per distinct simulation time.
 */
const positions: Record<string, Vector3> = {};
for (const id of Object.keys(SOLAR_SYSTEM_DATA)) positions[id] = new Vector3();

let cachedTime = Number.NaN;

export function getPositions(days: number): Record<string, Vector3> {
    if (days === cachedTime) return positions;
    cachedTime = days;

    for (const body of Object.values(SOLAR_SYSTEM_DATA)) {
        if (body.id === 'sun') { positions.sun.set(0, 0, 0); continue; }
        if (body.jpl) {
            const p = toScene(jplPosition(body.jpl, days));
            positions[body.id].set(p[0], p[1], p[2]);
        }
    }
    // Moon is geocentric
    const m = toScene(moonPosition(days), AU_SCALE);
    positions.moon.set(positions.earth.x + m[0], positions.earth.y + m[1], positions.earth.z + m[2]);
    return positions;
}

export function getBodyPosition(id: string, days: number): Vector3 {
    return getPositions(days)[id] ?? positions.sun;
}
