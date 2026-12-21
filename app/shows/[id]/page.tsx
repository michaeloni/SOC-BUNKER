// One show's page: where it stands, and its radar date, deal, promo and people together.
// Data: loadShowPage() in lib/data/shows.ts.

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Shell } from '../../../components/Shell';
import { cf, getMode, pageTitle, requireCap } from '../../../lib/session';
import { getShow, loadShowPage } from '../../../lib/data/shows';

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
  const { env } = await cf();
  const s = /^[0-9]+$/.test(id) ? await getShow(env.DB, Number(id)) : null;
  return { title: await pageTitle(s ? s.name || 'Show' : 'Not here') };
}

export default async function ShowPage({ params }: Props) {
  const [s, user, mode, { env }] = await Promise.all([load(params), requireCap('tools'), getMode(), cf()]);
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
    </Shell>
  );
}
