import { NextRequest, NextResponse } from 'next/server';
export const maxDuration = 60;
const H = 'https://ssd.jpl.nasa.gov/api/horizons.api?', C: Record<string, number> = { '5': 599, '6': 699, '7': 799, '8': 899 };
/** Temporary, preview only: one state per moon from Horizons, to build a fixed file */
export async function GET(req: NextRequest) {
    const ids = req.nextUrl.searchParams.get('ids');
    if (!ids) { const r = await fetch(`${H}format=json&COMMAND='MB'`, { next: { revalidate: 86400 } }); return NextResponse.json({ list: (await r.json()).result }); }
    const out: Record<string, number[] | string> = {};
    for (const id of ids.split(',').slice(0, 30)) {
        if (!/^[5-8]\d{2,4}$/.test(id)) continue;
        const q = new URLSearchParams({ format: 'json', COMMAND: `'${id}'`, OBJ_DATA: "'NO'", MAKE_EPHEM: "'YES'", EPHEM_TYPE: "'VECTORS'", CENTER: `'500@${C[id[0]]}'`, START_TIME: "'2026-12-30 09:30'", STOP_TIME: "'2026-12-30 09:31'", STEP_SIZE: "'1'", TIME_TYPE: "'UT'", VEC_TABLE: "'2'", REF_PLANE: "'FRAME'", REF_SYSTEM: "'ICRF'", OUT_UNITS: "'KM-S'", CSV_FORMAT: "'YES'", VEC_LABELS: "'NO'" });
        try { const t = String((await (await fetch(H + q, { next: { revalidate: 86400 } })).json()).result ?? ''), b = t.split('$$SOE')[1]?.split('$$EOE')[0]; out[id] = b ? b.trim().split('\n')[0].split(',').slice(2, 8).map(Number) : t.slice(-160).trim(); } catch (e) { out[id] = String(e); }
    }
    return NextResponse.json(out);
}
