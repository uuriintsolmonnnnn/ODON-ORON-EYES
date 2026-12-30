import type { Metadata } from 'next';
import SatellitePage from '@/components/satellites/SatellitePage';

export const metadata: Metadata = {
    title: 'Хиймэл дагуул · Satellites · Odon Oron Eyes',
    description: 'Real satellites where they are right now, and when each one passes over Ulaanbaatar.',
};
export default function Page() { return <SatellitePage />; }
