// The Cloudflare entry point: the Next.js app built by OpenNext, the security headers for
// Next.js pages (lib/security.ts), and the nightly timer.
// @ts-ignore: made by `opennextjs-cloudflare build`
import { default as handler } from './.open-next/worker.js';
import { scheduled } from './src/index';
import { withSecurity } from './lib/security';

export default {
  fetch(req: Request, env: Env, ctx: ExecutionContext) {
    return withSecurity(req, (r) => handler.fetch(r, env, ctx));
  },
  scheduled,
} satisfies ExportedHandler<Env>;
