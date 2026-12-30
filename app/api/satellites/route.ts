import { NextRequest, NextResponse } from 'next/server';

/**
 * Orbits of real satellites from CelesTrak (public GP data, refreshed there every 2 hours).
 * CelesTrak asks that nobody download a set more than once per update, so each answer is
 * kept for 2 hours and shared by every visitor.
 */
const SETS = [
    { group: 'mongolia', query: 'NAME=ONDOSAT' },
    { group: 'station', query: 'GROUP=stations' },
    { group: 'telescope', query: 'CATNR=20580' },   // Hubble
    { group: 'telescope', query: 'CATNR=43435' },   // TESS, whose data the research page uses
    { group: 'gps', query: 'GROUP=gps-ops' },
    { group: 'bright', query: 'GROUP=visual' },
];
const KEEP = ['OBJECT_NAME', 'OBJECT_ID', 'EPOCH', 'MEAN_MOTION', 'ECCENTRICITY', 'INCLINATION', 'RA_OF_ASC_NODE', 'ARG_OF_PERICENTER', 'MEAN_ANOMALY', 'NORAD_CAT_ID', 'BSTAR', 'MEAN_MOTION_DOT', 'MEAN_MOTION_DDOT', 'ELEMENT_SET_NO', 'REV_AT_EPOCH'];

function parse(csv: string) {
    const [head, ...lines] = csv.trim().split(/\r?\n/);
    const cols = head.split(',');
    if (!cols.includes('MEAN_MOTION')) return [];       // "No GP data found"
    return lines.map(l => { const v = l.split(','); return Object.fromEntries(KEEP.map(k => [k, v[cols.indexOf(k)] ?? ''])); });
}

export async function GET(req: NextRequest) {
    void req.nextUrl.href;                               // answer at request time, never during the build
    const got = await Promise.allSettled(SETS.map(async s => {
        const r = await fetch(`https://celestrak.org/NORAD/elements/gp.php?${s.query}&FORMAT=csv`, { next: { revalidate: 7200 }, signal: AbortSignal.timeout(9000) });
        if (!r.ok) throw new Error(`${s.query}: ${r.status}`);
        return parse(await r.text()).map(o => ({ ...o, group: s.group }));
    }));
    const seen = new Set<string>(), sats: Record<string, string>[] = [];
    for (const g of got) {
        if (g.status === 'rejected') { console.error('satellites', String(g.reason)); continue; }
        for (const s of g.value as Record<string, string>[]) if (!seen.has(s.NORAD_CAT_ID)) { seen.add(s.NORAD_CAT_ID); sats.push(s); }
    }
    if (!sats.length) return NextResponse.json({ error: 'unavailable' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
    return NextResponse.json({ source: 'CelesTrak', sats }, { headers: { 'Cache-Control': 'public, s-maxage=7200, stale-while-revalidate=86400' } });
}
