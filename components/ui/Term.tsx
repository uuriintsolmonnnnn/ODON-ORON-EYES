"use client";

import { useState } from 'react';
import { useAppStore } from '@/lib/store';
import { getTerm, kid } from '@/lib/glossary';

/**
 * A science term from the glossary, shown in the current language with a dotted
 * underline. Clicking it opens the short kid-friendly explanation.
 */
export function Term({ id, children, className = '', align = 'left' }: { id: string; children?: React.ReactNode; className?: string; align?: 'left' | 'right' }) {
    const lang = useAppStore(s => s.lang);
    const [open, setOpen] = useState(false);
    const t = getTerm(id);
    if (!t) return <span className={className}>{children ?? id}</span>;
    const other = lang === 'mn' ? t.en : t.mn;
    return (
        <span className="relative inline-block">
            <button type="button" onClick={() => setOpen(o => !o)} onBlur={() => setOpen(false)}
                className={`underline decoration-dotted decoration-white/40 underline-offset-[3px] hover:decoration-white cursor-help ${className}`}>
                {children ?? t[lang]}
            </button>
            {open && (
                <span role="tooltip"
                    className={`absolute ${align === 'right' ? 'right-0' : 'left-0'} top-full mt-1 z-50 w-56 rounded-xl border border-white/15 bg-black/90 backdrop-blur-xl p-3 text-left normal-case tracking-normal font-sans shadow-2xl font-normal`}>
                    <span className="block text-[13px] font-bold text-white">{t[lang]} <span className="font-normal text-white/40">· {other}</span></span>
                    <span className="block mt-1 text-[12px] font-normal leading-snug text-white/75">{kid(id, lang)}</span>
                    <a href={`/glossary#${id}`} onMouseDown={e => e.preventDefault()} className="block mt-2 text-[11px] text-blue-300 underline">
                        {lang === 'mn' ? 'Нэр томьёоны сан' : 'Glossary'}
                    </a>
                </span>
            )}
        </span>
    );
}
