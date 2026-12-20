import type { NextConfig } from 'next';
import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare';

const nextConfig: NextConfig = {
  poweredByHeader: false,
};

export default nextConfig;

// Lets `next dev` reach the local D1 database and the settings in .dev.vars,
// the same ones `wrangler dev` used.
initOpenNextCloudflareForDev();
