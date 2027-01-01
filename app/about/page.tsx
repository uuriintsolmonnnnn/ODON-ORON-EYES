import type { Metadata } from 'next';
import AboutPage from '@/components/about/AboutPage';

export const metadata: Metadata = {
    title: 'Тухай · About · Odon Oron Eyes',
    description: 'Who made Odon Oron Eyes and how to get in touch.',
};
export default function Page() { return <AboutPage />; }
