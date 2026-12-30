# ODON ORON EYES

A real-time 3D Solar System in Mongolian and English, made to bring space science to young people in Mongolia.

**Live site:** https://odon-oron-eyes.com · **YouTube:** [The Cosmic Stickman](https://www.youtube.com/@TheCosmicStickman)

![Solar System view](public/stills/overview.jpg)

**Монголоор:** Нарны аймгийг бодит цагийн байрлалаар нь 3D хэлбэрээр үзүүлдэг, монгол, англи хоёр хэлтэй сайт. Гараг бүр дээр бууж, алхаж, тэнгэрт удахгүй болох үзэгдлүүдийг харж болно.

## Хаана юу байгаа вэ

| Юу өөрчлөх вэ | Хаана |
|---|---|
| Сайтын монгол, англи үгс | `lib/i18n.ts` |
| Гарагуудын мэдээлэл, хэмжээ, тоо | `lib/data.ts` |
| Гараг дээр буух хэсэг | `components/surface/`, `lib/surface.ts` |
| 3D дүрслэл | `components/engine/` |
| Товч, цэс, самбар | `components/ui/` |
| Өнгө, үсгийн ерөнхий загвар | `app/globals.css` |
| Нийтлэгдсэн мэдээ | `content/posts.json` |
| Зөвшөөрөл хүлээж буй ноорог | `content/drafts/` |
| Гарагийн зураг | `public/textures/` |
| Мэдээний зураг | `public/posts/` |

`main` салбарт орсон өөрчлөлт автоматаар odon-oron-eyes.com дээр гарна.

## Run it

```bash
npm install
npm run dev          # http://localhost:3000
```

## What's inside

| Part | Where | What it does |
|---|---|---|
| Ephemeris | `lib/kepler.ts`, `lib/ephemeris.ts` | JPL Keplerian elements (1800–2050) + Moon with perturbations. Opens in **LIVE** real time. |
| 3D engine | `components/engine/*` | True-scale planets, night lights, atmospheres, ring shadows, Milky Way aligned to the real sky, NASA-Eyes camera, **SKY** mode (view from Earth). |
| Landing | `lib/surface.ts`, `components/surface/*` | First-person view on every planet and the Moon: descent, walking, jumping under real gravity. `lib/experience.ts` holds what happens to you there: with a suit, without one, and the fall into the giant planets (with sources). Share links: `/?land=mars&lang=en` (on the ground), `/?trip=mars` (the whole flight). |
| Sky events | `lib/events.ts` | Moon phases, supermoons, oppositions, elongations, conjunctions, seasons, eclipses (candidates), meteor showers + when/where to look from Ulaanbaatar. |
| Feed | `components/ui/SkyFeed.tsx` | "Тэнгэрийн мэдээ": Upcoming (auto), Stories (`content/posts.json`), Tonight. |
| Post images | `app/capture/page.tsx` | Renders a 1080×1350 social image of any scene. |

## Post pipeline (drafts → approval → publish)

1. **Find candidates** — `npx tsx scripts/sky-candidates.ts 21 6` (next 21 days, score ≥ 6; skips events already drafted/published).
2. **Write a draft** — `content/drafts/<id>.json` (facts verified against at least one authoritative source; see existing drafts for the shape: `title`, `body`, `scene`, `capture`, `captions.instagram`, `captions.youtube`, `sources`).
3. **Render images** — with `npm run dev` running: `node scripts/render-post.mjs content/drafts/<id>.json` (needs Google Chrome; `--chrome=/path` to override) → `public/posts/<id>-mn.png`, `-en.png`.
4. **Approve** — nothing goes public without the owner's explicit OK.
5. **Publish to the site** — `node scripts/publish-post.mjs <id>` (adds it to `content/posts.json`; the draft is kept, marked `published`).
6. **Social** — post the image + `captions.instagram` on Instagram and `captions.youtube` on the YouTube Community tab.

## Folders

| Folder | Contents |
|---|---|
| `app/` | Pages and global styles |
| `components/` | `engine/` 3D scene, `surface/` landing on planets, `ui/` panels and menus |
| `lib/` | Orbit math, sky events, translations, shared state |
| `content/` | Published posts and drafts waiting for approval |
| `public/` | Planet textures, still images, post images |
| `scripts/` | Command-line tools for the post pipeline |
