import type { NextConfig } from 'next';
import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // `next dev` only lets the page's own scripts load from the address it thinks it's on (localhost).
  // Opened as 127.0.0.1 instead, the page drew but never came to life: no live numbers, no + Add buttons.
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
  // `npm run dev:test` (BUNKER_TEST=1) is a second copy on port 8788 for tests, with its own build folder.
  ...(process.env.BUNKER_TEST ? { distDir: '.next-test' } : {}),
};

export default nextConfig;

// Lets `next dev` reach the local D1 database and the settings in .dev.vars,
// the same ones `wrangler dev` used.
// The test copy uses its own local data (.wrangler-test), so a test never changes what you see on 8787.
initOpenNextCloudflareForDev(process.env.BUNKER_TEST ? { persist: { path: '.wrangler-test/state/v3' } } : undefined);
