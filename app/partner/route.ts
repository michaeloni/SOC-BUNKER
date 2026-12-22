// /partner on its own goes home, where a partner's shows are listed.
export const dynamic = 'force-dynamic';
export function GET() {
  return new Response(null, { status: 302, headers: { Location: '/' } });
}
