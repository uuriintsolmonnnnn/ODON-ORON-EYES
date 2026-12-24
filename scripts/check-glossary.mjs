#!/usr/bin/env node
/**
 * Checks content/glossary.json and makes sure the site never uses a Mongolian
 * form we decided against (mn_alt, e.g. "гариг" instead of "гараг").
 *   npm run check:glossary
 * Exits 1 on errors (bad entry, avoided form on a live page). Drafts only warn.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(import.meta.url), '../..');
const g = JSON.parse(readFileSync(join(root, 'content/glossary.json'), 'utf8'));
const errors = [], warnings = [];

const REQUIRED = ['id', 'category', 'en', 'mn', 'kid_en', 'kid_mn', 'source_url', 'status'];
const CATS = new Set(['body', 'space', 'physics', 'unit', 'sky', 'explore']);
const seen = new Set();
for (const t of g.terms) {
    for (const k of REQUIRED) if (!t[k]) errors.push(`${t.id ?? '?'}: missing ${k}`);
    if (seen.has(t.id)) errors.push(`${t.id}: duplicate id`);
    seen.add(t.id);
    if (!CATS.has(t.category)) errors.push(`${t.id}: unknown category ${t.category}`);
    if (!['draft', 'reviewed'].includes(t.status)) errors.push(`${t.id}: status must be draft or reviewed`);
    if (t.status === 'reviewed' && !t.reviewer) errors.push(`${t.id}: reviewed entries need a reviewer`);
    if (!/^https:\/\//.test(t.source_url ?? '')) errors.push(`${t.id}: source_url must be https`);
}

// Avoided Mongolian forms, matched as word starts so "гариг" also catches "гаригууд".
const avoid = g.terms.flatMap(t => (t.mn_alt ?? []).map(a => ({ a, use: t.mn })));
const files = (dir, exts) => readdirSync(dir).flatMap(f => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return files(p, exts);
    return exts.some(e => p.endsWith(e)) ? [p] : [];
});
const scan = (paths, bucket) => {
    for (const p of paths) {
        const text = readFileSync(p, 'utf8');
        for (const { a, use } of avoid) {
            const re = new RegExp(`(^|[^а-яөүё])${a}`, 'giu');
            if (re.test(text)) bucket.push(`${relative(root, p)}: uses "${a}", write "${use}"`);
        }
    }
};
scan([...files(join(root, 'app'), ['.tsx', '.ts']), ...files(join(root, 'components'), ['.tsx', '.ts']),
    ...files(join(root, 'lib'), ['.ts']), join(root, 'content/posts.json')], errors);
scan(files(join(root, 'content/drafts'), ['.json']), warnings);

for (const w of warnings) console.warn('warn  ' + w);
for (const e of errors) console.error('error ' + e);
console.log(`glossary: ${g.terms.length} terms, ${errors.length} errors, ${warnings.length} warnings`);
process.exit(errors.length ? 1 : 0);
