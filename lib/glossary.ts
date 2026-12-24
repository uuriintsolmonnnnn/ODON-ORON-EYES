import raw from '../content/glossary.json';
import type { Lang } from './store';

/**
 * Shared science glossary (content/glossary.json).
 * Every page takes planet names and science terms from here, so a term is
 * written the same way everywhere. Check it with `npm run check:glossary`.
 */
export type TermCategory = 'body' | 'space' | 'physics' | 'unit' | 'sky' | 'explore';

export interface Term {
    id: string;
    category: TermCategory;
    en: string;
    mn: string;
    /** Mongolian spellings we deliberately do NOT use (see planet in the JSON) */
    mn_alt?: string[];
    short_en?: string;
    short_mn?: string;
    kid_en: string;
    kid_mn: string;
    source_url: string;
    status: 'draft' | 'reviewed';
    reviewer: string | null;
}

export const GLOSSARY = raw as unknown as { about: { mn: string; en: string; reference: string }; terms: Term[] };

const BY_ID: Record<string, Term> = Object.fromEntries(GLOSSARY.terms.map(t => [t.id, t]));

export const CATEGORIES: { id: TermCategory; mn: string; en: string }[] = [
    { id: 'body', mn: 'Нарны аймгийн биетүүд', en: 'Solar System bodies' },
    { id: 'space', mn: 'Сансар огторгуй', en: 'Space' },
    { id: 'physics', mn: 'Шинж чанар', en: 'Properties' },
    { id: 'unit', mn: 'Хэмжих нэгж', en: 'Units' },
    { id: 'sky', mn: 'Тэнгэрийн үзэгдэл', en: 'Sky events' },
    { id: 'explore', mn: 'Судалгаа', en: 'Exploration' },
];

export function getTerm(id: string): Term | undefined {
    return BY_ID[id];
}

/** The term in the chosen language; falls back to the id so a typo is visible, never a crash. */
export function term(id: string, lang: Lang): string {
    const t = BY_ID[id];
    return t ? t[lang] : id;
}

/** Short form for units (AU / о.н.), else the full term. */
export function termShort(id: string, lang: Lang): string {
    const t = BY_ID[id];
    if (!t) return id;
    return (lang === 'mn' ? t.short_mn : t.short_en) ?? t[lang];
}

export function kid(id: string, lang: Lang): string {
    const t = BY_ID[id];
    return t ? (lang === 'mn' ? t.kid_mn : t.kid_en) : '';
}

/** Bilingual names of the Sun, planets and the Moon, keyed by body id. */
export const BODY_NAMES: Record<string, { mn: string; en: string }> = Object.fromEntries(
    GLOSSARY.terms.filter(t => t.category === 'body').map(t => [t.id, { mn: t.mn, en: t.en }]),
);
