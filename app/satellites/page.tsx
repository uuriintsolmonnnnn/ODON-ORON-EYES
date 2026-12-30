import type { Metadata } from 'next';
import SatellitePage from '@/components/satellites/SatellitePage';

export const metadata: Metadata = {
    title: 'Сарнууд, хиймэл дагуул · Moons and spacecraft · Odon Oron Eyes',
    description: 'Satellites, moons and spacecraft where they are right now, around Earth and seven other worlds.',
};
export default function Page() { return <SatellitePage />; }
