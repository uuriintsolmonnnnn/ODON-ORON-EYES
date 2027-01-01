"use client";

import { CSSProperties, PointerEvent as RPointer, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import data from '@/content/research/ly-aur.json';
import { focusRing, SiteHeader, useLang } from '@/components/ui/SiteNav';
import type { Lang } from '@/lib/store';

type Bi = Record<Lang, ReactNode>;
const curve = data.curve as number[];
const asassn = data.asassn as [number, number][], ztf = data.ztf as [number, number][], field = data.field as [number, number, number, number][];
const PERIOD = 4.0024932;

/** Brightness of LY Aur at a phase, from the 100 TESS averages */
const bright = (p: number) => { const x = (((p % 1) + 1) % 1) * 100 - 0.5, i = Math.floor(x), k = x - i; return curve[(i + 100) % 100] * (1 - k) + curve[(i + 101) % 100] * k; };

const C = {
    kicker: { mn: 'Судалгаа', en: 'Research' },
    title: { mn: 'Хувирдаггүй од', en: 'The star that never changed' },
    lead: { mn: 'Дэлхийн том каталогт нэг одыг дөрвөн хоног тутам хиртдэг гэж бүртгэжээ. Дөрвөн өөр дуран, арав гаруй жилийн өгөгдлийг тулгахад тэр од огт хиртдэггүй болж таарав. Гэрлийг нь өөрчилж байсан нь хажуугийн од байлаа.', en: 'A major star catalogue says one faint star is eclipsed every four days. Checked against four telescopes and more than ten years of data, it turns out not to be eclipsed at all. The change belonged to the star next door.' },
    h1: { mn: 'Сэжигтэн нь LY Aurigae', en: 'The suspect is LY Aurigae' },
    p1: { mn: 'LY Aurigae бол бие биедээ бараг наалдсан хоёр аварга од. Дөрвөн хоногт нэг тойрохдоо ээлжлэн бие биенээ хаадаг тул гэрэл нь тал хувь шахам буурна. Доорх муруйг чирээд хэзээ бүдгэрэхийг нь хараарай. Муруй нь NASA-гийн TESS дурангийн бодит хэмжилт.', en: 'LY Aurigae is a pair of giant stars so close that they almost merge. They circle each other every four days and take turns blocking the light, so the pair fades by nearly half. Drag along the curve to see when. The curve is a real measurement by NASA’s TESS telescope.' },
    schematic: { mn: 'Хоёр одны хэмжээ, зай бодит харьцаатай (Mayer нар, 2013). Дүрсийг хялбарчилсан.', en: 'Sizes and distance of the two stars are to scale (Mayer et al. 2013). Their shapes are simplified.' },
    h2: { mn: 'Хохирогч нь хажуугийн бүдэг од', en: 'The victim is the faint star next door' },
    p2: { mn: 'Тэнгэрт LY Aurigae-аас ердөө 85 өнцгийн секундын зайд, Сарны диаметрийн хорин хоёрны нэг орчимд, нүдэнд харагдахгүй бүдэг од бий. ASAS-SN каталог түүнийг бас дөрвөн хоногийн үетэй хиртдэг хос од гэсэн. Нэг одыг хоёр өөр дурангаар харъя.', en: 'Just 85 arcseconds from LY Aurigae, about one twenty-second of the Moon’s width, sits a star far too faint to see by eye. The ASAS-SN catalogue lists it as an eclipsing pair too, with the same four-day rhythm. Look at that one star through two telescopes.' },
    asassn: { mn: 'Дохио нь 0.5 магнитуд буюу итгэмээр их. Гэхдээ LY Aurigae хамгийн тод байх үед л энэ од бүдгэрдэг.', en: 'A convincing signal of 0.5 magnitudes. Yet the star fades only when LY Aurigae is at its brightest.' },
    ztf: { mn: 'Яг тэр одыг илүү хурц дурангаар 553 шөнө харахад хэлбэлзэл байгаагүй. Европын Gaia дуран ч мөн адил өөрчлөлт хараагүй.', en: 'The same star watched for 553 nights through a sharper telescope shows no change. Europe’s Gaia telescope saw none either.' },
    h3: { mn: 'Хээ нь эх үүсвэрээ заана', en: 'The pattern points to the source' },
    p3: { mn: 'Хэрэв LY Aurigae буруутай бол эргэн тойрны бусад одод ч мөн адил хэлбэлзэх ёстой. 64 үүсвэрийг шалгахад 120 өнцгийн секундын доторх 14-ийн 13-т нь яг тэр дохио гарч, түүнээс хол 50-ийн нэгд нь ч гараагүй.', en: 'If LY Aurigae is to blame, other stars around it should carry the same signal. Of 64 sources checked, 13 of the 14 within 120 arcseconds do. None of the 50 farther out does.' },
    h4: { mn: 'Ганц од биш', en: 'Not just one star' },
    p4: { mn: 'Каталогийн 84 198 бүртгэлээс ойр орших бөгөөд үе нь давхцсан хосуудыг хайж, хос бүрийн жинхэнэ эх үүсвэрийг тогтоосон.', en: 'The same check was run on 84,198 catalogue entries. It finds close neighbours that share a period and then works out which one really varies.' },
    limits: { mn: 'Юуг мэдэхгүй байна вэ', en: 'What is still unknown' },
    limitsP: { mn: 'LY Aurigae-гийн гэрэл хөршөө яг яаж бүдгэрүүлдэг нь батлагдаагүй. Хэт тод одны цэнэг мэдрэгч дагуу урсдаг гэсэн тайлбар боломжтой ч түүхий зургийг шалгаагүй. 441 гэдэг нь энэ хайлтын шалгуураар олдсон тоо болохоос каталогийн алдааны хувь биш. Энэ ажлыг мэргэжлийн сэтгүүл хянаагүй.', en: 'How exactly LY Aurigae dims its neighbour is not proven. Charge spilling along the detector from an overexposed star would explain it, but the raw images were not examined. The number 441 depends on the search rules and is not an error rate for the catalogue. This work has not been peer reviewed.' },
    how: { mn: 'Хэрхэн хийсэн бэ', en: 'How it was done' },
    howP: { mn: 'Улаанбаатарын ахлах ангийн сурагчийн судалгаа, 2026 он. Сэдэв, чиглэлийг сонгож, нэмэлт шалгалтуудыг шаардсан нь судлаач өөрөө. Кодыг бичиж, тооцоог гүйцэтгэж, бичвэрийн эхийг боловсруулахад Claude хиймэл оюуныг өргөн ашигласан. Бүх өгөгдлийг ASAS-SN, TESS, Gaia, ZTF-ийн нээлттэй эх сурвалжаас авсан.', en: 'A project by a high school student in Ulaanbaatar, 2026. The student chose the topic and direction and asked for further tests. The AI system Claude was used extensively to write the code, run the calculations and draft the text. All data are public and come from ASAS-SN, TESS, Gaia and ZTF.' },
} as const satisfies Record<string, Bi>;

const NUM: { n: string; t: Record<Lang, string> }[] = [
    { n: '105 / 140', t: { mn: '2-оос 6 хоногийн үетэй, 10-аас 60 өнцгийн секундын зайтай хосуудын үе давхцсан нь. Санамсаргүй бол 1 эсвэл 2 байх ёстой.', en: 'close pairs with periods of 2 to 6 days that share one period. Chance would give 1 or 2.' } },
    { n: '441', t: { mn: 'бүртгэлийн хувьсал нь үнэндээ өөр одных болох нь тогтоогдсон.', en: 'entries judged false, because the variation they are listed for belongs to another star.' } },
    { n: '395 / 396', t: { mn: 'Gaia DR4-ийн шинэ өгөгдлөөр шалгаж болсон шийдвэрүүдээс батлагдсан нь.', en: 'earlier decisions confirmed by new Gaia DR4 data, of those it could test.' } },
];

export default function ResearchPage() {
    const [lang, toggle, ready] = useLang();
    if (!ready) return <main className="w-full h-[100dvh] bg-[#04060a]" />;
    const h2 = 'font-title font-light tracking-[-0.02em] leading-[1.15] text-[clamp(1.8rem,3.4vw,2.9rem)] text-balance', p = 'mt-4 text-[17px] md:text-[18px] leading-[1.65] text-white/85 max-w-[38rem]';
    return (
        <main className="w-full h-[100dvh] overflow-y-auto overflow-x-hidden bg-[#04060a] text-white" style={{ '--accent': '#9db8ff' } as CSSProperties}>
            <SiteHeader lang={lang} toggle={toggle} here="/research" />
            <div className="px-5 md:px-12 max-w-[76rem] mx-auto">
                <section className="pt-14 md:pt-24 pb-14 md:pb-20">
                    <h1 className="font-title font-extralight tracking-[-0.035em] leading-[1.02] text-[clamp(2.9rem,8vw,7rem)] text-balance">{C.title[lang]}</h1>
                    <p className="mt-6 md:mt-9 text-[18px] md:text-[21px] leading-relaxed text-white/85 max-w-[42rem]">{C.lead[lang]}</p>
                </section>

                <section className="pb-20 md:pb-28">
                    <h2 className={h2}>{C.h1[lang]}</h2>
                    <p className={p}>{C.p1[lang]}</p>
                    <Binary lang={lang} />
                    <p className="mt-4 text-[14px] text-white/60 max-w-[38rem]">{C.schematic[lang]}</p>
                </section>

                <section className="pb-20 md:pb-28">
                    <h2 className={h2}>{C.h2[lang]}</h2>
                    <p className={p}>{C.p2[lang]}</p>
                    <TwoEyes lang={lang} />
                </section>

                <section className="pb-20 md:pb-28 grid lg:grid-cols-[1fr_1.15fr] gap-8 lg:gap-16 items-center">
                    <div><h2 className={h2}>{C.h3[lang]}</h2><p className={p}>{C.p3[lang]}</p></div>
                    <Field lang={lang} />
                </section>

                <section className="pb-20 md:pb-28">
                    <h2 className={h2}>{C.h4[lang]}</h2>
                    <p className={p}>{C.p4[lang]}</p>
                    <dl className="mt-10 border-t border-white/15">
                        {NUM.map(x => <div key={x.n} className="py-6 border-b border-white/10 grid md:grid-cols-[18rem_1fr] gap-2 md:gap-10 md:items-baseline"><dt className="font-title font-extralight text-[clamp(2.6rem,5vw,4rem)] leading-none tabular-nums whitespace-nowrap">{x.n}</dt><dd className="text-[17px] leading-relaxed text-white/80 max-w-[34rem]">{x.t[lang]}</dd></div>)}
                    </dl>
                </section>

                <section className="pb-24 grid md:grid-cols-2 gap-10 md:gap-16">
                    <div><h2 className="font-title font-light text-[24px]">{C.limits[lang]}</h2><p className="mt-3 text-[16px] leading-[1.65] text-white/80">{C.limitsP[lang]}</p></div>
                    <div><h2 className="font-title font-light text-[24px]">{C.how[lang]}</h2><p className="mt-3 text-[16px] leading-[1.65] text-white/80">{C.howP[lang]}</p>
                        <p className="mt-4 text-[15px]"><a className={`underline underline-offset-4 decoration-white/40 hover:decoration-white ${focusRing}`} href="https://doi.org/10.1051/0004-6361/201322153" target="_blank" rel="noreferrer">Mayer et al. 2013, LY Aurigae, A&amp;A 559, A22</a></p></div>
                </section>
            </div>
        </main>
    );
}

/* ---------------- The pair of stars and its light curve, moving together ---------------- */

const W = 1000, H = 250, LO = 0.48, HI = 1.03;
const X = (p: number) => 110 + p * (W - 130), Y = (b: number) => 18 + (HI - b) / (HI - LO) * (H - 58);
const LINE = curve.map((b, i) => `${i ? 'L' : 'M'}${X((i + 0.5) / 100).toFixed(1)} ${Y(b).toFixed(1)}`).join('');

function Binary({ lang }: { lang: Lang }) {
    const [phase, setPhase] = useState(0.17), [play, setPlay] = useState(true);
    const svg = useRef<SVGSVGElement>(null), box = useRef<HTMLDivElement>(null), seen = useRef(true);
    useEffect(() => { if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setPlay(false); }, []);
    useEffect(() => { const o = new IntersectionObserver(([e]) => { seen.current = e.isIntersecting; }); if (box.current) o.observe(box.current); return () => o.disconnect(); }, []);
    useEffect(() => {
        if (!play) return;
        let h = 0, last = performance.now();
        const f = (n: number) => { const dt = Math.min(0.1, (n - last) / 1000); last = n; if (seen.current) setPhase(x => (x + dt / 12) % 1); h = requestAnimationFrame(f); };
        h = requestAnimationFrame(f);
        return () => cancelAnimationFrame(h);
    }, [play]);
    const drag = (e: RPointer) => {
        if (e.type === 'pointerdown') { setPlay(false); (e.currentTarget as Element).setPointerCapture(e.pointerId); } else if (!e.buttons) return;
        const r = svg.current!.getBoundingClientRect();
        setPhase(Math.min(0.9999, Math.max(0, ((e.clientX - r.left) / r.width * W - 110) / (W - 130))));
    };

    // Mayer et al. 2013: radii 16.1 and 12.6 Suns, fractional radius 0.448 → 35.9 Suns apart, masses 25.5 and 14.0, inclination 87.7°
    const a = 35.9, m1 = 25.5, m2 = 14, k = 4.6, th = phase * 2 * Math.PI, tilt = Math.cos(87.7 * Math.PI / 180);
    const s1 = { x: -Math.sin(th) * a * m2 / (m1 + m2), z: -Math.cos(th) * a * m2 / (m1 + m2), r: 16.1, g: 'sA' };
    const s2 = { x: Math.sin(th) * a * m1 / (m1 + m2), z: Math.cos(th) * a * m1 / (m1 + m2), r: 12.6, g: 'sB' };
    const order = [s1, s2].sort((p, q) => p.z - q.z), b = bright(phase), day = phase * PERIOD;
    const mn = lang === 'mn', pct = Math.round(b * 100);
    return (
        <div ref={box} className="mt-9">
            <svg viewBox="-260 -92 520 184" className="w-full max-h-[21rem] overflow-visible" role="img" aria-label={mn ? 'Бие биеэ тойрох хоёр од' : 'Two stars circling each other'}>
                <defs>
                    <radialGradient id="sA"><stop offset="0" stopColor="#ffffff" /><stop offset=".45" stopColor="#dbe6ff" /><stop offset=".88" stopColor="#8fb0ff" /><stop offset="1" stopColor="#5c83ec" /></radialGradient>
                    <radialGradient id="sB"><stop offset="0" stopColor="#ffffff" /><stop offset=".45" stopColor="#d3e1ff" /><stop offset=".88" stopColor="#7fa4ff" /><stop offset="1" stopColor="#4b74e3" /></radialGradient>
                    <radialGradient id="sG"><stop offset="0" stopColor="#86a9ff" stopOpacity=".5" /><stop offset="1" stopColor="#86a9ff" stopOpacity="0" /></radialGradient>
                </defs>
                <circle r={150} fill="url(#sG)" opacity={(b - 0.35) * 0.9} />
                {order.map(s => <circle key={s.g} cx={s.x * k} cy={-s.z * tilt * k} r={s.r * k} fill={`url(#${s.g})`} />)}
            </svg>
            <div className="flex items-start gap-x-5 md:gap-x-8 mt-6 mb-4">
                <button onClick={() => setPlay(!play)} aria-label={play ? (mn ? 'Зогсоох' : 'Pause') : mn ? 'Үргэлжлүүлэх' : 'Play'} className={`w-12 h-12 shrink-0 rounded-full bg-white text-black flex items-center justify-center hover:brightness-90 ${focusRing}`}>{play ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}</button>
                <p className="tabular-nums"><span className="block font-title font-light text-[30px] leading-none">{pct}%</span><span className="text-[14px] text-white/65">{mn ? 'хамгийн тод үеийн гэрлээс' : 'of its brightest light'}</span></p>
                <p className="tabular-nums"><span className="block font-title font-light text-[30px] leading-none">{day.toFixed(1)}</span><span className="text-[14px] text-white/65">{mn ? 'дахь хоног, нийт 4.0' : 'days into a 4.0-day lap'}</span></p>
            </div>
            <div className="relative">
            {[1, 0.75, 0.5].map(v => <span key={v} className="absolute left-0 -translate-y-1/2 text-[13px] text-white/65 tabular-nums pointer-events-none" style={{ top: `${Y(v) / H * 100}%` }}>{v * 100}%</span>)}
            <svg ref={svg} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className={`w-full h-[190px] md:h-[250px] cursor-ew-resize touch-pan-y ${focusRing}`} onPointerDown={drag} onPointerMove={drag} tabIndex={0} role="slider"
                aria-label={mn ? 'Тойрог замын үе' : 'Point in the orbit'} aria-valuemin={0} aria-valuemax={4} aria-valuenow={Number(day.toFixed(2))} aria-valuetext={`${day.toFixed(1)}, ${pct}%`}
                onKeyDown={e => { const d = e.key === 'ArrowRight' ? 0.01 : e.key === 'ArrowLeft' ? -0.01 : 0; if (d) { e.preventDefault(); setPlay(false); setPhase(x => (x + d + 1) % 1); } }}>
                {[1, 0.75, 0.5].map(v => <line key={v} x1={110} x2={W - 20} y1={Y(v)} y2={Y(v)} stroke="#fff" strokeOpacity=".13" vectorEffect="non-scaling-stroke" />)}
                <path d={LINE} fill="none" stroke="#9db8ff" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
                <line x1={X(phase)} x2={X(phase)} y1={8} y2={H - 36} stroke="#fff" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
                <line x1={X(phase)} x2={X(phase)} y1={Y(b)} y2={Y(b)} stroke="#fff" strokeWidth="13" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
            </div>
            <div className="relative h-5 -mt-7 md:-mt-8 text-[14px] text-white/65 tabular-nums pointer-events-none">{[0, 1, 2, 3, 4].map(d => <span key={d} className="absolute -translate-x-1/2" style={{ left: `${X(d / PERIOD) / W * 100}%` }}>{d}</span>)}</div>
            <p className="text-center text-[14px] text-white/65">{mn ? 'хоног' : 'days'}</p>
        </div>
    );
}

/* ---------------- One star seen by two telescopes ---------------- */

function TwoEyes({ lang }: { lang: Lang }) {
    const [which, setWhich] = useState<'asassn' | 'ztf'>('asassn');
    const mn = lang === 'mn';
    const d = which === 'asassn' ? asassn : ztf;
    // the two filters differ, so each is drawn around its own typical brightness
    const mid = useMemo(() => { const m = d.map(x => x[1]).sort((a, b) => a - b); return which === 'asassn' ? m[Math.floor(m.length * 0.3)] : m[Math.floor(m.length / 2)]; }, [d, which]);
    const w = 1000, h = 320, x = (p: number) => 100 + p * (w - 120), y = (dm: number) => 40 + (dm + 0.35) / 1.45 * (h - 80);
    const out = d.filter(q => q[1] - mid > 1.1 || q[1] - mid < -0.35).length;
    return (
        <div className="mt-8">
            <div className="inline-flex rounded-full border border-white/20 p-1" role="group">
                {([['asassn', 'ASAS-SN', '2015–2018'], ['ztf', 'ZTF', '2018–2025']] as const).map(([k, n, yr]) => <button key={k} onClick={() => setWhich(k)} aria-pressed={which === k} className={`h-11 px-5 rounded-full text-[15px] transition-colors ${focusRing} ${which === k ? 'bg-white text-black' : 'text-white/80 hover:text-white'}`}>{n}<span className="hidden sm:inline tabular-nums">, {yr}</span></button>)}
            </div>
            <div className="mt-6 relative">
                <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="w-full h-[240px] md:h-[320px]" role="img" aria-label={C[which][lang]}>
                    {[0, 0.5, 1].map(v => <line key={v} x1={100} x2={w - 20} y1={y(v)} y2={y(v)} stroke="#fff" strokeOpacity=".13" vectorEffect="non-scaling-stroke" />)}
                    {d.map(([p, m], i) => m - mid > 1.1 || m - mid < -0.35 ? null : <line key={i} x1={x(p)} x2={x(p)} y1={y(m - mid)} y2={y(m - mid)} stroke={which === 'asassn' ? '#ff9b7a' : '#8fe0b6'} strokeOpacity=".8" strokeWidth={which === 'asassn' ? 7 : 5} strokeLinecap="round" vectorEffect="non-scaling-stroke" />)}
                </svg>
                {[0, 0.5, 1].map(v => <span key={v} className="absolute left-0 -translate-y-1/2 text-[13px] text-white/65 tabular-nums" style={{ top: `${y(v) / h * 100}%` }}>{v === 0 ? '0' : `−${v}`}</span>)}
            </div>
            <p className="flex justify-between gap-6 text-[14px] text-white/65 pl-[10%]"><span>{mn ? 'Нэг цэг нь нэг шөнө. Доошлох тусам бүдэг, магнитудаар.' : 'One dot is one night. Lower is fainter, in magnitudes.'}</span><span className="shrink-0">{mn ? '4.0 хоногийн нэг үе' : 'one 4.0-day cycle'}</span></p>
            <p key={which} className="ui-in mt-5 text-[18px] md:text-[20px] leading-relaxed max-w-[38rem]" aria-live="polite">{C[which][lang]}{out > 0 && <span className="text-white/60 text-[14px]"> {mn ? `(${out} шөнө хүрээнээс гадуур.)` : `(${out} nights lie outside the frame.)`}</span>}</p>
        </div>
    );
}

/* ---------------- The 64 sources around LY Aur ---------------- */

function Field({ lang }: { lang: Lang }) {
    const mn = lang === 'mn', near = field.filter(f => Math.hypot(f[0], f[1]) <= 120);
    const target = near.find(f => Math.abs(f[0] - 84.5) < 0.6)!;
    return (
        <figure>
            <svg viewBox="-310 -310 620 620" className="w-full max-w-[36rem] mx-auto" role="img" aria-label={C.p3[lang] as string}>
                <circle r={120} fill="#9db8ff" fillOpacity=".06" stroke="#9db8ff" strokeOpacity=".55" strokeDasharray="4 7" />
                {/* east is to the left, as on the sky */}
                {field.map(([e, n, s, c], i) => <circle key={i} cx={-e} cy={-n} r={c ? 5 + 13 * Math.min(1, s) : 4} fill={c ? '#ff9b7a' : '#fff'} fillOpacity={c ? 0.9 : 0.42} />)}
                <circle r={11} fill="#fff" /><circle r={24} fill="#9db8ff" fillOpacity=".3" />
                <text x={0} y={-34} textAnchor="middle" fontSize="17" fill="#fff" stroke="#04060a" strokeWidth="5" paintOrder="stroke">LY Aurigae</text>
                <circle cx={-target[0]} cy={-target[1]} r={22} fill="none" stroke="#fff" strokeWidth="1.6" />
                <text x={-target[0] - 30} y={-target[1] + 5} textAnchor="end" fontSize="16" fill="#fff" stroke="#04060a" strokeWidth="5" paintOrder="stroke">{mn ? 'Судалсан од' : 'The star studied'}</text>
                <text x={0} y={146} textAnchor="middle" fontSize="14" fill="#fff" fillOpacity=".7">{mn ? '120 өнцгийн секунд' : '120 arcseconds'}</text>
            </svg>
            <figcaption className="mt-3 flex flex-wrap justify-center gap-x-7 gap-y-1 text-[14px] text-white/75">
                <span className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-[#ff9b7a]" />{mn ? 'LY Aurigae-гийн дохиотой' : 'Carries the signal of LY Aurigae'}</span>
                <span className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-white/50" />{mn ? 'Дохиогүй' : 'No signal'}</span>
            </figcaption>
        </figure>
    );
}
