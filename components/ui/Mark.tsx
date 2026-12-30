import { useId } from 'react';

/** The mark: a ringed planet, lit from the left, going from pink into violet */
export function Mark({ className = 'w-10 h-10' }: { className?: string }) {
    const k = useId().replace(/:/g, '');
    return (
        <svg viewBox="-16 -16 32 32" className={className} aria-hidden>
            <defs>
            <linearGradient id={`h${k}`} gradientUnits="userSpaceOnUse" x1="-15" y1="0" x2="15" y2="0">
            <stop offset="0" stopColor="#fff0f6"/>
            <stop offset="0.55" stopColor="#e6cdf0"/>
            <stop offset="1" stopColor="#a48bd0"/>
            </linearGradient>
            <mask id={`p${k}`} maskUnits="userSpaceOnUse" x="-16" y="-16" width="32" height="32">
            <path d="M-16-16H16V16H-16Z" fill="#fff"/>
            <g clipPath={`url(#f${k})`}>
            <path d="M-15.4 0A15.4 3.9 0 1 1 15.4 0A15.4 3.9 0 1 1 -15.4 0ZM-13.6 -0.45A13.6 2.3 0 1 1 13.6 -0.45A13.6 2.3 0 1 1 -13.6 -0.45Z" fill="#000" fillRule="evenodd" stroke="#000" strokeWidth="2.0"/>
            </g>
            </mask>
            <clipPath id={`f${k}`}>
            <path d="M-16 -0.45H16V16H-16Z"/>
            </clipPath>
            <mask id={`r${k}`} maskUnits="userSpaceOnUse" x="-16" y="-16" width="32" height="32">
            <path d="M-16-16H16V16H-16Z" fill="#fff"/>
            <path d="M-9.6 0A9.6 9.6 0 0 1 9.6 0Z" fill="#000"/>
            </mask>
            </defs>
            <g transform="rotate(-24)">
            <g mask={`url(#p${k})`}>
            <defs>
            <linearGradient id={`g${k}`} x1="0" y1=".25" x2="1" y2=".75">
            <stop offset="0" stopColor="#ffd9e2"/>
            <stop offset="0.45" stopColor="#eba9cd"/>
            <stop offset="0.78" stopColor="#9a75c4"/>
            <stop offset="1" stopColor="#46357c"/>
            </linearGradient>
            <clipPath id={`c${k}`}>
            <circle r="8.6"/>
            </clipPath>
            </defs>
            <g clipPath={`url(#c${k})`}>
            <circle r="8.6" fill={`url(#g${k})`}/>
            <path d="M-9 -8.2Q0 -5.999999999999999 9 -8.2V-6.699999999999999Q0 -4.499999999999999 -9 -6.699999999999999Z" fill="#8a4c9c" opacity="0.34"/>
            <path d="M-9 -5.3Q0 -3.0999999999999996 9 -5.3V-4.199999999999999Q0 -1.9999999999999991 -9 -4.199999999999999Z" fill="#fff0f6" opacity="0.45"/>
            <path d="M-9 -3.2Q0 -1.0 9 -3.2V-1.7000000000000002Q0 0.5 -9 -1.7000000000000002Z" fill="#8a4c9c" opacity="0.28"/>
            <path d="M-9 4.6Q0 6.8 9 4.6V5.8999999999999995Q0 8.1 -9 5.8999999999999995Z" fill="#8a4c9c" opacity="0.3"/>
            </g>
            </g>
            <path d="M-15.4 0A15.4 3.9 0 1 1 15.4 0A15.4 3.9 0 1 1 -15.4 0ZM-13.6 -0.45A13.6 2.3 0 1 1 13.6 -0.45A13.6 2.3 0 1 1 -13.6 -0.45Z" fill={`url(#h${k})`} fillRule="evenodd" mask={`url(#r${k})`}/>
            </g>
        </svg>
    );
}
