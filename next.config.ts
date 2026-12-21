import type { NextConfig } from 'next';
import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // `next dev` only lets the page's own scripts load from the address it thinks it's on (localhost).
  // Opened as 127.0.0.1 instead, the page drew but never came to life: no live numbers, no + Add buttons.
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
};

export default nextConfig;

// Lets `next dev` reach the local D1 database and the settings in .dev.vars,
// the same ones `wrangler dev` used.
initOpenNextCloudflareForDev();
