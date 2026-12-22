// One event's promo kit, seven tabs chosen by ?tab=. Data: loadPromoPage() in lib/data/promo.ts.
// Saves and QR codes are route files under app/promo (lib/saves/promo.ts).

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Shell } from '../../../components/Shell';
import { FlashBanner } from '../../../components/parts';
import { PromoTab } from '../../../components/promo';
import { ShowTrail } from '../../../components/trail';
import { cf, getMode, pageTitle, requireCap, requireShow, takeFlash } from '../../../lib/session';
import { TABS, TAB_HELP, loadPromoPage, type Tab } from '../../../lib/data/promo';
import { loadTrail } from '../../../lib/data/shows';
import { fmtDate } from '../../../lib/format';
import { can } from '../../../lib/roles';
import { guestMay } from '../../../lib/showGate';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string | string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  // No notFound() here: the page itself sends people to "Not here". And no row is created here.
  const { id } = await params;
  // The name is only for people who may see this show.
  if (/^[0-9]+$/.test(id)) await requireShow(Number(id), 'promo-view');
  else await requireCap('tools');
  const { env } = await cf();
  const e = /^[0-9]+$/.test(id) ? await env.DB.prepare('SELECT name FROM events WHERE id = ?').bind(Number(id)).first<{ name: string }>() : null;
  return { title: await pageTitle(e ? e.name || 'Promo kit' : 'Not here') };
}

export default async function PromoPage({ params, searchParams }: Props) {
  const { id } = await params;
  if (!/^[0-9]+$/.test(id)) notFound();
  const q = await searchParams;
  const [user, mode, { env }, flash] = await Promise.all([requireShow(Number(id), 'promo-view'), getMode(), cf(), takeFlash()]);
  const d = await loadPromoPage(env.DB, Number(id));
  if (!d) notFound();
  const { e, draft } = d;
  const tab = (TABS.find((t) => t.key === q.tab)?.key ?? 'show') as Tab;
  // A partner (lib/showGate.ts) sees this show's kit; they can change it only with editing switched on for them.
  const guest = !can(user.role, 'tools');
  const canEdit = !guest || (await guestMay(env, user, e.id, 'promo-edit'));
  const trail = guest ? null : await loadTrail(env.DB, e.id, 'promo');

  return (
    <Shell
      title={e.name || 'Promo kit'}
      appName={env.APP_NAME}
      orgName={env.ORG_NAME}
      user={user}
      mode={mode}
      nav="promo"
      help={{ title: `Promo kit · ${TABS.find((t) => t.key === tab)!.label}`, guide: '/help/promo-kit/start', body: <p>{TAB_HELP[tab]}</p> }}
    >
      {trail && <ShowTrail t={trail} />}
      {guest && (
        <p className="crumbs trail-crumbs">
          <a href="/">Your shows</a>
          <span aria-hidden="true">›</span>
          <a href={`/partner/${e.id}`}>{e.name || 'Show'}</a>
          <span aria-hidden="true">›</span>
          <span className="here">Promo kit{canEdit ? '' : ' · view only'}</span>
        </p>
      )}
      <FlashBanner flash={flash} />
      <div className="deal-meta btns">
        <span className={`pill ${draft ? 'p-hold' : 'p-ok'}`}>{draft ? 'Draft' : 'Announced'}</span>
        <span className="small muted">{[e.date && fmtDate(e.date), e.venue_name].filter(Boolean).join(' · ')}</span>
      </div>
      <nav className="seg tabs-seg promo-tabs" aria-label="Promo kit sections">
        {TABS.map((t) => (
          <a key={t.key} className="seg-item" href={`/promo/${e.id}?tab=${t.key}`} aria-current={t.key === tab ? 'page' : undefined}>
            {t.label}
          </a>
        ))}
      </nav>
      {guest ? (
        // Partners: links into owners' tools are hidden (the server refuses them anyway); view only disables every control.
        <fieldset className="guest-view" disabled={!canEdit}>
          <PromoTab tab={tab} d={d} />
        </fieldset>
      ) : (
        <PromoTab tab={tab} d={d} />
      )}
    </Shell>
  );
}
