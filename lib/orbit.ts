import { create } from 'zustand';
import { buildMovers, buildSats, GroupId, Mover } from './satellites';
import { WORLDS } from './worlds';
import { buildMinor, ourMoon } from './minor';

/** What circles the chosen planet right now */
interface Orbit { at: string | null; movers: Mover[] | null; failed: boolean; group: GroupId | null; dive: boolean; /** the small moons */ minor: Mover[]; /** drawn back far enough to see them all */ wide: boolean; setWide: (v: boolean) => void; load: (at: string | null) => void; /** quietly fetch everything before it is asked for */ prefetch: () => Promise<void>; setGroup: (g: GroupId | null) => void; setDive: (v: boolean) => void }
const small = new Map<string, Mover[]>();
const known = new Map<string, { when: number; movers: Mover[] }>();

export const hasOrbit = (id: string | null): id is string => !!id && (id === 'earth' || id in WORLDS);
/** the moment shown, ms UTC: follows the clock of the map */
export const orbitClock = { current: Date.now() };
export const SAT_GROUPS: GroupId[] = ['station', 'telescope', 'bright', 'gps'];

const asked = new Map<string, Promise<void>>();
/** one request at a time for the same thing */
const once = (key: string, f: () => Promise<void>) => { const p = asked.get(key) ?? f().finally(() => asked.delete(key)); asked.set(key, p); return p; };
const json = (url: string) => fetch(url).then(r => { if (!r.ok) throw new Error(); return r.json(); });
const bring = (at: string) => once(at, async () => {
    const w = WORLDS[at], d = await json(w ? `/api/orbits?at=${at}` : '/api/satellites'), movers: Mover[] = w ? buildMovers(w, d.states) : buildSats(d.sats);
    if (!movers.length) throw new Error();
    known.set(at, { when: Date.now(), movers });
});
const bringMinor = (at: string) => once(`minor ${at}`, async () => {
    if (at === 'earth') small.set(at, [ourMoon()]);
    else if (['jupiter', 'saturn', 'uranus', 'neptune'].includes(at)) await json(`/api/moons?at=${at}`).then(d => { small.set(at, buildMinor(WORLDS[at], d.moons)); }).catch(() => { /* the large moons are still there */ });
});

export const useOrbit = create<Orbit>((set, get) => ({
    at: null, movers: null, failed: false, group: null, dive: false, minor: [], wide: false, setWide: wide => set({ wide }),
    setGroup: group => set({ group }), setDive: dive => set({ dive }),
    load: at => {
        if (at === get().at && (get().movers || !get().failed)) return;
        const k = at ? known.get(at) : undefined, fresh = k && Date.now() - k.when < 3_600_000;
        set({ at, movers: fresh ? k.movers : null, failed: false, group: null, dive: false, wide: false, minor: at ? small.get(at) ?? [] : [] });
        if (!at) return;
        if (!small.has(at)) void bringMinor(at).then(() => { if (get().at === at) set({ minor: small.get(at) ?? [] }); });
        if (!fresh) bring(at).then(() => { if (get().at === at) set({ movers: known.get(at)!.movers }); }).catch(() => { if (get().at === at) set({ failed: true }); });
    },
    prefetch: async () => {
        for (const at of ['earth', 'jupiter', 'saturn', 'mars', 'uranus', 'neptune']) {
            if (!known.has(at)) await bring(at).catch(() => { /* asked for again when it is chosen */ });
            if (!small.has(at)) await bringMinor(at);
            await new Promise(r => setTimeout(r, 250));
        }
    },
}));
