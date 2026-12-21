// "Is it up?": a plain "ok". Public, like /no-access.
export const dynamic = 'force-dynamic';

export function GET() {
  return new Response('ok', { headers: { 'content-type': 'text/plain; charset=UTF-8' } });
}
