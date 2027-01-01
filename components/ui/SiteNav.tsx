"use client";

import { ReactNode, useEffect, useRef, useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { Lang } from '@/lib/store';
import { openingLang, rememberLang } from '@/lib/lang';
import { Mark } from './Mark';

export const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]';
const quiet = `text-[15px] text-white/75 hover:text-white transition-colors duration-300 ${focusRing}`;

export const PAGES = [
    { href: '/?explore', name: { mn: 'Гаригууд', en: 'Planets' }, line: { mn: 'Нарны аймгаар аялж, гариг, сар дээр буух', en: 'Fly through the Solar System, land on planets and moons' } },
    { href: '/research', name: { mn: 'Судалгаа', en: 'Research' }, line: { mn: 'Хуурамч хувьсах одны мөрөөр', en: 'On the trail of a false variable star' } },
    { href: '/about', name: { mn: 'Тухай', en: 'About' }, line: { mn: 'Хэн, яагаад бүтээв, холбоо барих', en: 'Who made this, why, and how to get in touch' } },
];

/** The name of the site, the same everywhere: its first letter is the ringed planet */
export const Name = ({ fine }: { fine?: boolean }) => <><span className="planet-o"><Mark className="" fine={fine} /></span>don Oron Eyes</>;
export const Brand = () => <span role="img" aria-label="Odon Oron Eyes" className="brand leading-none whitespace-nowrap text-[18px] min-[430px]:text-[20px] md:text-[27px]"><Name /></span>;

/** Links to the other pages: in a row where there is room, behind a menu button where there is not */
export function MenuLinks({ lang, here }: { lang: Lang; here?: string }) {
    const [open, setOpen] = useState(false);
    const box = useRef<HTMLDivElement>(null);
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
                {PAGES.map(p => <a key={p.href} href={p.href} aria-current={here === p.href ? 'page' : undefined} className={`h-11 flex items-center ${quiet} ${here === p.href ? '!text-white underline decoration-[var(--accent)] decoration-2 underline-offset-8' : ''}`}>{p.name[lang]}</a>)}
            </nav>
            <div ref={box} className="min-[1180px]:hidden order-last">
                <button onClick={() => setOpen(!open)} aria-expanded={open} aria-label={lang === 'mn' ? 'Цэс' : 'Menu'} className={`-mr-2 w-11 h-11 flex items-center justify-center text-white/85 ${focusRing}`}>{open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}</button>
                {open && (
                    <nav className="ui-in fixed inset-x-5 top-16 z-50 rounded-2xl bg-[#0c0e12] border border-white/10 p-2 sm:left-auto sm:w-80">
                        {PAGES.map(p => (
                            <a key={p.href} href={p.href} aria-current={here === p.href ? 'page' : undefined} className="block rounded-xl px-4 py-3 hover:bg-white/[0.06]">
                                <span className="block text-[17px] text-white">{p.name[lang]}</span>
                                <span className="block text-[14px] text-white/65">{p.line[lang]}</span>
                            </a>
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
            <a href="/?explore" className={`pointer-events-auto flex items-center gap-3 text-white rounded ${focusRing}`}>
                <Brand />
            </a>
            <div className="pointer-events-auto flex items-center gap-5 md:gap-8">
                <MenuLinks lang={lang} here={here} />
                {children}
                <button onClick={toggle} className={`h-11 ${quiet}`} aria-label={lang === 'mn' ? 'Switch to English' : 'Монгол хэл рүү шилжих'}>{lang === 'mn' ? 'EN' : 'MN'}</button>
            </div>
        </header>
    );
}
