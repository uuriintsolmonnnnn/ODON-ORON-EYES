import { NextRequest, NextResponse } from 'next/server';
import { parseMoons } from '@/lib/minor';
import { WORLDS } from '@/lib/worlds';

export const maxDuration = 30;
const WEEK = 604800;

/** All the small moons of a planet, from the tables of NASA/JPL Solar System Dynamics. New discoveries appear by themselves. */
export async function GET(req: NextRequest) {
    const at = req.nextUrl.searchParams.get('at') ?? '', w = WORLDS[at];
    if (!w || !['mars', 'jupiter', 'saturn', 'uranus', 'neptune'].includes(at)) return NextResponse.json({ error: 'unknown' }, { status: 404 });
    try {
        const get = async (p: string) => { const r = await fetch(`https://ssd.jpl.nasa.gov/sats/${p}/`, { next: { revalidate: WEEK }, signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.text(); };
        const [elem, phys] = await Promise.all([get('elem'), get('phys_par').catch(() => '')]);
        const moons = parseMoons(elem, phys, at[0].toUpperCase() + at.slice(1), new Set(w.list.map(o => o.id)));
        if (!moons.length && at !== 'mars') throw new Error('no rows');
        return NextResponse.json({ source: 'NASA/JPL SSD', moons }, { headers: { 'Cache-Control': `public, s-maxage=${WEEK}, stale-while-revalidate=${WEEK * 4}` } });
    } catch (e) { console.error('moons', at, String(e)); return NextResponse.json({ error: 'unavailable' }, { status: 502, headers: { 'Cache-Control': 'no-store' } }); }
}
