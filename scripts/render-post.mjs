/**
 * Renders the social images for a draft by screenshotting /capture.
 *
 *   node scripts/render-post.mjs content/drafts/<id>.json [--base=http://localhost:3000] [--chrome=/path/to/chrome]
 *
 * Needs the dev server running (npm run dev) and Google Chrome installed.
 * Writes public/posts/<id>-mn.png and -en.png and records them in the draft.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(process.argv.slice(3).map(a => a.replace(/^--/, '').split('=')));
const draftPath = process.argv[2];
const draft = JSON.parse(readFileSync(draftPath, 'utf8'));
const base = args.base ?? 'http://localhost:3000';
const W = Number(args.w ?? 1080), H = Number(args.h ?? 1350);

const launchOpts = { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] };
if (args.chrome) launchOpts.executablePath = args.chrome; else launchOpts.channel = 'chrome';
if (args.gpu === '1') launchOpts.args = [];

const browser = await chromium.launch(launchOpts);
mkdirSync(join(root, 'public/posts'), { recursive: true });
draft.image = draft.image ?? {};
try {
    for (const lang of ['mn', 'en']) {
        const c = draft.capture?.[lang];
        if (!c) continue;
        const q = new URLSearchParams({
            lang, w: String(W), h: String(H),
            mode: draft.scene.mode,
            ...(draft.scene.time ? { time: draft.scene.time } : {}),
            ...(draft.scene.focus ? { focus: draft.scene.focus } : {}),
            ...(draft.scene.targets ? { targets: draft.scene.targets.join(',') } : {}),
            ...(draft.scene.surface ? { lat: String(draft.scene.surface.lat), lon: String(draft.scene.surface.lon) } : {}),
            ...(draft.scene.fov ? { fov: String(draft.scene.fov) } : {}),
            kicker: c.kicker ?? '', title: c.title ?? '', sub: c.sub ?? '', meta: c.meta ?? '',
        });
        const page = await browser.newPage({ viewport: { width: W, height: H } });
        await page.goto(`${base}/capture?${q}`, { timeout: 180_000 });
        await page.waitForSelector('body[data-ready="1"]', { timeout: 180_000 });
        const out = `public/posts/${draft.id}-${lang}.png`;
        await page.screenshot({ path: join(root, out) });
        draft.image[lang] = '/' + out.replace(/^public\//, '');
        console.log('wrote', out);
        await page.close();
    }
} finally {
    await browser.close();
}
writeFileSync(draftPath, JSON.stringify(draft, null, 2) + '\n');
