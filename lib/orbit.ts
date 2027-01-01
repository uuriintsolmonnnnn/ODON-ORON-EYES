import { create } from 'zustand';
import { buildMovers, buildSats, GroupId, Mover } from './satellites';
import { WORLDS } from './worlds';

/** What circles the chosen planet right now */
interface Orbit { at: string | null; movers: Mover[] | null; failed: boolean; group: GroupId | null; dive: boolean; load: (at: string | null) => void; setGroup: (g: GroupId | null) => void; setDive: (v: boolean) => void }
const known = new Map<string, { when: number; movers: Mover[] }>();

export const hasOrbit = (id: string | null): id is string => !!id && (id === 'earth' || id in WORLDS);
/** the moment shown, ms UTC: follows the clock of the map */
export const orbitClock = { current: Date.now() };
export const SAT_GROUPS: GroupId[] = ['station', 'telescope', 'bright', 'gps'];

export const useOrbit = create<Orbit>((set, get) => ({
    at: null, movers: null, failed: false, group: null, dive: false,
    setGroup: group => set({ group }), setDive: dive => set({ dive }),
    load: at => {
        if (at === get().at && (get().movers || !get().failed)) return;
        const k = at ? known.get(at) : undefined, fresh = k && Date.now() - k.when < 3_600_000;
        set({ at, movers: fresh ? k.movers : null, failed: false, group: null, dive: false });
        if (!at || fresh) return;
        const w = WORLDS[at];
        fetch(w ? `/api/orbits?at=${at}` : '/api/satellites').then(r => { if (!r.ok) throw new Error(); return r.json(); }).then(d => {
            const movers: Mover[] = w ? buildMovers(w, d.states) : buildSats(d.sats);
            if (!movers.length) throw new Error();
            known.set(at, { when: Date.now(), movers });
            if (get().at === at) set({ movers });
        }).catch(() => { if (get().at === at) set({ failed: true }); });
    },
}));
