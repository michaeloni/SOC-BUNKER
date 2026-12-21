// The Cloudflare entry point: the Next.js app built by OpenNext, the security headers for
// Next.js pages (lib/security.ts), and the nightly timer.
// @ts-ignore: made by `opennextjs-cloudflare build`
import { default as handler } from './.open-next/worker.js';
import { nightlyBackup } from './lib/backup';
import { withSecurity } from './lib/security';

export default {
  fetch(req: Request, env: Env, ctx: ExecutionContext) {
    return withSecurity(req, (r) => handler.fetch(r, env, ctx));
  },
  // The nightly backup, on the schedule in wrangler.jsonc ("triggers"), once nightly backups are switched on.
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(nightlyBackup(env as never).then(() => undefined));
  },
} satisfies ExportedHandler<Env>;
