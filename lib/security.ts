// Security headers for every answer: a fresh nonce per request for the inline scripts Next.js adds,
// the CSP, no framing, no indexing.
// custom-worker.ts applies this on Cloudflare. (Next.js's own proxy.ts could do the same job,
// but on Cloudflare it is still experimental; on another host such as Vercel, move this there.)

export function cspFor(nonce: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}'`,
    `style-src 'self' 'nonce-${nonce}' https://fonts.googleapis.com`,
    // Bar widths are set with style="width:…" on the element.
    "style-src-attr 'unsafe-inline'",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data:",
    "frame-ancestors 'none'",
  ].join('; ');
}

export const SECURITY_HEADERS: Record<string, string> = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Origin-Agent-Cluster': '?1',
  'Referrer-Policy': 'same-origin',
  'Strict-Transport-Security': 'max-age=15552000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'X-DNS-Prefetch-Control': 'off',
  'X-Download-Options': 'noopen',
  'X-Frame-Options': 'DENY',
  'X-Permitted-Cross-Domain-Policies': 'none',
  'X-XSS-Protection': '0',
  'X-Robots-Tag': 'noindex, nofollow',
};

/**
 * Wraps the app: hands Next.js a nonce (it reads it from the request's
 * Content-Security-Policy header and puts it on its scripts) and adds the headers to the reply.
 */
export async function withSecurity(req: Request, next: (req: Request) => Promise<Response>): Promise<Response> {
  const nonce = btoa(crypto.randomUUID());
  const csp = cspFor(nonce);
  const headers = new Headers(req.headers);
  headers.set('Content-Security-Policy', csp);
  headers.set('x-nonce', nonce);
  const res = await next(new Request(req, { headers }));
  const out = new Response(res.body, res);
  out.headers.set('Content-Security-Policy', csp);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) out.headers.set(k, v);
  // The page has shown the one-time message after a save (lib/session.ts takeFlash); a page
  // can't delete a cookie itself, so it goes here (only after a page, not a redirect or a download).
  if (/(^|;\s*)flash=/.test(req.headers.get('cookie') ?? '') && req.method === 'GET' && (out.headers.get('content-type') ?? '').includes('text/html')) {
    out.headers.append('Set-Cookie', 'flash=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax');
  }
  return out;
}
