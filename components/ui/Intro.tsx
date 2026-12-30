"use client";

import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { t } from '@/lib/i18n';
import { rememberLang } from '@/lib/lang';
import { primaryBtn } from './HUD';
import { Mark } from './Mark';
import { LiveNow, surprise } from './LiveNow';

/** The opening: sunrise over the night side of Earth, the name, one button */
export function Intro() {
    const lang = useAppStore(s => s.lang);
    const no3D = useAppStore(s => s.no3D);
    const actions = useAppStore(s => s.actions);
    const other = lang === 'mn' ? 'en' : 'mn';
    const [lit, setLit] = useState(false), [leaving, setLeaving] = useState(false);
    useEffect(() => { const h = setTimeout(() => setLit(true), 500); return () => clearTimeout(h); }, []);
    useEffect(() => {
        const go = (e: KeyboardEvent) => { if (e.key === 'Enter' && document.activeElement === document.body) begin(); };
        window.addEventListener('keydown', go);
        return () => window.removeEventListener('keydown', go);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    const begin = () => { setLeaving(true); setTimeout(actions.endIntro, 450); };

    return (
        <div className="absolute inset-0 z-20">
            <div className={`absolute inset-0 bg-black pointer-events-none transition-opacity duration-[2600ms] ease-out ${lit ? 'opacity-0' : 'opacity-100'}`} />
            <div className="absolute inset-0 pointer-events-none" style={{ background: 'linear-gradient(0deg, rgba(2,3,6,.88), rgba(2,3,6,.45) 40%, transparent 62%)' }} />
            
            <div className={`absolute inset-0 flex flex-col justify-end px-5 md:px-12 pb-6 md:pb-10 transition-[opacity,transform] duration-[450ms] ease-in ${leaving ? 'opacity-0 -translate-y-3' : ''}`}>
                <Mark className="intro-1 w-12 h-12 md:w-16 md:h-16 text-white" />
                <h1 className="intro-2 mt-5 font-title font-extralight text-white leading-[1] tracking-[-0.035em] text-[clamp(2.9rem,7.6vw,7.25rem)]">Odon Oron Eyes</h1>
                <div className="intro-3 mt-4 md:mt-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <p className="text-[18px] md:text-[21px] leading-relaxed text-white/85 max-w-[34rem]">{t(no3D ? 'introLineStill' : 'introLine', lang)}</p>
                    <div className="flex items-center gap-4 md:gap-6 whitespace-nowrap">
                        <button onClick={begin} className={`${primaryBtn} max-md:px-6`}>{t('begin', lang)}<ArrowRight className="w-5 h-5" /></button>
                        {!no3D && <button onClick={() => surprise(lang)} className="h-11 text-[15px] md:text-[16px] text-white/85 hover:text-white underline underline-offset-[6px] decoration-white/35 hover:decoration-white transition-colors">{t('surprise', lang)}</button>}
                        <button aria-label={lang === 'mn' ? 'Switch to English' : 'Монгол хэл рүү шилжих'} onClick={() => { actions.setLang(other); rememberLang(other); }} className="hidden md:block h-11 px-1 text-[15px] text-white/75 hover:text-white transition-colors">{lang === 'mn' ? 'EN' : 'MN'}</button>
                    </div>
                </div>
                <div className="intro-3"><LiveNow lang={lang} /></div>
            </div>
            <button aria-label={lang === 'mn' ? 'Switch to English' : 'Монгол хэл рүү шилжих'} onClick={() => { actions.setLang(other); rememberLang(other); }} className="intro-1 md:hidden absolute right-5 top-4 h-11 px-1 text-[15px] text-white/75 hover:text-white transition-colors">{lang === 'mn' ? 'EN' : 'MN'}</button>
        </div>
    );
}
