#!/usr/bin/env node
/**
 * Fetches real NASA data and caches it as static JSON in content/nasa/.
 * The site reads only these files: no NASA calls happen at runtime.
 *
 *   npm run fetch:nasa                 # uses NASA_API_KEY, else DEMO_KEY
 *   NASA_API_KEY=xxxx npm run fetch:nasa
 *
 * Get a free key at https://api.nasa.gov (DEMO_KEY is limited to ~30 calls/hour, 50/day per IP).
 *
 * Sources
 *  - APOD (Astronomy Picture of the Day): https://api.nasa.gov/planetary/apod
 *  - NASA Image and Video Library (no key): https://images-api.nasa.gov/search
 *
 * If a source fails, the old cache for that source is kept and the script exits 0,
 * so a network problem never breaks the build or the daily GitHub Action.
 *
 * Test overrides: NASA_API_BASE, NASA_IMAGES_BASE, NASA_OUT_DIR, NASA_TODAY (YYYY-MM-DD).
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = process.env.NASA_OUT_DIR ?? path.join(ROOT, 'content', 'nasa');
const API = process.env.NASA_API_BASE ?? 'https://api.nasa.gov';
const IMAGES = process.env.NASA_IMAGES_BASE ?? 'https://images-api.nasa.gov';
const KEY = process.env.NASA_API_KEY || 'DEMO_KEY';
const APOD_DAYS = 8;          // keep about a week of pictures
const PER_PLANET = 8;         // images per body in the gallery

/** Bodies for the image gallery, Mars first. `q` is the search, `keyword` must appear in the result's keywords or title. */
const BODIES = [
    { id: 'mars', q: 'Mars surface', keyword: 'mars' },
    { id: 'jupiter', q: 'Jupiter Juno', keyword: 'jupiter' },
    { id: 'saturn', q: 'Saturn Cassini', keyword: 'saturn' },
    { id: 'moon', q: 'Moon lunar surface', keyword: 'moon' },
    { id: 'venus', q: 'Venus Magellan', keyword: 'venus' },
    { id: 'mercury', q: 'Mercury MESSENGER', keyword: 'mercury' },
    { id: 'uranus', q: 'Uranus planet', keyword: 'uranus' },
    { id: 'neptune', q: 'Neptune Voyager', keyword: 'neptune' },
    { id: 'earth', q: 'Earth Blue Marble', keyword: 'earth' },
    { id: 'sun', q: 'Sun solar dynamics observatory', keyword: 'sun' },
];

const NASA_MEDIA_LICENCE =
    'NASA media is generally not subject to copyright in the United States (NASA Images and Media Usage Guidelines). Keep the credit line.';

const iso = (d) => d.toISOString().slice(0, 10);
const today = () => process.env.NASA_TODAY ?? iso(new Date());
const daysBefore = (ymd, n) => iso(new Date(Date.parse(ymd + 'T00:00:00Z') - n * 86_400_000));
const https = (u) => (typeof u === 'string' ? u.replace(/^http:\/\//, 'https://') : u);
const clip = (s, n) => (s && s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + '…' : s ?? '');

const TIMEOUT_MS = 45_000;    // NASA servers are sometimes slow; never wait forever

async function getJson(url) {
    const res = await fetch(url, {
        headers: { 'User-Agent': 'odon-oron-eyes (educational, static cache)' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url.replace(KEY, '***')}`);
    return res.json();
}

async function readOld(file) {
    try { return JSON.parse(await readFile(path.join(OUT, file), 'utf8')); } catch { return null; }
}

async function save(file, data) {
    await mkdir(OUT, { recursive: true });
    await writeFile(path.join(OUT, file), JSON.stringify(data, null, 2) + '\n');
    console.log(`  saved content/nasa/${file}`);
}

/** apod.gov page for a date, e.g. 2026-12-13 → https://apod.nasa.gov/apod/ap261213.html */
const apodPage = (ymd) => `https://apod.nasa.gov/apod/ap${ymd.slice(2).replaceAll('-', '')}.html`;

async function fetchApod() {
    const end = today();
    const start = daysBefore(end, APOD_DAYS - 1);
    let raw;
    try {
        raw = await getJson(`${API}/planetary/apod?api_key=${KEY}&start_date=${start}&end_date=${end}&thumbs=true`);
    } catch (e) {
        // the date-range query is the slow one; fall back to just today's picture
        console.warn(`  week query failed (${e.message}), trying today only`);
        raw = await getJson(`${API}/planetary/apod?api_key=${KEY}&thumbs=true`);
    }
    const list = (Array.isArray(raw) ? raw : [raw]).filter((x) => x && x.date && x.title);
    const items = list
        .map((x) => {
            const copyright = x.copyright ? x.copyright.replace(/\s+/g, ' ').trim() : null;
            return {
                date: x.date,
                title: x.title,
                explanation: x.explanation ?? '',
                mediaType: x.media_type === 'video' ? 'video' : x.media_type === 'image' ? 'image' : 'other',
                url: https(x.url),
                hdurl: https(x.hdurl) ?? null,
                thumbnailUrl: https(x.thumbnail_url) ?? null,
                copyright,
                licence: copyright
                    ? `© ${copyright}. Shown with credit as published on APOD; not public domain.`
                    : 'Public domain (NASA) unless the APOD page says otherwise.',
                source: apodPage(x.date),
            };
        })
        .sort((a, b) => b.date.localeCompare(a.date));
    if (!items.length) throw new Error('APOD returned no items');
    return {
        source: 'NASA APOD API (api.nasa.gov/planetary/apod)',
        sourceUrl: 'https://apod.nasa.gov/apod/',
        fetchedAt: new Date().toISOString(),
        items,
    };
}

async function fetchBody(body) {
    const url = `${IMAGES}/search?q=${encodeURIComponent(body.q)}&media_type=image&page_size=100`;
    const raw = await getJson(url);
    const out = [];
    const seen = new Set();
    for (const it of raw?.collection?.items ?? []) {
        const d = it.data?.[0];
        const thumb = it.links?.find((l) => l.rel === 'preview' || l.render === 'image')?.href;
        if (!d?.nasa_id || !thumb || seen.has(d.nasa_id)) continue;
        const words = [d.title, ...(d.keywords ?? [])].join(' ').toLowerCase();
        if (!words.includes(body.keyword)) continue;
        // skip artwork, logos, lab/test shots and charts: the gallery is for real images of the body
        if (/(illustration|artist|concept|render|logo|patch|portrait|press conference|briefing|hangout|google\+)/.test(words)) continue;
        const title = d.title.toLowerCase();
        if (/(\btest|laboratory|\blab\b|clean ?room|engineer|technician|device|mock-?up|model|launch|plans|results|magnetometer|pressure|curve|\bgraphs?\b|\bcharts?\b|\bplots?\b|diagram|movie|skylab|spacecraft|vehicle|team)/.test(title)) continue;
        const desc = (d.description ?? '').toLowerCase().slice(0, 400);
        if (/(\bgraph\b|\bchart\b|\bplot\b|this diagram|clean room|testing)/.test(desc)) continue;
        seen.add(d.nasa_id);
        out.push({
            nasaId: d.nasa_id,
            title: d.title,
            description: clip((d.description ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(), 400),
            dateCreated: d.date_created ?? null,
            center: d.center ?? null,
            credit: d.secondary_creator || d.photographer || d.center || 'NASA',
            thumbUrl: https(thumb),
            source: `https://images.nasa.gov/details/${encodeURIComponent(d.nasa_id)}`,
        });
        if (out.length >= PER_PLANET) break;
    }
    if (!out.length) throw new Error(`no usable images for ${body.id}`);
    return out;
}

async function fetchPlanets(old) {
    const bodies = { ...(old?.bodies ?? {}) };
    let ok = 0;
    for (const b of BODIES) {
        try {
            bodies[b.id] = { query: b.q, fetchedAt: new Date().toISOString(), images: await fetchBody(b) };
            ok++;
            console.log(`  ${b.id}: ${bodies[b.id].images.length} images`);
        } catch (e) {
            console.warn(`  ${b.id}: kept old cache (${e.name === 'TimeoutError' ? 'timed out' : e.message})`);
        }
    }
    if (!ok) throw new Error('no body could be fetched');
    return {
        source: 'NASA Image and Video Library (images.nasa.gov)',
        sourceUrl: 'https://images.nasa.gov/',
        licence: NASA_MEDIA_LICENCE,
        fetchedAt: new Date().toISOString(),
        bodies,
    };
}

async function main() {
    console.log(`NASA fetch → ${path.relative(ROOT, OUT) || OUT}${KEY === 'DEMO_KEY' ? ' (DEMO_KEY: get a free key at api.nasa.gov)' : ''}`);
    let failed = 0;

    console.log('APOD');
    try { await save('apod.json', await fetchApod()); }
    catch (e) { failed++; console.warn(`  APOD failed, old cache kept: ${e.message}`); }

    console.log('Planet images');
    try { await save('planet-images.json', await fetchPlanets(await readOld('planet-images.json'))); }
    catch (e) { failed++; console.warn(`  Planet images failed, old cache kept: ${e.message}`); }

    if (failed === 2 && process.env.NASA_STRICT) process.exit(1);
}

main();
