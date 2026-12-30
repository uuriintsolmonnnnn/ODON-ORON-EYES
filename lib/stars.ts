import { useEffect, useState } from 'react';

export interface Star { ra: number; dec: number; mag: number; bv: number }

let loading: Promise<Star[]> | null = null;

/** Every star brighter than magnitude 6, from the Hipparcos catalogue (public/data/stars.json) */
export function loadStars(): Promise<Star[]> {
    loading ??= fetch('/data/stars.json').then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).then((d: { stars: number[] }) => {
        const out: Star[] = [];
        for (let i = 0; i < d.stars.length; i += 4) out.push({ ra: d.stars[i], dec: d.stars[i + 1], mag: d.stars[i + 2], bv: d.stars[i + 3] });
        return out;
    }).catch(e => { loading = null; throw e; });
    return loading;
}

export function useStars() {
    const [stars, setStars] = useState<Star[] | null>(null);
    useEffect(() => { let on = true; loadStars().then(s => { if (on) setStars(s); }).catch(() => { /* the sky photo still shows */ }); return () => { on = false; }; }, []);
    return stars;
}

const STOPS: [number, [number, number, number]][] = [
    [-0.3, [0.66, 0.77, 1]], [0, [0.82, 0.88, 1]], [0.4, [1, 0.99, 0.96]], [0.8, [1, 0.93, 0.8]], [1.2, [1, 0.82, 0.62]], [1.8, [1, 0.66, 0.44]],
];

/** B−V colour index → the colour the star really has: hot stars blue, cool stars orange-red */
export function starTint(bv: number): [number, number, number] {
    if (bv <= STOPS[0][0]) return STOPS[0][1];
    for (let i = 1; i < STOPS.length; i++) {
        if (bv <= STOPS[i][0]) {
            const [x0, a] = STOPS[i - 1], [x1, c] = STOPS[i], k = (bv - x0) / (x1 - x0);
            return [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k, a[2] + (c[2] - a[2]) * k];
        }
    }
    return STOPS[STOPS.length - 1][1];
}
