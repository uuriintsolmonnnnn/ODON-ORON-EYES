import type { Metadata } from 'next';
import ResearchPage from '@/components/research/ResearchPage';

export const metadata: Metadata = {
    title: 'Хувирдаггүй од · The star that never changed · Odon Oron Eyes',
    description: 'How a faint star was mistaken for an eclipsing binary, and what LY Aurigae had to do with it. An interactive look at a student research project.',
};
export default function Page() { return <ResearchPage />; }
