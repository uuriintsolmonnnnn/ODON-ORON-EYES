"use client";

import { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import type { Lang } from '@/lib/store';
import { t } from '@/lib/i18n';
import { rememberLang } from '@/lib/lang';
import { primaryBtn } from './HUD';
import { Mark } from './Mark';
import { focusRing, MenuLinks } from './SiteNav';

type Bi = Record<Lang, string>;
const b = (mn: string, en: string): Bi => ({ mn, en });
const HOLD = 7;              // seconds each sight stays

/** The sights of the site. Each picture was taken inside it. */
const SIGHTS: { img: string; name: Bi; line: Bi; go: Bi; act: () => void }[] = [
    { img: 'mars', name: b('Гариг дээр буух', 'Land on a planet'), line: b('Ангарагийн тоосон хуй дунд зогсож, Сар дээр үсэрч, Бархасбадийн үүл рүү ун.', 'Stand among the dust devils of Mars, jump on the Moon, fall into the clouds of Jupiter.'), go: b('Ангараг дээр буух', 'Land on Mars'), act: () => land('mars') },
    { img: 'diamonds', name: b('Алмаазан бороо', 'Diamond rain'), line: b('Далай вангийн гүнд алмааз бороо шиг ордог байж магадгүй. Дотор нь ороод үз.', 'Deep inside Neptune it may rain diamonds. Go and stand in it.'), go: b('Далай ван руу шумбах', 'Dive into Neptune'), act: () => land('neptune', { deep: true }) },
    { img: 'sky', name: b('Монгол тэнгэр', 'The Mongolian sky'), line: b('Хөвсгөлийн шөнө. Гурван марал, Долоон бурхан, Мичид, тэдний домог.', 'Night over Lake Khuvsgul, with the Three Deer, the Seven Gods and their legends.'), go: b('Шөнийн тэнгэр рүү', 'Into the night'), act: () => land('earth', { night: true }) },
    { img: 'moons', name: b('Дагуул, хөлгүүд', 'Moons and spacecraft'), line: b('19 дагуул, олон арван хөлөг яг одоо байгаа газраа. Дагуулууд дээр нь бууж болно.', '19 moons and dozens of spacecraft, each where it is right now. You can land on the moons.'), go: b('Бархасбадь руу', 'Go to Jupiter'), act: () => useAppStore.getState().actions.selectObject('jupiter') },
    { img: 'khuvsgul', name: b('Амьд ертөнц', 'The living world'), line: b('Мод, өвс, задгай ус. Эдгээр нь зөвхөн Дэлхий дээр бий.', 'Trees, grass and open water. As far as we know, only Earth has them.'), go: b('Хөвсгөлд буух', 'Land at Khuvsgul'), act: () => land('earth') },
    { img: 'research', name: b('Жинхэнэ судалгаа', 'Real research'), line: b('Хувирдаггүй од яагаад хувьсах од болж бүртгэгдсэн бэ? Мөрийг нь хамт мөшгө.', 'Why was a star that never changes listed as variable? Follow the evidence.'), go: b('Судалгааг унших', 'Read the research'), act: () => { window.location.href = '/research'; } },
];
function land(id: string, start?: { night?: boolean; deep?: boolean }) { useAppStore.getState().actions.landOn(id, { direct: true, start }); }

/** The opening: sunrise over the night side of Earth and the name; then what is waiting inside */
export function Intro() {
    const lang = useAppStore(s => s.lang), no3D = useAppStore(s => s.no3D), actions = useAppStore(s => s.actions);
    const other = lang === 'mn' ? 'en' : 'mn';
    const [lit, setLit] = useState(false), [leaving, setLeaving] = useState(false), [at, setAt] = useState(-1), [held, setHeld] = useState(false), [still, setStill] = useState(false);
    const [loaded, setLoaded] = useState<Set<number>>(new Set());
    useEffect(() => { const h = setTimeout(() => setLit(true), 500); setStill(window.matchMedia('(prefers-reduced-motion: reduce)').matches); return () => clearTimeout(h); }, []);
    useEffect(() => {
        const go = (e: KeyboardEvent) => { if (e.key === 'Enter' && document.activeElement === document.body) begin(); };
        window.addEventListener('keydown', go);
        return () => window.removeEventListener('keydown', go);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    // First the sunrise; then one sight after another, until the visitor takes over
    useEffect(() => { if (held || still) return; const h = setTimeout(() => setAt(i => (i + 1) % SIGHTS.length), at < 0 ? 6500 : HOLD * 1000); return () => clearTimeout(h); }, [at, held, still]);
    const leave = (then: () => void) => { setLeaving(true); setTimeout(then, 480); };
    const begin = () => leave(actions.endIntro);
    const enter = (i: number) => leave(() => { if (SIGHTS[i].img !== 'research') actions.endIntro(); SIGHTS[i].act(); });
    const row = useRef<HTMLDivElement>(null), s = at >= 0 ? SIGHTS[at] : null;
    useEffect(() => { const r = row.current, e = r?.children[Math.max(0, at)] as HTMLElement | undefined; if (r && e && r.scrollWidth > r.clientWidth) r.scrollTo({ left: e.offsetLeft - 20, behavior: 'smooth' }); }, [at]);

    return (
        <div className={`absolute inset-0 z-20 overflow-hidden transition-opacity duration-[480ms] ${leaving ? 'opacity-0' : ''}`}>
            <div className={`absolute inset-0 bg-black pointer-events-none transition-opacity duration-[2600ms] ease-out ${lit ? 'opacity-0' : 'opacity-100'}`} />
            {SIGHTS.map((x, i) => (
                <div key={x.img} aria-hidden className={`absolute inset-0 overflow-hidden transition-opacity duration-[1400ms] ease-in-out ${i === at && loaded.has(i) ? 'opacity-100' : 'opacity-0'}`}>
                    {(lit || i === at) && <img src={`/stills/sights/${x.img}.webp`} alt="" onLoad={() => setLoaded(p => new Set(p).add(i))} className={`scene w-full h-full object-cover ${i === at ? 'scene-on' : ''}`} />}
                </div>
            ))}
            <div className="absolute inset-0 pointer-events-none" style={{ background: 'linear-gradient(0deg, rgba(2,3,6,.94), rgba(2,3,6,.62) 34%, rgba(2,3,6,.08) 66%, rgba(2,3,6,.45))' }} />

            <div className="absolute inset-0 flex flex-col justify-end pb-5 md:pb-9">
                <div className="px-5 md:px-12">
                    <Mark className="intro-1 w-11 h-11 md:w-14 md:h-14 text-white" />
                    <h1 className="intro-2 carved mt-4 md:mt-5 text-[clamp(2.9rem,8.6vw,9.5rem)] !leading-[.95]" style={{ '--accent': '#ffdca0' } as React.CSSProperties}>Odon Oron Eyes</h1>
                    <div className="intro-3 mt-4 md:mt-6 flex flex-col md:flex-row md:items-end justify-between gap-5 md:gap-10">
                        <p key={at} aria-live="off" className="ui-in min-h-[5.4rem] md:min-h-[4.4rem] text-[18px] md:text-[22px] leading-relaxed text-white/90 max-w-[38rem] text-pretty">{s ? s.line[lang] : t(no3D ? 'introLineStill' : 'introLine', lang)}</p>
                        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 whitespace-nowrap shrink-0">
                            <button onClick={begin} className={primaryBtn}>{t('begin', lang)}<ArrowRight className="w-5 h-5" /></button>
                            {s && !no3D && <button key={s.img} onClick={() => enter(at)} className={`ui-in h-11 text-[16px] text-white/90 hover:text-white underline underline-offset-[7px] decoration-white/35 hover:decoration-white transition-colors ${focusRing}`}>{s.go[lang]}</button>}
                        </div>
                    </div>
                </div>
                <div ref={row} onPointerEnter={e => { if (e.pointerType === 'mouse') setHeld(true); }} onPointerLeave={() => setHeld(false)} className="intro-3 relative mt-5 md:mt-9 flex gap-5 md:gap-6 px-5 md:px-12 overflow-x-auto no-bar">
                    {SIGHTS.map((x, i) => (
                        <button key={x.img} onPointerEnter={e => { if (e.pointerType === 'mouse') setAt(i); }} onFocus={() => setAt(i)} onClick={() => { if (i === at && !no3D) enter(i); else { setHeld(true); setAt(i); } }} aria-current={i === at} className={`group shrink-0 w-[9.5rem] md:w-auto md:flex-1 pt-4 pb-1 text-left relative ${focusRing}`}>
                            <span className="absolute inset-x-0 top-0 h-px bg-white/25" />
                            {i === at && <span key={`${at}${held}`} className={`absolute inset-x-0 -top-px h-[2px] bg-[#ffe3b4] ${held || still ? '' : 'tick-on'}`} style={{ '--hold': `${HOLD}s` } as React.CSSProperties} />}
                            <span className={`text-[15px] md:text-[16px] leading-snug transition-colors duration-500 ${i === at ? 'text-white' : 'text-white/60 group-hover:text-white'}`}>{x.name[lang]}</span>
                        </button>
                    ))}
                </div>
            </div>
            <div className="intro-1 absolute right-5 md:right-12 top-4 md:top-7 flex items-center gap-5 md:gap-8">
                <MenuLinks lang={lang} />
                <button aria-label={lang === 'mn' ? 'Switch to English' : 'Монгол хэл рүү шилжих'} onClick={() => { actions.setLang(other); rememberLang(other); }} className={`h-11 px-1 text-[15px] text-white/75 hover:text-white transition-colors ${focusRing}`}>{lang === 'mn' ? 'EN' : 'MN'}</button>
            </div>
        </div>
    );
}
