"use client";

import { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import type { Lang } from '@/lib/store';
import { t } from '@/lib/i18n';
import { rememberLang } from '@/lib/lang';
import { primaryBtn } from './HUD';
import { LiveClock } from './LiveClock';
import { behindCurtain, useBoot } from '@/lib/boot';
import { Brand, focusRing, MenuLinks, Name } from './SiteNav';

type Bi = Record<Lang, string>;
const b = (mn: string, en: string): Bi => ({ mn, en });
const store = () => useAppStore.getState().actions;
const land = (id: string, night?: boolean) => store().landOn(id, { direct: true, start: { night } });

/** What people can do on the site. Each one opens the place where it happens. */
const DO: { name: Bi; line: Bi; act?: () => void; href?: string }[] = [
    { name: b('Нарны аймгаар аялах', 'Travel the Solar System'), line: b('Гаригууд яг одоо хаана байгааг хараад дуртай гариг руугаа нисээрэй.', 'See where the planets are right now and fly to any of them.') },
    { name: b('Гариг дээр газардах', 'Land on a planet'), line: b('Гариг, сар бүрийн дээр бууж, хөл дээрээ зогсоод эргэн тойрноо хараарай.', 'Touch down on planets and moons, stand there and look around.'), act: () => land('mars') },
    { name: b('Цаг агаарыг нь мэдрэх', 'Feel the weather'), line: b('Өөр гаригт бороо, цас, шуурга, аагим халуун ямар байдгийг үзээрэй.', 'Find out what rain, snow, storms and heat are like on other planets.'), act: () => land('venus') },
    { name: b('Монгол тэнгэр таних', 'Know the Mongolian sky'), line: b('Оддыг монгол нэрээр нь олж, эртний домгийг нь уншаарай.', 'Find the stars by their Mongolian names and read the old legends.'), act: () => land('earth', true) },
    { name: b('Сар, хиймэл дагуул харах', 'Watch moons and satellites'), line: b('Гариг бүрийг тойрч байгаа сар, хиймэл дагуул бүрийг нэртэй нь үзээрэй.', 'See every moon and spacecraft that circles a planet, each with its name.'), act: () => store().selectObject('saturn') },
    { name: b('Судалгаа унших', 'Read the research'), line: b('Монгол сурагчийн хийсэн одны судалгаатай танилцаарай.', 'Meet a study of the stars made by a student in Mongolia.'), href: '/research' },
];

/** The opening: the Sun rising over the turning Earth, the name of the site, and what it is for */
export function Intro() {
    const lang = useAppStore(s => s.lang), no3D = useAppStore(s => s.no3D), actions = useAppStore(s => s.actions);
    const other = lang === 'mn' ? 'en' : 'mn';
    const ready = useBoot(s => s.map && s.close), [late, setLate] = useState(false), left = useRef(false);
    // The Earth comes out of the dark once everything is in place, or after a few seconds on a slow line
    useEffect(() => { const h = setTimeout(() => setLate(true), 4500); return () => clearTimeout(h); }, []);
    const lit = ready || late || no3D;
    const leave = (then?: () => void) => { if (left.current) return; left.current = true; behindCurtain(() => { actions.endIntro(); then?.(); }); };
    useEffect(() => {
        const go = (e: KeyboardEvent) => { if (e.key === 'Enter' && document.activeElement === document.body) leave(); };
        window.addEventListener('keydown', go);
        return () => window.removeEventListener('keydown', go);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    const card = `group flex flex-col justify-start h-full w-full text-left pt-4 border-t border-white/25 hover:border-[#ffe3b4] transition-colors duration-500 ${focusRing}`;
    return (
        <div className="absolute inset-0 z-20 overflow-hidden">
            <div className={`absolute inset-0 bg-black pointer-events-none transition-opacity duration-[1200ms] ease-out ${lit ? 'opacity-0' : 'opacity-100'}`} />
            <div className="absolute inset-0 pointer-events-none" style={{ background: 'linear-gradient(0deg, rgba(2,3,6,.93), rgba(2,3,6,.72) 32%, rgba(2,3,6,.05) 66%, rgba(2,3,6,.3))' }} />

            <div className="absolute inset-0 flex flex-col justify-end pb-5 md:pb-8">
                <div className="px-5 md:px-12">
                    <h1 className="intro-2 carved text-[clamp(2.7rem,8vw,9rem)] !leading-[1]" style={{ '--accent': '#ffdca0' } as React.CSSProperties}><button onClick={() => leave()} aria-label={`Odon Oron Eyes, ${t('solarSystem', lang)}`} className={`text-left uppercase tracking-[inherit] rounded ${focusRing}`}><Name fine /></button></h1>
                    <div className="intro-3 mt-4 md:mt-5 flex flex-col md:flex-row md:items-end justify-between gap-5 md:gap-10">
                        <p className="text-[17px] md:text-[21px] leading-relaxed text-white/90 max-w-[41rem] text-pretty">{t(no3D ? 'introLineStill' : 'introLine', lang)}</p>
                        <button onClick={() => leave()} className={`${primaryBtn} shrink-0 self-start md:self-auto`}>{t('begin', lang)}<ArrowRight className="w-5 h-5" /></button>
                    </div>
                </div>
                <ul className="intro-3 mt-6 md:mt-9 px-5 md:px-12 flex md:grid md:grid-cols-3 xl:grid-cols-6 gap-5 md:gap-x-7 md:gap-y-5 overflow-x-auto no-bar" aria-label={lang === 'mn' ? 'Сайт дээр хийж болох зүйлс' : 'What you can do here'}>
                    {DO.filter(x => !no3D || !x.act).map(x => {
                        const inner = <><span className="block text-[16px] leading-snug text-white group-hover:text-[#ffe3b4] transition-colors duration-300">{x.name[lang]}</span><span className="block mt-1.5 text-[14px] leading-[1.5] text-white/70">{x.line[lang]}</span></>;
                        return <li key={x.name.en} className="shrink-0 w-[13.5rem] md:w-auto">{x.href ? <a href={x.href} className={card}>{inner}</a> : <button onClick={() => leave(x.act)} className={card}>{inner}</button>}</li>;
                    })}
                </ul>
                <div className="intro-3 mt-5 md:mt-7 px-5 md:px-12"><LiveClock lang={lang} plain /></div>
            </div>
            <button onClick={() => leave()} title={t('solarSystem', lang)} className={`intro-1 absolute left-5 md:left-12 top-4 md:top-7 h-11 flex items-center rounded ${focusRing}`}><Brand /></button>
            <div className="intro-1 absolute right-5 md:right-12 top-4 md:top-7 flex items-center gap-5 md:gap-8">
                <MenuLinks lang={lang} />
                <button aria-label={lang === 'mn' ? 'Switch to English' : 'Монгол хэл рүү шилжих'} onClick={() => { actions.setLang(other); rememberLang(other); }} className={`h-11 px-1 text-[15px] text-white/75 hover:text-white transition-colors ${focusRing}`}>{lang === 'mn' ? 'EN' : 'MN'}</button>
            </div>
        </div>
    );
}
