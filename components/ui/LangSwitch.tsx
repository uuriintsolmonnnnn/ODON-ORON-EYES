"use client";

import { useEffect } from 'react';
import { useAppStore, LANG_KEY, Lang } from '@/lib/store';

const isLang = (v: unknown): v is Lang => v === 'mn' || v === 'en';

/**
 * Restores the language chosen on any page (localStorage, or ?lang=en in the URL).
 * Mounted once in the root layout, so every page opens in the same language.
 */
export function LangSync() {
    useEffect(() => {
        let saved: string | null = null;
        try {
            saved = new URLSearchParams(window.location.search).get('lang') ?? window.localStorage.getItem(LANG_KEY);
        } catch { /* storage may be blocked */ }
        const { lang, actions } = useAppStore.getState();
        // setLang also saves the choice, so ?lang=en in a shared link sticks on later pages
        actions.setLang(isLang(saved) ? saved : lang);
    }, []);
    return null;
}

/** One-click MN / EN switch, the same on every page. */
export function LangSwitch({ size = 'md' }: { size?: 'sm' | 'md' }) {
    const lang = useAppStore(s => s.lang);
    const setLang = useAppStore(s => s.actions.setLang);
    const pad = size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-3 py-1 text-[11px]';
    return (
        <div role="group" aria-label="Language / Хэл" className="flex rounded-full border border-white/15 bg-black/40 p-0.5 font-bold pointer-events-auto">
            {(['mn', 'en'] as const).map(l => (
                <button key={l} onClick={() => setLang(l)} aria-pressed={lang === l} lang={l}
                    title={l === 'mn' ? 'Монгол хэл' : 'English'}
                    className={`${pad} rounded-full uppercase tracking-widest transition-all ${lang === l ? 'bg-white text-black' : 'text-white/50 hover:text-white'}`}>
                    {l}
                </button>
            ))}
        </div>
    );
}
