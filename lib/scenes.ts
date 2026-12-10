import type { SkyEvent } from './events';
import { dateToDays } from './kepler';

/**
 * A "scene" is a saved view of the 3D universe: when, what, and from where.
 * Posts and sky events carry one, so clicking them (or rendering a post image)
 * puts the camera exactly there.
 */
export interface Scene {
    /** FOCUS = orbit a body · SKY = look from Earth toward targets (what you'd see in the sky) */
    mode: 'FOCUS' | 'UNIVERSE' | 'LANDING' | 'SKY';
    focus?: string | null;
    targets?: string[];
    /** ISO UTC time; omitted = keep current time */
    time?: string;
    /** FOCUS on a planet: centre the view on this point of its surface (e.g. Mongolia on Earth) */
    surface?: { lat: number; lon: number };
    /** SKY: field of view in degrees (smaller = more zoomed in) */
    fov?: number;
}

/** Ulaanbaatar, for Earth views centred on Mongolia */
export const UB_SURFACE = { lat: 47.92, lon: 106.92 };

export function sceneForEvent(ev: SkyEvent): Scene {
    const time = ev.utc;
    switch (ev.type) {
        case 'moon-phase':
        case 'supermoon':
            return { mode: 'SKY', targets: ['moon'], time };
        case 'eclipse':
            return ev.bodies.includes('earth')
                ? { mode: 'SKY', targets: ['moon'], time }       // lunar: the Moon in Earth's shadow
                : { mode: 'SKY', targets: ['sun', 'moon'], time }; // solar: Moon over the Sun
        case 'conjunction':
        case 'moon-conjunction':
            return { mode: 'SKY', targets: ev.bodies, time };
        case 'elongation':
            return { mode: 'SKY', targets: [ev.bodies[0], 'sun'], time };
        case 'opposition':
        case 'closest-approach':
            return { mode: 'FOCUS', focus: ev.bodies[0], time };
        case 'season':
        case 'meteor-shower':
            return { mode: 'FOCUS', focus: 'earth', time, surface: UB_SURFACE };
        default:
            return { mode: 'UNIVERSE', time };
    }
}

export const sceneDays = (s: Scene) => (s.time ? dateToDays(Date.parse(s.time)) : undefined);
