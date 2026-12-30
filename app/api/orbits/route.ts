import { NextRequest, NextResponse } from 'next/server';
import { WORLDS } from '@/lib/worlds';

export const maxDuration = 60;
const WINDOW = 6 * 3_600_000, STEP_MIN = 10;

/**
 * Where moons and spacecraft are around another planet, from NASA/JPL Horizons.
 * Everyone gets the same 6-hour block, so each block is asked for once.
 */
export async function GET(req: NextRequest) {
    const w = WORLDS[req.nextUrl.searchParams.get('at') ?? ''];
    if (!w) return NextResponse.json({ error: 'unknown' }, { status: 404 });
    const start = Math.floor(Date.now() / WINDOW) * WINDOW, iso = (t: number) => new Date(t).toISOString().slice(0, 16).replace('T', ' ');
    const out: Record<string, number[][]> = {};
    // one at a time: Horizons is a shared service
    for (const o of w.list) {
        const q = new URLSearchParams({
            format: 'json', COMMAND: `'${o.id}'`, OBJ_DATA: "'NO'", MAKE_EPHEM: "'YES'", EPHEM_TYPE: "'VECTORS'", CENTER: `'500@${w.naif}'`,
            START_TIME: `'${iso(start)}'`, STOP_TIME: `'${iso(start + WINDOW + 3_600_000)}'`, STEP_SIZE: `'${STEP_MIN} m'`, TIME_TYPE: "'UT'",
            VEC_TABLE: "'2'", REF_PLANE: "'FRAME'", REF_SYSTEM: "'ICRF'", OUT_UNITS: "'KM-S'", CSV_FORMAT: "'YES'", VEC_LABELS: "'NO'",
        });
        try {
            const r = await fetch(`https://ssd.jpl.nasa.gov/api/horizons.api?${q}`, { next: { revalidate: 21600 }, signal: AbortSignal.timeout(12000) });
            if (!r.ok) throw new Error(String(r.status));
            const text = String((await r.json()).result ?? ''), block = text.split('$$SOE')[1]?.split('$$EOE')[0];
            if (!block) throw new Error(text.slice(-300).trim());
            out[o.id] = block.trim().split('\n').map((l, i) => { const c = l.split(','); return [start + i * STEP_MIN * 60_000, ...c.slice(2, 8).map(Number)]; }).filter(s => s.length === 7 && s.every(Number.isFinite));
        } catch (e) { console.error('orbits', w.id, o.id, String(e)); }
    }
    if (!Object.keys(out).length) return NextResponse.json({ error: 'unavailable' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
    const left = Math.max(60, Math.floor((start + WINDOW - Date.now()) / 1000)), all = Object.keys(out).length === w.list.length;
    return NextResponse.json({ source: 'NASA/JPL Horizons', states: out }, { headers: { 'Cache-Control': `public, s-maxage=${all ? left : 300}` } });
}
