/**
 * Moves an approved draft onto the website (content/posts.json).
 *
 *   node scripts/publish-post.mjs <draft-id>
 *
 * Only run this after the post has been approved. The draft file is kept,
 * marked "published", so the history stays visible.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const id = process.argv[2];
const draftPath = join(root, 'content/drafts', `${id}.json`);
const draft = JSON.parse(readFileSync(draftPath, 'utf8'));
const postsPath = join(root, 'content/posts.json');
const posts = JSON.parse(readFileSync(postsPath, 'utf8')).filter(p => p.id !== id);

const { capture, captions, status, ...post } = draft;
post.publishedAt = new Date().toISOString();
posts.push(post);
writeFileSync(postsPath, JSON.stringify(posts, null, 2) + '\n');

draft.status = 'published';
draft.publishedAt = post.publishedAt;
writeFileSync(draftPath, JSON.stringify(draft, null, 2) + '\n');
console.log(`published ${id} → content/posts.json (${posts.length} posts)`);
