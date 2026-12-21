// The letter or statements drawn from what's in the form right now, saved or not (nothing is stored).
// public/js/deals.js posts the form here while you type; the answer is plain HTML for the page to swap in.

import { LetterDoc, StatementsDoc, letterEmail } from '../../../../../components/deals/print';
import { html } from '../../../../../components/deals/island';
import { cf, requireCap } from '../../../../../lib/session';
import { applyForm, getDeal } from '../../../../../src/deals/store';

export const dynamic = 'force-dynamic';

export async function POST(req: Request, { params }: { params: Promise<{ id: string; doc: string }> }) {
  // Like every save, it must come from the app's own pages (Hono's csrf() check does this for the other saves).
  const origin = req.headers.get('origin');
  const host = req.headers.get('host') ?? new URL(req.url).host;
  if (!origin || new URL(origin).host !== host) return new Response('Forbidden', { status: 403 });

  await requireCap('tools');
  const { id, doc } = await params;
  if (!/^[0-9]+$/.test(id) || (doc !== 'letter' && doc !== 'statements')) return new Response('Not found', { status: 404 });
  const { env } = await cf();
  const prev = await getDeal(env.DB, Number(id));
  if (!prev) return new Response('Not found', { status: 404 });
  const d = prev.status === 'settled' || prev.status === 'cancelled' ? prev : applyForm(await req.formData(), prev);
  const org = env.ORG_NAME;
  const body = doc === 'letter' ? html(<LetterDoc d={d} org={org} email={letterEmail(d, org)} />) : html(<StatementsDoc d={d} org={org} />);
  return new Response(body, { headers: { 'content-type': 'text/html; charset=UTF-8' } });
}
