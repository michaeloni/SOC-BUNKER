// The bridge between Next.js and the Hono app in src/.
// Any address that has no Next.js page yet lands here and is answered by Hono,
// exactly as before the move. When a tool moves to Next.js, its pages take over
// and Hono never sees those addresses again. See docs/CODEBASE.md.
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { app } from '../src/index';

export async function legacy(req: Request): Promise<Response> {
  const { env, ctx } = await getCloudflareContext({ async: true });
  return app.fetch(withRealHost(req), env as never, ctx as never);
}

// `next dev` reports every address as localhost, even when the browser used
// 127.0.0.1. Hono's save check compares the page's address with the request's,
// so give Hono the address the browser actually used (the Host header).
function withRealHost(req: Request): Request {
  const url = new URL(req.url);
  const host = req.headers.get('host');
  if (!host || host === url.host) return req;
  url.host = host;
  const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
  return new Request(url, {
    method: req.method,
    headers: req.headers,
    body: hasBody ? req.body : null,
    redirect: 'manual',
    // @ts-expect-error: needed by Node when passing a body stream along
    duplex: hasBody ? 'half' : undefined,
  });
}
