/**
 * Planet pictures. Each one is unpacked away from the main thread, set up once and then only handed over:
 * before this every picture was sent to the graphics chip three times while the page stood still.
 */
import { CubeTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, SRGBColorSpace, Texture, WebGLRenderer } from 'three';

// Pictures become available one after another, never all in the same frame
let turn: Promise<void> = Promise.resolve();
const inTurn = () => (turn = turn.then(() => new Promise<void>(r => setTimeout(r, 16))));

interface Slot { p: Promise<Texture>; t?: Texture; e?: unknown }
const slots = new Map<string, Slot>();
const keyOf = (url: string, width?: number, raw?: boolean) => `${url}@${width ?? ''}${raw ? 'raw' : ''}`;

async function open(url: string, width?: number, raw?: boolean): Promise<Texture> {
    const t = new Texture(); t.colorSpace = raw ? NoColorSpace : SRGBColorSpace; t.anisotropy = 8; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter;
    try {
        const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`);
        t.image = await createImageBitmap(await r.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(width ? { resizeWidth: width, resizeHeight: width / 2, resizeQuality: 'high' as const } : {}) });
        t.flipY = false;
    } catch {
        const img = new Image(); img.src = url; await img.decode(); t.image = img;          // older browsers
    }
    await inTurn();
    t.needsUpdate = true;
    return t;
}

let sky: Promise<CubeTexture> | null = null;
/** The photographed Milky Way */
export function loadSky(): Promise<CubeTexture> {
    return sky ??= (async () => {
        const faces = await Promise.all(['px', 'nx', 'py', 'ny', 'pz', 'nz'].map(async k => {
            const url = `/textures/milkyway/${k}.jpg`;
            try { const r = await fetch(url); return await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { const i = new Image(); i.src = url; await i.decode(); return i; }
        }));
        await inTurn();
        const t = new CubeTexture(faces as unknown as HTMLImageElement[]); t.colorSpace = SRGBColorSpace; t.needsUpdate = true; return t;
    })();
}

/** `raw`: for shaders that turn the colours into light themselves */
export function loadTex(url: string, width?: number, raw?: boolean): Promise<Texture> {
    const key = keyOf(url, width, raw), old = slots.get(key); if (old) return old.p;
    const s: Slot = { p: open(url, width, raw) }; slots.set(key, s);
    s.p.then(t => { s.t = t; }, e => { s.e = e; });
    return s.p;
}
/** Suspends until the pictures are there */
export function useTex(urls: (string | [string, number])[], raw?: boolean): Texture[] {
    const list = urls.map(u => { const [url, w] = typeof u === 'string' ? [u, undefined] : u; void loadTex(url, w, raw).catch(() => { /* thrown below */ }); return slots.get(keyOf(url, w, raw))!; });
    const bad = list.find(s => s.e); if (bad) throw bad.e;
    if (list.some(s => !s.t)) throw Promise.all(list.map(s => s.p));
    return list.map(s => s.t!);
}

const pause = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
/** Hands pictures to the graphics chip ahead of time, one by one, while nothing else is going on */
export async function prime(gl: WebGLRenderer, urls: (string | [string, number])[], busy: () => boolean, rest = 90) {
    for (const u of urls) {
        const [url, w] = typeof u === 'string' ? [u, undefined] : u, t = await loadTex(url, w).catch(() => null);
        while (busy()) await pause(200);
        if (t) gl.initTexture(t);
        await pause(rest);
    }
}
/** The size at which a planet's picture is used outside a landing */
export const mapOf = (url: string): string | [string, number] => (/\/(jupiter|moon)\.jpg$/.test(url) ? [url, 2048] : url);
