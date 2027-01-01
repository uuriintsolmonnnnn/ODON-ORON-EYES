import { create } from 'zustand';

/**
 * Getting ready behind the dark opening, one thing after another.
 * map: the solar system has its pictures and has drawn a few calm frames. close: the close view too.
 * curtain: a moment of darkness that covers a change of scene.
 */
export const useBoot = create<{ map: boolean; close: boolean; curtain: boolean }>(() => ({ map: false, close: false, curtain: false }));

/** Darkness, then the change, then light again once the new picture stands */
export function behindCurtain(change: () => void) {
    useBoot.setState({ curtain: true });
    setTimeout(() => {
        change();
        let n = 0, last = performance.now(), calm = 0; const begun = last;
        const wait = (now: number) => {
            n++; calm = now - last < 50 ? calm + 1 : 0; last = now;                 // wait for a few quick frames in a row
            if ((n > 5 && calm >= 4) || now - begun > 1500) useBoot.setState({ curtain: false }); else requestAnimationFrame(wait);
        };
        requestAnimationFrame(wait);
    }, 460);
}
