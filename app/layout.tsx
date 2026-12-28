import type { Metadata } from "next";
// Self-hosted fonts with full Cyrillic (incl. Mongolian Ө, Ү) — no network needed at build time
import "@fontsource/onest/400.css";
import "@fontsource/onest/500.css";
import "@fontsource/onest/600.css";
import "@fontsource/forum/400.css";
import "@fontsource/geologica/200.css";
import "@fontsource/geologica/300.css";
import "@fontsource/geologica/500.css";
// Post images (/capture) keep their own look
import "@fontsource/inter/400.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/800.css";
import "@fontsource/unbounded/500.css";
import "@fontsource/unbounded/700.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/700.css";
import "./globals.css";

export const metadata: Metadata = {
    title: "ODON ORON EYES — Нарны аймаг бодит цагаар",
    description: "Mongolia's Open Astronomy Data & Learning Platform — the Solar System in real time, with sky events for Ulaanbaatar.",
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="mn">
            <body className="font-sans">{children}</body>
        </html>
    );
}
