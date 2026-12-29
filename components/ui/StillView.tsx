"use client";

import { useEffect } from 'react';
import { useAppStore } from '@/lib/store';
import { BODY_ORDER } from '@/lib/data';

/** Stands in for the live 3D view when the browser cannot draw it: pictures taken from the site itself */
export function StillView() {
    const intro = useAppStore(s => s.intro);
    const id = useAppStore(s => s.selectedObject);
    // The live scene normally moves time along
    useEffect(() => {
        const h = setInterval(() => {
            const { isPlaying, time, speed, actions } = useAppStore.getState();
            if (isPlaying) actions.setTime(time + speed);
        }, 1000);
        return () => clearInterval(h);
    }, []);
    const name = intro ? 'intro' : id && BODY_ORDER.includes(id) ? id : 'overview';
    return (
        <div className="w-full h-full bg-black">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={name} src={`/stills/${name}.jpg`} alt="" className={`ui-in w-full object-cover ${name === 'intro' ? 'h-full object-[80%_50%]' : 'h-[62%] md:h-full object-[69%_50%]'}`} />
        </div>
    );
}
