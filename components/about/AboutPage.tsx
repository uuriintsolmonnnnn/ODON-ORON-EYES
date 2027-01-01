"use client";

import { CSSProperties, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { focusRing, SiteHeader, useLang } from '@/components/ui/SiteNav';
import { CONTACT } from '@/lib/contact';

const T = {
    lead: { mn: 'Сансрыг монгол хэлээр, өөрөө мэдэрч судлах газар.', en: 'A place to step into space, in Mongolian and in English.' },
    why: { mn: 'Энд гаригуудыг яг одоо байгаа байранд нь харж, дээр нь бууж, тэнгэрийн оддыг монгол нэрээр нь таньж болно. Тоо баримтыг NASA, JPL болон нийтлэгдсэн судалгаанаас авсан. Эрдэмтэд өөрсдөө эргэлздэг зүйл дээр бид ч бас “магадгүй” гэж бичдэг.', en: 'See the planets where they are right now, land on them, and learn the sky by its Mongolian names. The facts and figures come from NASA, JPL or published research. Where scientists are unsure, we say “maybe” too.' },
    made: { mn: 'Бүтээсэн', en: 'Made by' }, write: { mn: 'Бичих', en: 'Write' }, call: { mn: 'Залгах', en: 'Call' }, watch: { mn: 'Үзэх', en: 'Watch' },
    copy: { mn: 'Хуулах', en: 'Copy' }, copied: { mn: 'Хуулсан', en: 'Copied' },
    rights: { mn: 'Бүх эрх хуулиар хамгаалагдсан.', en: 'All rights reserved.' },
    scope: { mn: 'Сайтын загвар, код, эх бичвэр, LY Aurigae судалгаа', en: 'Site design, code, original text and the LY Aurigae research' },
    credits: { mn: 'Гариг, сарны зураг болон хөлгийн 3D загварыг NASA, JPL, USGS, ESA, CelestiaContent-оос, хиймэл дагуулын байршлыг CelesTrak, JPL Horizons-оос, оддын мэдээллийг Hipparcos каталогоос авсан. Эдгээр нь эзэмшигчдийнхээ өмч бөгөөд энд ашигласан нь тэд манай сайтыг дэмжиж байна гэсэн үг биш.', en: 'Planet and moon maps and spacecraft models come from NASA, JPL, USGS, ESA and CelestiaContent, satellite positions from CelesTrak and JPL Horizons, and the stars from the Hipparcos catalogue. These belong to their owners, and their use here does not imply endorsement.' },
} as const;

export default function AboutPage() {
    const [lang, toggle, ready] = useLang(), [done, setDone] = useState('');
    if (!ready) return <main className="w-full h-[100dvh] bg-black" />;
    const copy = (v: string) => navigator.clipboard?.writeText(v).then(() => { setDone(v); setTimeout(() => setDone(''), 1800); }).catch(() => { /* the link still works */ });
    const year = new Date().getFullYear(), years = year > CONTACT.since ? `${CONTACT.since}–${year}` : `${CONTACT.since}`;
    const rows = [
        ...(CONTACT.phone ? [{ k: T.call[lang], v: CONTACT.phone, href: `tel:${CONTACT.phone.replace(/[^+\d]/g, '')}`, c: true }] : []),
        { k: T.write[lang], v: CONTACT.email, href: `mailto:${CONTACT.email}`, c: true },
        { k: T.watch[lang], v: 'The Cosmic Stickman', href: CONTACT.youtube, c: false },
    ];
    return (
        <main className="relative w-full h-[100dvh] overflow-y-auto overflow-x-hidden bg-black text-white" style={{ '--accent': '#ffdca0' } as CSSProperties}>
            <div className="fixed inset-0 pointer-events-none"><img src="/stills/sights/about.webp" alt="" className="w-full h-full object-cover" /><div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(0,0,0,.5), rgba(0,0,0,.12) 30%, rgba(0,0,0,.72) 68%, rgba(0,0,0,.94))' }} /></div>
            <div className="relative min-h-full flex flex-col">
                <SiteHeader lang={lang} toggle={toggle} here="/about" />
                <section className="flex-1 flex flex-col justify-end px-5 md:px-12 pt-[20vh] pb-8 md:pb-10">
                    <p className="ui-in text-[20px] md:text-[26px] font-title font-light leading-snug text-white/95 max-w-[34rem] text-balance">{T.lead[lang]}</p>
                    <p className="ui-in mt-4 text-[16px] md:text-[17px] leading-[1.7] text-white/75 max-w-[38rem] text-pretty">{T.why[lang]}</p>

                    <p className="mt-14 md:mt-20 text-[15px] text-white/60">{T.made[lang]}</p>
                    <h1 className="ui-rise carved mt-1 text-[clamp(2.4rem,7.6vw,8.4rem)] !leading-[.98]">{CONTACT.name}</h1>

                    <dl className={`mt-9 md:mt-12 grid gap-x-12 ${rows.length > 2 ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
                        {rows.map(r => (
                            <div key={r.k} className="group border-t border-white/25 pt-4 pb-7">
                                <dt className="text-[14px] text-white/60">{r.k}</dt>
                                <dd className="mt-1 flex items-center justify-between gap-3">
                                    <a href={r.href} {...(r.href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})} className={`min-w-0 text-[17px] lg:text-[20px] font-title font-light text-white hover:text-[var(--accent)] transition-colors duration-300 break-words tabular-nums ${focusRing}`}>{r.v}</a>
                                    {r.c && <button onClick={() => copy(r.v)} aria-label={`${T.copy[lang]}: ${r.v}`} className={`shrink-0 w-10 h-10 -my-2 rounded-full flex items-center justify-center text-white/55 hover:text-white hover:bg-white/10 transition-colors ${focusRing}`}>{done === r.v ? <Check className="w-4 h-4 text-[var(--accent)]" /> : <Copy className="w-4 h-4" />}</button>}
                                </dd>
                            </div>
                        ))}
                    </dl>

                    <footer className="mt-4 flex flex-col md:flex-row md:items-start justify-between gap-5 md:gap-16 text-[13px] leading-relaxed text-white/60">
                        <p className="text-white/85 text-[14px] shrink-0">© {years} {CONTACT.name}. {T.rights[lang]}<span className="block text-[13px] text-white/60">{T.scope[lang]}</span></p>
                        <p className="max-w-[40rem]">{T.credits[lang]}</p>
                    </footer>
                    <p role="status" className="sr-only">{done ? T.copied[lang] : ''}</p>
                </section>
            </div>
        </main>
    );
}
