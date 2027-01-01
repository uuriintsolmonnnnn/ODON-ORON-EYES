import { create } from 'zustand';
import { buildMovers, buildSats, GroupId, Mover } from './satellites';
import { WORLDS } from './worlds';
import { buildMinor, ourMoon } from './minor';

/** What circles the chosen planet right now */
interface Orbit { at: string | null; movers: Mover[] | null; failed: boolean; group: GroupId | null; dive: boolean; /** the small moons */ minor: Mover[]; /** drawn back far enough to see them all */ wide: boolean; setWide: (v: boolean) => void; load: (at: string | null) => void; setGroup: (g: GroupId | null) => void; setDive: (v: boolean) => void }
const small = new Map<string, Mover[]>();
const known = new Map<string, { when: number; movers: Mover[] }>();

export const hasOrbit = (id: string | null): id is string => !!id && (id === 'earth' || id in WORLDS);
/** the moment shown, ms UTC: follows the clock of the map */
export const orbitClock = { current: Date.now() };
export const SAT_GROUPS: GroupId[] = ['station', 'telescope', 'bright', 'gps'];

export const useOrbit = create<Orbit>((set, get) => ({
    at: null, movers: null, failed: false, group: null, dive: false, minor: [], wide: false, setWide: wide => set({ wide }),
    setGroup: group => set({ group }), setDive: dive => set({ dive }),
    load: at => {
        if (at === get().at && (get().movers || !get().failed)) return;
        const k = at ? known.get(at) : undefined, fresh = k && Date.now() - k.when < 3_600_000;
        set({ at, movers: fresh ? k.movers : null, failed: false, group: null, dive: false, wide: false, minor: at ? small.get(at) ?? [] : [] });
        if (!at) return;
        const w = WORLDS[at];
        if (!small.has(at)) {
            if (at === 'earth') { small.set(at, [ourMoon()]); set({ minor: small.get(at)! }); }
            else if (['jupiter', 'saturn', 'uranus', 'neptune'].includes(at)) fetch(`/api/moons?at=${at}`).then(r => { if (!r.ok) throw new Error(); return r.json(); }).then(d => { small.set(at, buildMinor(w, d.moons)); if (get().at === at) set({ minor: small.get(at)! }); }).catch(() => { /* the large moons are still there */ });
        }
        if (fresh) return;
        fetch(w ? `/api/orbits?at=${at}` : '/api/satellites').then(r => { if (!r.ok) throw new Error(); return r.json(); }).then(d => {
            const movers: Mover[] = w ? buildMovers(w, d.states) : buildSats(d.sats);
            if (!movers.length) throw new Error();
            known.set(at, { when: Date.now(), movers });
            if (get().at === at) set({ movers });
        }).catch(() => { if (get().at === at) set({ failed: true }); });
    },
}));
