"use client";

import { useMemo, useState } from 'react';
import { useAppStore } from '@/lib/store';
import { t } from '@/lib/i18n';
import { GLOSSARY, CATEGORIES, TermCategory } from '@/lib/glossary';
import { SOLAR_SYSTEM_DATA } from '@/lib/data';
import { LangSwitch } from '@/components/ui/LangSwitch';

const norm = (s: string) => s.toLowerCase().normalize('NFKC');

export default function GlossaryPage() {
    const lang = useAppStore(s => s.lang);
    const other = lang === 'mn' ? 'en' : 'mn';
    const [q, setQ] = useState('');
    const [cat, setCat] = useState<TermCategory | 'all'>('all');

    const shown = useMemo(() => {
        const nq = norm(q.trim());
        return GLOSSARY.terms.filter(term =>
            (cat === 'all' || term.category === cat) &&
            (!nq || [term.mn, term.en, term.kid_mn, term.kid_en, ...(term.mn_alt ?? [])].some(x => norm(x).includes(nq))));
    }, [q, cat]);

    const chip = (active: boolean) =>
        `px-3 py-1.5 rounded-full text-[12px] font-semibold border transition-all ${active ? 'bg-white text-black border-white' : 'border-white/15 text-white/70 hover:text-white'}`;

    return (
        <main className="min-h-screen bg-black text-white">
            <header className="sticky top-0 z-10 bg-black/80 backdrop-blur-xl border-b border-white/10">
                <div className="max-w-6xl mx-auto px-5 py-3 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <a href="/" className="text-[12px] text-white/60 hover:text-white">← {t('backTo3d', lang)}</a>
                        <a href="/today" className="text-[12px] text-white/60 hover:text-white hidden sm:inline">{t('nasaTodayShort', lang)}</a>
                    </div>
                    <p className="font-display font-bold tracking-tight hidden sm:block">ODON ORON <span className="text-blue-400">EYES</span></p>
                    <LangSwitch />
                </div>
            </header>

            <div className="max-w-6xl mx-auto px-5 py-8 space-y-6">
                <section className="space-y-2">
                    <h1 className="font-display text-3xl font-bold">{t('glossaryTitle', lang)}</h1>
                    <p className="text-white/60 max-w-2xl">{t('glossaryIntro', lang)}</p>
                </section>

                <div className="space-y-3">
                    <input type="search" value={q} onChange={e => setQ(e.target.value)}
                        placeholder={`${t('search', lang)}… (${lang === 'mn' ? 'гараг, orbit' : 'orbit, гараг'})`}
                        aria-label={t('search', lang)}
                        className="w-full sm:w-96 rounded-full bg-white/5 border border-white/15 px-4 py-2 text-[14px] placeholder:text-white/30 focus:outline-none focus:border-white/40" />
                    <div className="flex flex-wrap gap-2">
                        <button className={chip(cat === 'all')} onClick={() => setCat('all')}>{t('all', lang)}</button>
                        {CATEGORIES.map(c => (
                            <button key={c.id} className={chip(cat === c.id)} onClick={() => setCat(c.id)}>{c[lang]}</button>
                        ))}
                    </div>
                    <p className="text-[11px] text-white/40">{shown.length} {t('termsCount', lang)}</p>
                </div>

                {shown.length === 0 && <p className="text-white/50">{t('noMatch', lang)}</p>}

                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {shown.map(term => {
                        const color = SOLAR_SYSTEM_DATA[term.id]?.color;
                        return (
                            <article key={term.id} id={term.id}
                                className="scroll-mt-24 rounded-2xl border border-white/10 bg-white/[0.03] p-5 flex flex-col gap-2 target:border-blue-400/70 target:bg-blue-500/10">
                                <div className="flex items-start justify-between gap-3">
                                    <div>
                                        <h2 className="font-display text-xl font-bold leading-tight flex items-center gap-2" lang={lang}>
                                            {color && <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: color, boxShadow: `0 0 8px ${color}` }} />}
                                            {term[lang]}
                                        </h2>
                                        <p className="text-[13px] text-white/50" lang={other}>{term[other]}</p>
                                    </div>
                                    {term.status === 'draft' && (
                                        <span className="shrink-0 text-[9px] uppercase tracking-wider text-amber-300/80 border border-amber-300/30 rounded-full px-2 py-0.5">{t('draftBadge', lang)}</span>
                                    )}
                                </div>
                                <p className="text-[14px] leading-relaxed text-white/80" lang={lang}>{lang === 'mn' ? term.kid_mn : term.kid_en}</p>
                                <p className="text-[12px] leading-relaxed text-white/40" lang={other}>{lang === 'mn' ? term.kid_en : term.kid_mn}</p>
                                {term.mn_alt?.length ? (
                                    <p className="text-[11px] text-white/40">{t('notUsed', lang)}: <s>{term.mn_alt.join(', ')}</s></p>
                                ) : null}
                                <a href={term.source_url} target="_blank" rel="noreferrer" className="mt-auto text-[11px] text-white/35 underline hover:text-white">
                                    {t('source', lang)}: {term.source_url.replace('https://', '').replace(/\/$/, '')}
                                </a>
                            </article>
                        );
                    })}
                </div>

                <footer className="text-[11px] text-white/35 border-t border-white/10 pt-4 space-y-1">
                    <p>{GLOSSARY.about[lang]}</p>
                    <p lang="en">{GLOSSARY.about.reference}</p>
                </footer>
            </div>
        </main>
    );
}
