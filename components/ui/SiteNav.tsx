"use client";

import React, { ReactNode, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { Lang, useAppStore } from '@/lib/store';
import { openingLang, rememberLang } from '@/lib/lang';
import { Mark } from './Mark';

export const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]';
const quiet = `text-[15px] text-white/75 hover:text-white transition-colors duration-300 ${focusRing}`;

export const PAGES = [
    { href: '/?explore', name: { mn: 'Гаригууд', en: 'Planets' }, line: { mn: 'Гариг, сарнууд нь яг одоо', en: 'Planets and their moons right now' } },
    { href: '/satellites', name: { mn: 'Сарнууд, хиймэл дагуул', en: 'Moons & satellites' }, line: { mn: 'Яг одоо хаана байгааг харж, сар дээр буух', en: 'See where they are now, and land on moons' } },
    { href: '/sky', name: { mn: 'Монгол тэнгэр', en: 'Mongolian sky' }, line: { mn: 'Оддын монгол нэр, домог', en: 'Star names and legends of the steppe' } },
    { href: '/research', name: { mn: 'Судалгаа', en: 'Research' }, line: { mn: 'Хуурамч хувьсах одны мөрөөр', en: 'On the trail of a false variable star' } },
];

/** Links to the other pages: in a row where there is room, behind a menu button where there is not */
export function MenuLinks({ lang, here }: { lang: Lang; here?: string }) {
    const [open, setOpen] = useState(false);
    const box = useRef<HTMLDivElement>(null), home = usePathname() === '/';
    // already on the main screen: just open the planets
    const click = (href: string) => (e: React.MouseEvent) => { setOpen(false); if (home && href.startsWith('/?')) { e.preventDefault(); const { intro, actions } = useAppStore.getState(); if (intro) actions.endIntro(); else actions.selectObject(null); } };
    useEffect(() => {
        if (!open) return;
        const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
        const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
        window.addEventListener('pointerdown', away); window.addEventListener('keydown', esc);
        return () => { window.removeEventListener('pointerdown', away); window.removeEventListener('keydown', esc); };
    }, [open]);
    return (
        <>
            <nav className="hidden min-[1180px]:flex items-center gap-7" aria-label={lang === 'mn' ? 'Хуудсууд' : 'Pages'}>
                {PAGES.map(p => <Link key={p.href} href={p.href} onClick={click(p.href)} aria-current={here === p.href ? 'page' : undefined} className={`h-11 flex items-center ${quiet} ${here === p.href ? '!text-white underline decoration-[var(--accent)] decoration-2 underline-offset-8' : ''}`}>{p.name[lang]}</Link>)}
            </nav>
            <div ref={box} className="min-[1180px]:hidden order-last">
                <button onClick={() => setOpen(!open)} aria-expanded={open} aria-label={lang === 'mn' ? 'Цэс' : 'Menu'} className={`-mr-2 w-11 h-11 flex items-center justify-center text-white/85 ${focusRing}`}>{open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}</button>
                {open && (
                    <nav className="ui-in fixed inset-x-5 top-16 z-50 rounded-2xl bg-[#0c0e12] border border-white/10 p-2 sm:left-auto sm:w-80">
                        {PAGES.map(p => (
                            <Link key={p.href} href={p.href} onClick={click(p.href)} aria-current={here === p.href ? 'page' : undefined} className="block rounded-xl px-4 py-3 hover:bg-white/[0.06]">
                                <span className="block text-[17px] text-white">{p.name[lang]}</span>
                                <span className="block text-[14px] text-white/65">{p.line[lang]}</span>
                            </Link>
                        ))}
                    </nav>
                )}
            </div>
        </>
    );
}

export function useLang(): [Lang, () => void, boolean] {
    const [lang, setLang] = useState<Lang>('mn');
    const [ready, setReady] = useState(false);
    useEffect(() => { setLang(openingLang(new URLSearchParams(window.location.search))); setReady(true); }, []);
    useEffect(() => { if (ready) document.documentElement.lang = lang; }, [lang, ready]);
    return [lang, () => { const l = lang === 'mn' ? 'en' : 'mn'; setLang(l); rememberLang(l); }, ready];
}

/** The header the extra pages share with the main screen */
export function SiteHeader({ lang, toggle, here, children }: { lang: Lang; toggle: () => void; here: string; children?: ReactNode }) {
    return (
        <header className="relative z-20 flex items-center justify-between gap-4 px-5 md:px-12 pt-4 md:pt-7 pointer-events-none">
            <Link href="/?explore" className={`pointer-events-auto flex items-center gap-3 text-white rounded ${focusRing}`}>
                <Mark />
                <span className="font-title text-[15px] font-medium leading-none hidden min-[430px]:inline">Odon Oron Eyes</span>
            </Link>
            <div className="pointer-events-auto flex items-center gap-5 md:gap-8">
                <MenuLinks lang={lang} here={here} />
                {children}
                <button onClick={toggle} className={`h-11 ${quiet}`} aria-label={lang === 'mn' ? 'Switch to English' : 'Монгол хэл рүү шилжих'}>{lang === 'mn' ? 'EN' : 'MN'}</button>
            </div>
        </header>
    );
}
