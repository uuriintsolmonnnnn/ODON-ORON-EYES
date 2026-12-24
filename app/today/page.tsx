"use client";

import { useState } from 'react';
import { useAppStore } from '@/lib/store';
import { t } from '@/lib/i18n';
import { NAMES } from '@/lib/events';
import { SOLAR_SYSTEM_DATA } from '@/lib/data';
import { LangSwitch } from '@/components/ui/LangSwitch';
import { APOD, PLANET_IMAGES, apodPicture, ApodItem } from '@/lib/nasa';

/** Mars first: it is the first planet page on the roadmap. */
const GALLERY_ORDER = ['mars', 'moon', 'jupiter', 'saturn', 'venus', 'mercury', 'earth', 'uranus', 'neptune', 'sun'];

function fmtDate(ymd: string, lang: 'mn' | 'en') {
    const [y, m, d] = ymd.split('-').map(Number);
    if (lang === 'mn') return `${y} оны ${m}-р сарын ${d}`;
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function SourceLine({ a }: { a: ApodItem }) {
    const lang = useAppStore(s => s.lang);
    return (
        <div className="text-[11px] text-white/45 space-y-0.5">
            <p>{t('credit', lang)}: {a.copyright ?? 'NASA'} · {t('licence', lang)}: {a.licence}</p>
            <p>{t('source', lang)}: <a className="underline hover:text-white" href={a.source} target="_blank" rel="noreferrer">{a.source.replace('https://', '')}</a></p>
        </div>
    );
}

function ApodHero({ a }: { a: ApodItem }) {
    const lang = useAppStore(s => s.lang);
    const pic = apodPicture(a);
    return (
        <article className="grid lg:grid-cols-[3fr_2fr] gap-6 bg-white/[0.03] border border-white/10 rounded-3xl overflow-hidden">
            <div className="bg-black flex items-center justify-center min-h-[280px]">
                {pic
                    ? <img src={pic} alt={a.title} className="w-full h-full max-h-[70vh] object-contain" />
                    : <a href={a.url} target="_blank" rel="noreferrer" className="text-white/70 underline">{t('watchVideo', lang)}</a>}
            </div>
            <div className="p-6 lg:pl-0 flex flex-col gap-4">
                <p className="text-[11px] uppercase tracking-[0.2em] text-blue-300">{fmtDate(a.date, lang)}</p>
                <h2 className="font-display text-2xl font-bold leading-tight">{a.title}</h2>
                <div>
                    <p className="text-[11px] uppercase tracking-[0.15em] text-white/40 mb-1">{t('explanationEn', lang)}</p>
                    <p className="text-[14px] leading-relaxed text-white/80" lang="en">{a.explanation}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    {a.hdurl && <a href={a.hdurl} target="_blank" rel="noreferrer" className="px-3 py-1.5 rounded-full bg-white text-black text-[12px] font-bold">{t('openHd', lang)}</a>}
                    {a.mediaType === 'video' && <a href={a.url} target="_blank" rel="noreferrer" className="px-3 py-1.5 rounded-full bg-white text-black text-[12px] font-bold">{t('watchVideo', lang)}</a>}
                </div>
                <SourceLine a={a} />
            </div>
        </article>
    );
}

export default function TodayPage() {
    const lang = useAppStore(s => s.lang);
    const [body, setBody] = useState('mars');
    const [latest, ...earlier] = APOD.items;
    const bodies = GALLERY_ORDER.filter(id => PLANET_IMAGES.bodies[id]?.images.length);
    const gallery = PLANET_IMAGES.bodies[body]?.images ?? [];
    const empty = !latest && bodies.length === 0;

    return (
        <main className="min-h-screen bg-black text-white">
            <header className="sticky top-0 z-10 bg-black/80 backdrop-blur-xl border-b border-white/10">
                <div className="max-w-6xl mx-auto px-5 py-3 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <a href="/" className="text-[12px] text-white/60 hover:text-white">← {t('backTo3d', lang)}</a>
                        <a href="/glossary" className="text-[12px] text-white/60 hover:text-white hidden sm:inline">{t('glossary', lang)}</a>
                    </div>
                    <p className="font-display font-bold tracking-tight hidden sm:block">ODON ORON <span className="text-blue-400">EYES</span></p>
                    <LangSwitch />
                </div>
            </header>

            <div className="max-w-6xl mx-auto px-5 py-8 space-y-12">
                <section className="space-y-4">
                    <h1 className="font-display text-3xl font-bold">{t('nasaToday', lang)}</h1>
                    {empty && <p className="text-white/60">{t('noData', lang)}</p>}
                    {!latest && !empty && <p className="text-white/60">{t('apodMissing', lang)}</p>}
                    {latest && <ApodHero a={latest} />}
                </section>

                {earlier.length > 0 && (
                    <section className="space-y-4">
                        <h2 className="font-display text-xl font-bold">{t('earlierDays', lang)}</h2>
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                            {earlier.map(a => {
                                const pic = apodPicture(a);
                                return (
                                    <a key={a.date} href={a.source} target="_blank" rel="noreferrer"
                                        className="group block rounded-2xl overflow-hidden border border-white/10 bg-white/[0.03] hover:border-white/30">
                                        <div className="aspect-square bg-black">
                                            {pic && <img src={pic} alt={a.title} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />}
                                        </div>
                                        <div className="p-3">
                                            <p className="text-[10px] text-white/40">{fmtDate(a.date, lang)}</p>
                                            <p className="text-[13px] font-semibold leading-snug">{a.title}</p>
                                            {a.copyright && <p className="text-[10px] text-white/40 mt-1">© {a.copyright}</p>}
                                        </div>
                                    </a>
                                );
                            })}
                        </div>
                    </section>
                )}

                {bodies.length > 0 && (
                    <section className="space-y-4">
                        <h2 className="font-display text-xl font-bold">{t('planetGallery', lang)}</h2>
                        <div className="flex flex-wrap gap-2">
                            {bodies.map(id => {
                                const c = SOLAR_SYSTEM_DATA[id]?.color ?? '#fff';
                                return (
                                    <button key={id} onClick={() => setBody(id)}
                                        className={`px-3 py-1.5 rounded-full text-[12px] font-semibold border transition-all flex items-center gap-2
                                            ${body === id ? 'bg-white text-black border-white' : 'border-white/15 text-white/70 hover:text-white'}`}>
                                        <span className="w-2 h-2 rounded-full" style={{ background: c }} />
                                        {NAMES[id]?.[lang] ?? id}
                                    </button>
                                );
                            })}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                            {gallery.map(img => (
                                <a key={img.nasaId} href={img.source} target="_blank" rel="noreferrer"
                                    className="group block rounded-2xl overflow-hidden border border-white/10 bg-white/[0.03] hover:border-white/30">
                                    <div className="aspect-[4/3] bg-black">
                                        <img src={img.thumbUrl} alt={img.title} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                                    </div>
                                    <div className="p-3">
                                        <p className="text-[13px] font-semibold leading-snug line-clamp-2">{img.title}</p>
                                        <p className="text-[10px] text-white/40 mt-1">{t('credit', lang)}: {img.credit}{img.dateCreated ? ` · ${img.dateCreated.slice(0, 4)}` : ''}</p>
                                    </div>
                                </a>
                            ))}
                        </div>
                        <p className="text-[11px] text-white/40">
                            {t('source', lang)}: <a className="underline" href={PLANET_IMAGES.sourceUrl} target="_blank" rel="noreferrer">{PLANET_IMAGES.source}</a> · {t('licence', lang)}: {PLANET_IMAGES.licence}
                        </p>
                    </section>
                )}

                <footer className="text-[11px] text-white/35 border-t border-white/10 pt-4">
                    {t('updated', lang)}: {APOD.fetchedAt ? new Date(APOD.fetchedAt).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : '—'}
                </footer>
            </div>
        </main>
    );
}
