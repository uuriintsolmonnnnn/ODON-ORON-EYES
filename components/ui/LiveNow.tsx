"use client";

import { useEffect, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { altAz, compass, findEvents, OBSERVER, SkyEvent } from '@/lib/events';
import { dateToDays } from '@/lib/kepler';
import { sceneForEvent } from '@/lib/scenes';
import { groupDigits } from '@/lib/bodies';
import { useAppStore } from '@/lib/store';
import type { Lang } from '@/lib/store';
import { focusRing } from './SiteNav';

const DAY = 86_400_000, OFF = OBSERVER.utcOffsetH * 3_600_000, D = Math.PI / 180;
interface Item { k: string; v: string; sub: string; href?: string; go?: () => void }

/** Three things that are true at this very moment, on the opening screen */
export function LiveNow({ lang }: { lang: Lang }) {
    const mn = lang === 'mn', actions = useAppStore(s => s.actions), no3D = useAppStore(s => s.no3D);
    const [iss, setIss] = useState<{ km: number; pass: Date | null } | null>(null);
    const [sky, setSky] = useState<{ id: string; name: Record<Lang, string>; dir: Record<Lang, string> } | null>(null);
    const [ev, setEv] = useState<SkyEvent | null>(null);

    useEffect(() => {
        let on = true, h: ReturnType<typeof setInterval> | undefined;
        (async () => {
            const [S, r] = await Promise.all([import('@/lib/satellites'), fetch('/api/satellites')]);
            if (!r.ok) return;
            const s = S.buildSats((await r.json()).sats.filter((x: Record<string, string>) => x.NORAD_CAT_ID === '25544'))[0];
            if (!s || !on) return;
            const pass = S.passes(s, new Date(), 36, 8).find(p => p.visible)?.start ?? null;
            const f = () => {
                const n = S.nowAt(s, new Date()); if (!n) return;
                const c = Math.sin(n.lat * D) * Math.sin(OBSERVER.lat * D) + Math.cos(n.lat * D) * Math.cos(OBSERVER.lat * D) * Math.cos((n.lon - OBSERVER.lon) * D);
                setIss({ km: Math.acos(Math.min(1, c)) * 6371, pass });
            };
            f(); h = setInterval(f, 1000);
        })().catch(() => { /* the other two lines still stand */ });
        return () => { on = false; clearInterval(h); };
    }, []);

    useEffect(() => {
        const n = Date.now(), nine = Math.floor((n + OFF) / DAY) * DAY + 21 * 3_600_000 - OFF, t = dateToDays(nine);
        (async () => {
            const [{ FIGURES }, H, { Vector3 }] = await Promise.all([import('@/lib/mongolSky'), import('@/lib/horizon'), import('three')]);
            if (altAz('sun', t).alt > -8) return;          // still light at nine in midsummer
            for (const id of ['maral', 'michid', 'burkhan']) {
                const f = FIGURES.find(x => x.id === id)!, c = new Vector3();
                (id === 'maral' ? [0, 1, 2] : f.stars.map((_, i) => i).filter(i => id !== 'burkhan' || i < 7)).forEach(i => c.add(H.equatorial(f.stars[i].ra, f.stars[i].dec)));
                c.normalize().applyMatrix4(H.skyMatrix(t));
                if (H.altitude(c) > 15) { setSky({ id, name: f.name, dir: compass(H.azimuth(c)) }); return; }
            }
        })();
        const h = setTimeout(() => setEv(findEvents(n, n + 45 * DAY).find(e => e.score >= 5) ?? null), 400);
        return () => clearTimeout(h);
    }, []);

    const when = (d: Date) => { const l = new Date(d.getTime() + OFF), today = Math.floor((Date.now() + OFF) / DAY), day = Math.floor(l.getTime() / DAY) - today, hm = `${String(l.getUTCHours()).padStart(2, '0')}:${String(l.getUTCMinutes()).padStart(2, '0')}`; return (mn ? ['Өнөөдөр', 'Маргааш', 'Нөгөөдөр'] : ['Today', 'Tomorrow', 'In two days'])[day] + ' ' + hm; };
    const items: Item[] = [];
    if (iss) items.push({ k: mn ? 'Сансрын станц яг одоо' : 'The Space Station right now', v: mn ? `Улаанбаатараас ${groupDigits(iss.km)} км` : `${groupDigits(iss.km)} km from Ulaanbaatar`, sub: iss.pass ? (mn ? `${when(iss.pass)} цагт Улаанбаатарт нүдээр харагдана` : `${when(iss.pass)}: visible by eye there`) : (mn ? 'Цагт 27 600 км хурдтай' : 'Moving at 27,600 km/h'), href: '/satellites?id=25544' });
    if (sky) items.push({ k: mn ? 'Өнөө орой 21 цагт' : 'Tonight at nine', v: mn ? `${sky.name.mn} ${sky.dir.mn} зүгт` : `${sky.name.en}, ${sky.dir.en}`, sub: mn ? 'Домгийг нь уншаарай' : 'Read the Mongolian legend', href: `/sky?f=${sky.id}` });
    if (ev) {
        const left = Math.floor((Date.parse(ev.utc) + OFF) / DAY) - Math.floor((Date.now() + OFF) / DAY);
        items.push({ k: left <= 0 ? (mn ? 'Өнөөдөр' : 'Today') : left === 1 ? (mn ? 'Маргааш' : 'Tomorrow') : mn ? `${left} хоногийн дараа` : `In ${left} days`, v: ev.title[lang], sub: mn ? 'Хаана, хэзээ харахыг үзэх' : 'Where and when to look', go: () => { actions.endIntro(); actions.setNewsOpen(true); if (!no3D) setTimeout(() => actions.applyScene(sceneForEvent(ev), { storyId: ev.id }), 60); } });
    }
    const body = (x: Item) => (
        <>
            <span className="text-[14px] text-white/65 flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] motion-safe:animate-pulse" />{x.k}</span>
            <span className="mt-1 block text-[17px] md:text-[19px] leading-snug text-white tabular-nums">{x.v.slice(0, x.v.lastIndexOf(' ') + 1)}<span className="whitespace-nowrap">{x.v.slice(x.v.lastIndexOf(' ') + 1)}<ArrowUpRight className="inline w-4 h-4 ml-1 -mt-0.5 text-white/50 group-hover:text-white transition-colors" /></span></span>
            <span className="hidden md:block mt-0.5 text-[14px] text-white/65">{x.sub}</span>
        </>
    );
    const cls = `group block w-full text-left py-2.5 md:py-0 ${focusRing}`;
    return (
        <ul className="mt-6 md:mt-9 md:pt-6 md:border-t border-white/20 grid md:grid-cols-3 md:gap-10 divide-y divide-white/15 md:divide-y-0 min-h-[190px] md:min-h-[104px] content-end md:content-start">
            {items.map(x => <li key={x.href ?? "event"} className="ui-in">{x.href ? <a href={`${x.href}&lang=${lang}`} className={cls}>{body(x)}</a> : <button onClick={x.go} className={cls}>{body(x)}</button>}</li>)}
        </ul>
    );
}

/** Somewhere worth seeing, different every time */
const WONDERS = ['/?trip=jupiter', '/?land=mars', '/?trip=saturn', '/?land=venus', '/?land=moon', '/?trip=neptune', '/sky?f=michid', '/sky?f=burkhan', '/satellites?at=jupiter', '/satellites?land=titan', '/satellites?land=enceladus', '/satellites?land=io', '/satellites?land=phobos', '/satellites?id=25544', '/satellites?at=jupiter&id=-61', '/satellites?at=saturn&id=602', '/satellites?at=mars&id=401', '/research?'];
export function surprise(lang: Lang) {
    let last = ''; try { last = window.sessionStorage.getItem('ooe-wonder') ?? ''; } catch { /* storage is blocked */ }
    const list = WONDERS.filter(w => w !== last), w = list[Math.floor(Math.random() * list.length)];
    try { window.sessionStorage.setItem('ooe-wonder', w); } catch { /* storage is blocked */ }
    window.location.href = `${w}${w.endsWith('?') ? '' : '&'}lang=${lang}`;
}
