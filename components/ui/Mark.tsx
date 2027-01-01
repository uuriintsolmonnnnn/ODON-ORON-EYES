import { useId } from 'react';

/** The mark: a round planet, lit from the upper right, inside one fine ring */
export function Mark({ className = 'w-10 h-10 md:w-11 md:h-11 shrink-0', fine }: { className?: string; /** thinner ring, for large sizes */ fine?: boolean }) {
    const k = useId().replace(/:/g, ''), w = fine ? 0.85 : 1.1;
    return (
        <svg viewBox="-16 -16 32 32" className={className} aria-hidden>
            <defs>
                <radialGradient id={`b${k}`} gradientUnits="userSpaceOnUse" cx="4.5" cy="-4.5" r="15">
                    <stop offset="0" stopColor="#fff4ea" /><stop offset=".26" stopColor="#ffd3dc" /><stop offset=".52" stopColor="#d79bd6" /><stop offset=".78" stopColor="#7d5bb8" /><stop offset="1" stopColor="#2e2460" />
                </radialGradient>
                <linearGradient id={`h${k}`} gradientUnits="userSpaceOnUse" x1="-16" y1="0" x2="16" y2="0">
                    <stop offset="0" stopColor="#b9a2e6" stopOpacity=".55" /><stop offset=".55" stopColor="#f3dff2" /><stop offset="1" stopColor="#fff6ea" />
                </linearGradient>
                <clipPath id={`f${k}`}><path d="M-16 0H16V16H-16Z" /></clipPath>
                <mask id={`p${k}`} maskUnits="userSpaceOnUse" x="-16" y="-16" width="32" height="32">
                    <path d="M-16-16H16V16H-16Z" fill="#fff" />
                    <g clipPath={`url(#f${k})`}><ellipse rx="14.9" ry="3.5" fill="none" stroke="#000" strokeWidth={w + 1.5} /></g>
                </mask>
                <mask id={`r${k}`} maskUnits="userSpaceOnUse" x="-16" y="-16" width="32" height="32">
                    <path d="M-16-16H16V16H-16Z" fill="#fff" /><path d="M-10 0A10 10 0 0 1 10 0Z" fill="#000" />
                </mask>
            </defs>
            <g transform="rotate(-22)">
                <circle r="9.2" fill={`url(#b${k})`} mask={`url(#p${k})`} />
                <ellipse rx="14.9" ry="3.5" fill="none" stroke={`url(#h${k})`} strokeWidth={w} mask={`url(#r${k})`} />
            </g>
        </svg>
    );
}
