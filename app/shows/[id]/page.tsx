// One show's page: where it stands, and its radar date, deal, promo and people together.
// Data: loadShowPage() in lib/data/shows.ts.

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Shell } from '../../../components/Shell';
import { cf, getMode, pageTitle, requireCap } from '../../../lib/session';
import { getShow, loadShowPage } from '../../../lib/data/shows';
import { loadShowAccess } from '../../../lib/data/showAccess';
import { can } from '../../../lib/roles';
import { Card } from '../../../components/parts';
import { splitWords } from '../../../lib/partnerSplit';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

async function load(params: Props['params']) {
  const { id } = await params;
  if (!/^[0-9]+$/.test(id)) notFound();
  await requireCap('tools');
  const { env } = await cf();
  const page = await loadShowPage(env.DB, Number(id));
  if (!page) notFound();
  return page;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  // No notFound() here: the page itself sends people to "Not here".
  const { id } = await params;
  await requireCap('tools'); // the name is only for people who may see it
  const { env } = await cf();
  const s = /^[0-9]+$/.test(id) ? await getShow(env.DB, Number(id)) : null;
  return { title: await pageTitle(s ? s.name || 'Show' : 'Not here') };
}

export default async function ShowPage({ params }: Props) {
  const [s, user, mode, { env }] = await Promise.all([load(params), requireCap('tools'), getMode(), cf()]);
  const owner = can(user.role, 'admin');
  const access = owner ? await loadShowAccess(env.DB, s.id) : null;
  return (
    <Shell
      title={s.title}
      appName={env.APP_NAME}
      orgName={env.ORG_NAME}
      user={user}
      mode={mode}
      nav="home"
      help={{
        title: 'Show page',
        guide: '/help/shows',
        body: (
          <>
            <p>Everything about this one show in one place: where it stands, and links to its radar date, deal, promo and people.</p>
            <p>The bar shows the five steps. Click a step or a card to open that tool on this show.</p>
          </>
        ),
      }}
    >
      <p className="crumbs trail-crumbs">
        <a href="/">Shows</a>
        <span aria-hidden="true">›</span>
        <span className="here">{s.crumb}</span>
      </p>
      <div className="show-head">
        <p className="muted">
          {s.meta} <span className={`pill ${s.status.pill}`}>{s.status.label}</span>
          {s.practice && <span className="pill p-out">Practice</span>}
        </p>
        <a className="btn pri" href={s.primary.href}>
          {s.primary.label}
        </a>
      </div>

      <ol className="steps" aria-label="Where this show stands">
        {s.steps.map((x) => (
          <li key={x.key} className={`step ${x.cls}`} aria-current={x.current ? 'step' : undefined}>
            <a href={x.href}>
              <b>
                {x.label}
                {x.early && <span className="early"> · started early</span>}
              </b>
              <span>{x.caption}</span>
            </a>
          </li>
        ))}
      </ol>

      <div className="show-tiles">
        <a className="tile" href={s.radarTile.href}>
          <span className="k">
            Touring near us
            {s.radarTile.flag && <span className={`pill ${s.radarTile.flag.pill}`}>{s.radarTile.flag.label}</span>}
          </span>
          <span className="v">{s.radarTile.v}</span>
          <span className="d">{s.radarTile.d}</span>
          <span className="go">{s.radarTile.go}</span>
        </a>
        <a className="tile" href={`/deals/${s.id}`}>
          <span className="k">
            Deal Desk <span className={`pill ${s.status.pill}`}>{s.status.label}</span>
          </span>
          <span className="v">{s.dealTile.v}</span>
          <span className="d">{s.dealTile.d}</span>
          <span className="go">Open the deal →</span>
        </a>
        <a className="tile" href={`/promo/${s.id}`}>
          <span className="k">
            Promo kit
            <span className={`pill ${s.promoTile.pill}`}>{s.promoTile.label}</span>
          </span>
          <span className="v">{s.promoTile.v}</span>
          <span className="d">{s.promoTile.d}</span>
          <span className="go">{s.promoTile.go}</span>
        </a>
        <a className="tile" href={s.peopleTile.href}>
          <span className="k">People</span>
          <span className="v">{s.peopleTile.v}</span>
          <span className="d">{s.peopleTile.d}</span>
          <span className="go">{s.peopleTile.go}</span>
        </a>
      </div>

      {s.todo.length > 0 && (
        <section className="card next-up">
          <h3>Next up for this show</h3>
          <ul>
            {s.todo.map((t) => (
              <li key={t.href + t.b}>
                <a href={t.href}>{t.b}</a> {t.t}
              </li>
            ))}
          </ul>
        </section>
      )}

      {access && (
        <Card title="Partners and backers" id="access" className="access-card">
          <p className="muted">
            Who outside SOC is on this show. Partners will see this show’s offer, settlement, their split and promo kit;
            backers will see only their own money. A partner’s split is a % of the profit or a set payout, out of what’s
            left after backers are paid. <b>Nobody here can sign in yet</b>: partner and backer logins turn on in a later update.
          </p>
          {access.rows.length > 0 ? (
            <ul className="rows access-rows">
              {access.rows.map((r) => (
                <li key={r.id} className="row">
                  <span>
                    <b>{r.name || r.email}</b> <span className={`pill ${r.part === 'partner' ? 'p-info' : 'p-ok'}`}>{r.part === 'partner' ? 'Partner' : 'Backer'}</span>
                    <small className="faint block">
                      {r.name ? `${r.email} · ` : ''}
                      {r.part === 'backer' ? `Backer line: ${r.backer_line}` : `${r.can_edit ? 'Can edit the promo kit' : 'View only'} · Split: ${splitWords(r)}`}
                    </small>
                  </span>
                  <span className="btns">
                    {r.part === 'partner' && (
                      <form method="post" action={`/shows/${s.id}/access/${r.id}/split`} className="split-form">
                        <select className="in sm" name="split_kind" defaultValue={r.split_kind} aria-label={`Split for ${r.name || r.email}`}>
                          <option value="">No split</option>
                          <option value="pct">% of profit</option>
                          <option value="flat">Set payout $</option>
                        </select>
                        <input className="in sm num" name="split_value" inputMode="decimal" defaultValue={r.split_value || ''} placeholder="40" aria-label="Amount" />
                        <button className="btn sm" type="submit">
                          Save split
                        </button>
                      </form>
                    )}
                    {r.part === 'partner' && (
                      <form method="post" action={`/shows/${s.id}/access/${r.id}/edit`}>
                        <input type="hidden" name="can_edit" value={r.can_edit ? '0' : '1'} />
                        <button className="btn sm" type="submit">
                          {r.can_edit ? 'Make view only' : 'Let them edit promo'}
                        </button>
                      </form>
                    )}
                    <form method="post" action={`/shows/${s.id}/access/${r.id}/remove`}>
                      <button className="btn sm" type="submit" data-confirm={`Take ${r.name || r.email} off this show?`} data-confirm-ok="Remove">
                        Remove
                      </button>
                    </form>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="faint mt">No one yet.</p>
          )}
          <form method="post" action={`/shows/${s.id}/access/add`} className="form mt">
            <label className="f">
              Email
              <input className="in" type="email" name="email" required autoComplete="off" placeholder="name@example.com" />
            </label>
            <label className="f">
              Name
              <input className="in" spellCheck={false} name="name" autoComplete="off" placeholder="Person or crew" />
            </label>
            <label className="f">
              They are
              <select className="in" name="part" defaultValue="partner">
                <option value="partner">Partner</option>
                <option value="backer">Backer</option>
              </select>
            </label>
            <label className="f">
              Backer line (backers only)
              <select className="in" name="backer_line" defaultValue="">
                <option value="">{access.backerLines.length ? 'Pick their line' : 'No backers on the deal yet'}</option>
                {access.backerLines.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </label>
            <div className="form-end">
              <button className="btn pri" type="submit">
                Add to this show
              </button>
            </div>
          </form>
        </Card>
      )}
    </Shell>
  );
}
