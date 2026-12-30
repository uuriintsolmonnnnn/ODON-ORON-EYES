import type { Metadata } from 'next';
import SkyPage from '@/components/sky/SkyPage';

export const metadata: Metadata = {
    title: 'Монгол тэнгэр · Mongolian sky · Odon Oron Eyes',
    description: 'The night sky over Ulaanbaatar with its Mongolian star names, legends and the science behind them.',
};
export default function Page() { return <SkyPage />; }
