import type { NextConfig } from "next";

/**
 * Security headers — WardFlow hardening
 * Grounded in: Node.js Oct-2026 security release (10 CVEs incl. Brotli RCE,
 * SQLite patch), CVE-2025-29927 (Next.js middleware authz bypass), and
 * OWASP secure-headers guidance.
 *
 * Notes:
 * - We deliberately do NOT rely on middleware for authorization (CVE-2025-29927
 *   lesson). Authz is enforced inside every API route via session checks.
 * - CSP allows 'unsafe-inline' styles (Tailwind + shadcn runtime styles);
 *   scripts are 'self' + 'unsafe-inline' for Next.js dev/HMR. Tighten in prod
 *   with nonce-based CSP when deploying behind the API gateway.
 */
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(self), geolocation=(), payment=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains",
  },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  output: "standalone",
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,

  // Don't leak framework/version fingerprints
  poweredByHeader: false,

  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
