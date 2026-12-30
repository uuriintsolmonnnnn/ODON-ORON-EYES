"use client";

import { useEffect, useState } from 'react';
import { useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { SRGBColorSpace, Texture, TextureLoader } from 'three';

const big = new Map<string, Promise<Texture>>();

/** Unpacks a picture away from the main thread, so that motion on the screen does not stop for it */
function unpack(url: string): Promise<Texture> {
    let p = big.get(url);
    if (!p) {
        p = (async () => {
            try {
                const r = await fetch(url); if (!r.ok) throw new Error(String(r.status));
                const t = new Texture(await createImageBitmap(await r.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }) as never);
                t.flipY = false; return t;
            } catch { return new TextureLoader().loadAsync(url); }
        })().then(t => { t.colorSpace = SRGBColorSpace; t.needsUpdate = true; return t; });
        p.catch(() => big.delete(url));
        big.set(url, p);
    }
    return p;
}

/** A light picture at once; the sharp one as soon as it is wanted and ready */
export function useSharpTexture(small: string, full: string, want: boolean): Texture {
    const first = useTexture(small), gl = useThree(s => s.gl), [sharp, setSharp] = useState<Texture | null>(null);
    if (first.colorSpace !== SRGBColorSpace) { first.colorSpace = SRGBColorSpace; first.anisotropy = 8; first.needsUpdate = true; }
    useEffect(() => {
        if (!want || sharp) return;
        let on = true;
        unpack(full).then(t => { if (!on) return; t.anisotropy = gl.capabilities.getMaxAnisotropy(); gl.initTexture(t); setSharp(t); }).catch(() => { /* the light one stays */ });
        return () => { on = false; };
    }, [want, sharp, full, gl]);
    return sharp ?? first;
}
/** /textures/mars.webp → /textures/small/mars.webp */
export const smallOf = (url: string) => url.replace(/\/([^/]+)$/, '/small/$1');

/** Fetch the sharp pictures one by one while nothing else is happening, so none has to pop in later */
export async function readAhead(urls: string[], still: () => boolean) {
    const n = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } };
    if (n.connection?.saveData || /2g/.test(n.connection?.effectiveType ?? '')) return;
    for (const u of urls) { if (!still()) return; await unpack(u).catch(() => null); await new Promise(r => setTimeout(r, 250)); }
}
