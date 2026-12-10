/**
 * Lists upcoming sky events worth a post, with everything needed to draft one.
 *
 *   npx tsx scripts/sky-candidates.ts [days=21] [minScore=6]
 *
 * Skips events that already have a draft (content/drafts) or a published post
 * (content/posts.json). Output: JSON on stdout.
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { findEvents, NAMES } from '../lib/events';
import { sceneForEvent } from '../lib/scenes';
import { fmtLocalDate } from '../lib/i18n';

const days = Number(process.argv[2] ?? 21);
const minScore = Number(process.argv[3] ?? 6);
const root = join(__dirname, '..');

const taken = new Set<string>();
const drafts = join(root, 'content/drafts');
if (existsSync(drafts)) {
    for (const f of readdirSync(drafts).filter(f => f.endsWith('.json'))) {
        const d = JSON.parse(readFileSync(join(drafts, f), 'utf8'));
        if (d.eventId) taken.add(d.eventId);
    }
}
for (const p of JSON.parse(readFileSync(join(root, 'content/posts.json'), 'utf8'))) if (p.eventId) taken.add(p.eventId);

const now = Date.now();
const events = findEvents(now - 6 * 3_600_000, now + days * 86_400_000)
    .filter(e => e.score >= minScore && !taken.has(e.id))
    .sort((a, b) => b.score - a.score || a.days - b.days);

console.log(JSON.stringify(events.map(e => ({
    eventId: e.id,
    type: e.type,
    score: e.score,
    utc: e.utc,
    localDate: { mn: fmtLocalDate(e.utc, 'mn', true), en: fmtLocalDate(e.utc, 'en', true) },
    bodies: e.bodies.map(b => ({ id: b, ...NAMES[b] })),
    title: e.title,
    summary: e.summary,
    data: e.data,
    visibility: e.visibility,
    verify: !!e.verify,
    scene: sceneForEvent(e),
})), null, 2));
