const isDev = process.env.NODE_ENV === 'development';

// The site loads everything from its own address, so anything else is refused.
// Next.js puts small inline scripts in its static pages, hence 'unsafe-inline'.
const csp = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src 'self' data: blob:${isDev ? ' ws:' : ''}`,
    "worker-src 'self' blob:",
    "media-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
].join('; ');

const securityHeaders = [
    { key: 'Content-Security-Policy', value: csp },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
    { key: 'Strict-Transport-Security', value: 'max-age=63072000' },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
    poweredByHeader: false,
    async headers() {
        // pictures and models rarely change: keep them in the browser for a month
        const keep = [{ key: 'Cache-Control', value: 'public, max-age=2592000, stale-while-revalidate=31536000' }];
        return [{ source: '/:path*', headers: securityHeaders }, { source: '/textures/:path*', headers: keep }, { source: '/models/:path*', headers: keep }];
    },
};

module.exports = nextConfig;
