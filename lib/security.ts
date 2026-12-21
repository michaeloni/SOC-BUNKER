// Security headers for the pages Next.js draws. The Hono pages set their own (src/index.tsx);
// these match them, plus a fresh nonce per request for the inline scripts Next.js adds.
// custom-worker.ts applies this on Cloudflare. (Next.js's own proxy.ts could do the same job,
// but on Cloudflare it is still experimental; on another host such as Vercel, move this there.)

/** The addresses Next.js draws itself. Add each tool's addresses here as it moves. */
export function isNextPage(pathname: string): boolean {
  return (
    pathname === '/' ||
    pathname === '/shows' ||
    pathname.startsWith('/shows/') ||
    // Contacts pages only; its saves, export and starter list are still Hono's.
    /^\/contacts(\/(people|covers|new|[0-9]+))?$/.test(pathname) ||
    // Tour radar pages only; its saves are still Hono's.
    /^\/radar(\/digest|\/dates\/[0-9]+)?$/.test(pathname) ||
    // Promo kit pages only; its saves and QR codes are still Hono's.
    /^\/promo(\/[0-9]+)?$/.test(pathname) ||
    // Deal Desk pages; its saves are still Hono's.
    /^\/deals(\/pool|\/[0-9]+)?$/.test(pathname) ||
    // Admin pages; its saves and downloads are still Hono's.
    /^\/admin\/(people|settings|log|data)$/.test(pathname) ||
    // Help center and its guides.
    /^\/help(\/.+)?$/.test(pathname)
  );
}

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
 * Wraps the app: for Next.js pages, hands Next.js a nonce (it reads it from the request's
 * Content-Security-Policy header and puts it on its scripts) and adds the headers to the reply.
 */
export async function withSecurity(req: Request, next: (req: Request) => Promise<Response>): Promise<Response> {
  if (!isNextPage(new URL(req.url).pathname)) {
    // Saves, downloads and redirects (route files, and Hono's answers): same headers as the pages, with a policy that needs no nonce.
    const res = await next(req);
    const out = new Response(res.body, res);
    if (!out.headers.has('Content-Security-Policy')) {
      out.headers.set(
        'Content-Security-Policy',
        "default-src 'self'; style-src 'self' https://fonts.googleapis.com; style-src-attr 'unsafe-inline'; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; script-src 'self'; frame-ancestors 'none'",
      );
    }
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) if (!out.headers.has(k)) out.headers.set(k, v);
    return out;
  }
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
  // can't delete a cookie itself, so it goes here.
  if (/(^|;\s*)flash=/.test(req.headers.get('cookie') ?? '') && req.method === 'GET') {
    out.headers.append('Set-Cookie', 'flash=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax');
  }
  return out;
}
