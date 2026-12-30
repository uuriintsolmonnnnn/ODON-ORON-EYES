# ODON ORON EYES

A real-time 3D Solar System in Mongolian and English, made to bring space science to young people in Mongolia.

**Live site:** https://odon-oron-eyes.com · **YouTube:** [The Cosmic Stickman](https://www.youtube.com/@TheCosmicStickman)

![Solar System view](public/stills/overview.jpg)

**Монголоор:** Нарны аймгийг бодит цагийн байрлалаар нь 3D хэлбэрээр үзүүлдэг, монгол, англи хоёр хэлтэй сайт. Гараг бүр дээр бууж, алхаж, тэнгэрт удахгүй болох үзэгдлүүдийг харж болно.

## Хуудсууд

- [odon-oron-eyes.com](https://odon-oron-eyes.com): нарны аймаг, гариг дээр буух
- [/sky](https://odon-oron-eyes.com/sky): Монгол тэнгэр, оддын монгол нэр, домог
- [/satellites](https://odon-oron-eyes.com/satellites): дагуул, хөлгүүдийн бодит байршил, дагуул дээр буух
- [/research](https://odon-oron-eyes.com/research): LY Aurigae судалгаа

## Хаана юу байгаа вэ

| Юу өөрчлөх вэ | Хаана |
|---|---|
| Сайтын монгол, англи үгс | `lib/i18n.ts` |
| Гарагуудын мэдээлэл, хэмжээ, тоо | `lib/data.ts`, `lib/facts.ts` |
| Монгол тэнгэрийн домог, тайлбар | `lib/mongolSky.ts` |
| Хиймэл дагуул | `lib/satellites.ts`, `app/api/satellites/` |
| Судалгааны хуудас | `components/research/` |
| Гаригуудын сарнууд үндсэн дэлгэц дээр | `components/engine/Moons.tsx`, `lib/moonOrbits.ts` |
| Сарнууд дээр буух хэсэг (текст, тоо) | `lib/moonSites.ts` |
| Сансрын хөлгийн хэлбэр | `lib/craft.ts`, `public/models/` |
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

## Data and credits

- Stars: Hipparcos (XHIP, Anderson & Francis 2012) via d3-celestial (BSD-3-Clause)
- Satellites: CelesTrak GP data, propagated with satellite.js (MIT)
- Moon and spacecraft positions: NASA/JPL Horizons
- Spacecraft models (ISS, Hubble, Juno, MRO, LRO, Aqua, Suomi NPP, CubeSat): [NASA 3D Resources](https://github.com/nasa/NASA-3D-Resources), simplified for the web. The other spacecraft are simple shapes built in `lib/craft.ts`. All are drawn far larger than life.
- Moon maps (`public/textures/moons/`, resized): [CelestiaContent](https://github.com/CelestiaProject/CelestiaContent), made from NASA/JPL/USGS spacecraft images
  - Io: ItzImcool, AstroChara, Gerald Eichstädt, Jason Perry, John Rogers (CC BY 4.0)
  - Ganymede, Phobos, Triton: Askaniy Anpilogov, with Björn Jónsson, Brian Swift, Phil Stooke (CC BY 3.0)
  - Titan: Gordan Ugarković, Kevin M. Gill, ShadowDragon777, AstroChara (CC BY 4.0)
  - Miranda, Ariel, Umbriel, Titania, Oberon: ItzImcool, Paul Schenk, Ted Stryk, Phil Stooke (CC BY-SA 4.0; the resized copies keep this licence)
  - Deimos: Phil Stooke, NASA PDS (CC0)
  - Europa: John van Vliet. Callisto: Askaniy after John van Vliet. Mimas, Enceladus, Tethys, Dione, Rhea, Iapetus: after Paul Schenk and Björn Jónsson (part of CelestiaContent)
- Shapes of Phobos and Deimos: Ernst et al. 2023, [doi:10.1186/s40623-023-01814-7](https://doi.org/10.1186/s40623-023-01814-7) (CC BY 4.0), simplified
- Orbits of the small moons (`public/data/moons.json`): from CelestiaContent `minormoons.ssc` (Chris Laurel, Grant Hutchison, Askaniy Anpilogov, SevenSpheres, AstroChara, Pedro J. Garcia; GPL-2.0-or-later), converted with `scripts/small-moons.py`
- Planet facts: NASA NSSDC Planetary Fact Sheets
- Research: ASAS-SN, TESS, Gaia and ZTF public data
- Legends: sources are listed next to each story in `lib/mongolSky.ts`
