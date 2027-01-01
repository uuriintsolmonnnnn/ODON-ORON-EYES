/**
 * When to lower or raise the picture's sharpness.
 * Measured against what the screen itself can show: many laptops draw only 30 frames a second
 * to save battery, and that must not be mistaken for a slow device.
 */
export function frameBounds(refreshRate: number): [number, number] {
    return [Math.min(45, Math.max(26, refreshRate * 0.72)), Math.min(58, Math.max(29, refreshRate * 0.9))];
}
