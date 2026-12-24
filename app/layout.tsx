import type { Metadata } from "next";
// Self-hosted fonts with full Cyrillic (incl. Mongolian Ө, Ү) — no network needed at build time
import "@fontsource/inter/400.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/800.css";
import "@fontsource/unbounded/500.css";
import "@fontsource/unbounded/700.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/700.css";
import "./globals.css";
import { LangSync } from "@/components/ui/LangSwitch";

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
            <body className="font-sans"><LangSync />{children}</body>
        </html>
    );
}
