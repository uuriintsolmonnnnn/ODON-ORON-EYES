import { PerspectiveCamera, Vector3 } from 'three';

const v = new Vector3();
/** Would a name land on the menu, the text or the row of planets? Then it is better left out. */
export function overWords(p: Vector3, cam: PerspectiveCamera, size: { width: number; height: number }, chosen: string | null) {
    v.copy(p).project(cam);
    const x = (v.x + 1) / 2 * size.width, y = (1 - v.y) / 2 * size.height, wide = size.width >= 768;
    return y < 76 || y > size.height - (wide ? 124 : 96) || (wide ? x < (chosen ? 520 : 470) && x > -40 && y > size.height * 0.16 && y < size.height * 0.84 : !!chosen && y > size.height * 0.46);
}
