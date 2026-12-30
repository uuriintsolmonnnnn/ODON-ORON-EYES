import type { Lang } from './store';

const KEY = 'ooe-lang';
const isLang = (v: string | null): v is Lang => v === 'mn' || v === 'en';

/**
 * Which language to open in:
 * 1. a link that says so (?lang=en or ?lang=mn), 2. what this visitor chose before,
 * 3. Mongolian for Mongolian browsers and anyone in Mongolia, 4. English for everyone else.
 */
export function openingLang(query: URLSearchParams): Lang {
    const asked = query.get('lang');
    if (isLang(asked)) { rememberLang(asked); return asked; }
    try {
        const saved = window.localStorage.getItem(KEY);
        if (isLang(saved)) return saved;
    } catch { /* storage is blocked */ }
    // Many phones in Mongolia are set to English, so the time zone counts too
    const langs = navigator.languages?.length ? navigator.languages : [navigator.language ?? ''];
    if (langs.some(l => /^mn\b/i.test(l))) return 'mn';
    let zone = '';
    try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? ''; } catch { /* very old browser */ }
    return /^Asia\/(Ulaanbaatar|Ulan_Bator|Hovd|Choibalsan)$/.test(zone) ? 'mn' : 'en';
}

/** Remember a choice made with the EN / MN button */
export function rememberLang(lang: Lang) {
    try { window.localStorage.setItem(KEY, lang); } catch { /* storage is blocked */ }
}
