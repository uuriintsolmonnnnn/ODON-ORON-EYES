/** Can this browser draw 3D at all? Some school and work computers have it switched off. */
export function canDraw3D(): boolean {
    try {
        const canvas = document.createElement('canvas');
        const gl = (canvas.getContext('webgl2') ?? canvas.getContext('webgl')) as WebGLRenderingContext | null;
        if (!gl) return false;
        gl.getExtension('WEBGL_lose_context')?.loseContext();   // free it for the real scene
        return true;
    } catch {
        return false;
    }
}
