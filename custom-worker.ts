// The Cloudflare entry point: the Next.js app built by OpenNext, plus the nightly timer.
// @ts-ignore: made by `opennextjs-cloudflare build`
import { default as handler } from './.open-next/worker.js';
import { scheduled } from './src/index';

export default {
  fetch: handler.fetch,
  scheduled,
} satisfies ExportedHandler<Env>;
