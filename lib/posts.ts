import raw from '@/content/posts.json';
import type { Scene } from './scenes';

export interface Bi { mn: string; en: string }

/**
 * A published story. Drafts live in content/drafts/<id>.json with the same
 * shape (plus `status`), and are moved into content/posts.json on approval
 * (scripts/publish-post.mjs).
 */
export interface Post {
    id: string;
    publishedAt: string;          // ISO
    eventId?: string;             // the SkyEvent it is about, if any
    eventUtc?: string;
    title: Bi;
    body: Bi;                     // short caption (plain text, \n allowed)
    scene: Scene;                 // the 3D view to show
    image?: Partial<Record<'mn' | 'en', string>>; // /posts/<id>-mn.png
    tags?: string[];
    /** Link to a related Cosmic Stickman video */
    video?: { title: string; url: string };
    sources?: { title: string; url: string }[];
}

export const STICKMAN_CHANNEL = 'https://www.youtube.com/@TheCosmicStickman';

export const POSTS: Post[] = (raw as Post[]).slice().sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
