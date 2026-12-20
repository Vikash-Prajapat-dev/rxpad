import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The demo's nightly reset reads the seed files at run time.
  outputFileTracingIncludes: { "/api/cron/demo-reset": ["./prisma/seed-data/*.csv"] },
  async headers() {
    return [
      { source: "/(.*)", headers: securityHeaders },
      // Browsers must always check for a newer service worker.
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
};

export default createNextIntlPlugin()(nextConfig);
