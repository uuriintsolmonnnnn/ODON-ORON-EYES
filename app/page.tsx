"use client";

import dynamic from 'next/dynamic';
import { HUD } from '@/components/ui/HUD';
import { InfoPanel } from '@/components/ui/InfoPanel';

import { FITSViewer } from '@/components/ui/FITSViewer';
import { PythonLab } from '@/components/ui/PythonLab';
import { SkyFeed } from '@/components/ui/SkyFeed';
import { useAppStore } from '@/lib/store';
import { t } from '@/lib/i18n';

// Dynamic import for Three.js component to avoid SSR issues
const UniverseCanvas = dynamic(() => import('@/components/engine/UniverseCanvas'), {
    ssr: false,
    loading: () => <div className="w-full h-full flex items-center justify-center text-white/30">Ачаалж байна · Loading</div>
});

export default function Home() {
    const lang = useAppStore(s => s.lang);
    return (
        <main className="w-full h-screen relative overflow-hidden bg-black selection:bg-blue-500 selection:text-white">
            <div className="absolute inset-0 z-0">
                <UniverseCanvas />
            </div>

            <HUD />
            <InfoPanel />
            <SkyFeed />
            <FITSViewer />
            <PythonLab />

            {/* Branding Overlay - Fades out or stays in corner */}
            <div className="hidden xl:block absolute bottom-8 right-8 z-10 pointer-events-none text-right opacity-50">
                <h1 className="text-xl font-bold tracking-tighter text-white">
                    ODON ORON <span className="text-blue-400">OPEN LAB</span>
                </h1>
                <p className="text-[10px] text-white/60 uppercase tracking-widest">
                    {t('platformTag', lang)}
                </p>
            </div>
        </main>
    );
}
