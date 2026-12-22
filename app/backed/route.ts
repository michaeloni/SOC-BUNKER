// /backed on its own goes home, where a backer's shows are listed.
export const dynamic = 'force-dynamic';
export function GET() {
  return new Response(null, { status: 302, headers: { Location: '/' } });
}
