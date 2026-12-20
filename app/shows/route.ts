// /shows on its own goes to the board, which is the home page.
export const dynamic = 'force-dynamic';
export function GET() {
  return new Response(null, { status: 302, headers: { Location: '/' } });
}
