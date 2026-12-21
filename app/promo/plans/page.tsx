// Promo plans: named promo timelines a show's promo kit can follow. Saves: lib/saves/promoPlans.ts.
// Data: loadPlans() in lib/promo/plans.ts. Add and remove step rows: public/js/promo-plans.js.

import type { Metadata } from 'next';
import { Shell } from '../../../components/Shell';
import { Card, FlashBanner, When } from '../../../components/parts';
import { PageScript } from '../../../components/PageScript';
import { frame } from '../../../lib/frame';
import { pageTitle, takeFlash } from '../../../lib/session';
import { loadPlans } from '../../../lib/promo/plans';
import type { Step } from '../../../lib/promo/content';
import { APP_VERSION } from '../../../lib/whats-new';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: await pageTitle('Promo plans') };
}

const help = {
  title: 'Promo plans',
  guide: '/help/promo-kit/plans',
  body: (
    <>
      <p>A promo plan is the list of promo steps for a show, each a number of days before or after the show date.</p>
      <p>
        Each show’s promo kit follows one plan: pick it at the top of its Timeline tab. Shows that never picked one follow
        the default. Changing a plan changes the timeline of every show on it; ticks on steps you keep stay ticked.
      </p>
    </>
  ),
};

function StepRow({ s }: { s?: Step }) {
  const when = !s ? 'before' : s.offset === 0 ? 'day' : s.offset < 0 ? 'before' : 'after';
  return (
    <div className="step-row" data-step>
      <input type="hidden" name="steps.key" defaultValue={s?.key ?? ''} />
      <label className="f step-title">
        Step
        <input className="in" name="steps.title" defaultValue={s?.title ?? ''} maxLength={80} placeholder="Flyer done" />
      </label>
      <label className="f step-days">
        Days
        <input className="in num" name="steps.days" type="number" min={0} max={365} defaultValue={s ? Math.abs(s.offset) : 7} />
      </label>
      <label className="f step-when">
        When
        <select className="in" name="steps.when" defaultValue={when}>
          <option value="before">before the show</option>
          <option value="day">on show day</option>
          <option value="after">after the show</option>
        </select>
      </label>
      <button className="ibtn sm step-x" type="button" data-remove-step aria-label="Remove step">
        ×
      </button>
      <label className="f step-text">
        What to do
        <textarea className="in" name="steps.text" rows={2} defaultValue={s?.text ?? ''} maxLength={600}></textarea>
      </label>
    </div>
  );
}

export default async function PromoPlans() {
  const { db, ...f } = await frame('tools');
  const [plans, flash] = await Promise.all([loadPlans(db), takeFlash()]);
  return (
    <Shell {...f} title="Promo plans" nav="promo" help={help}>
      <p className="crumbs">
        <a href="/promo">Promo kit</a> / Promo plans
      </p>
      <FlashBanner flash={flash} />
      <p className="lead">The promo steps for a show, counted from the show date. Each show’s Timeline tab follows one plan.</p>
      {/* The row + Add step copies. Outside every form, so it's never sent. */}
      <div hidden data-step-proto>
        <StepRow />
      </div>
      <div className="stack">
        {plans.map((p) => (
          <Card key={p.id} id={`plan-${p.id}`} title={p.name} action={p.is_default ? <span className="pill p-ok">Default</span> : undefined}>
            <form method="post" action={`/promo/plans/${p.id}/save`} className="plan-form">
              <label className="f plan-name">
                Plan name
                <input className="in" name="name" defaultValue={p.name} maxLength={80} required />
              </label>
              <div className="step-list" data-steps>
                {p.steps.map((s) => (
                  <StepRow key={s.key} s={s} />
                ))}
              </div>
              <p>
                <button className="btn sm" type="button" data-add-step>
                  + Add step
                </button>
              </p>
              <p className="hint">Steps are put in date order when you save.</p>
              <div className="btns">
                <button className="btn pri" type="submit">
                  Save plan
                </button>
                {!p.is_default && (
                  <>
                    <button className="btn" type="submit" formAction={`/promo/plans/${p.id}/default`}>
                      Make default
                    </button>
                    <button
                      className="btn"
                      type="submit"
                      formAction={`/promo/plans/${p.id}/delete`}
                      data-confirm={`Delete “${p.name}”? Shows on it will follow the default plan.`}
                      data-confirm-ok="Delete"
                      data-danger="true"
                    >
                      Delete
                    </button>
                  </>
                )}
                <span className="who-changed">
                  {p.updated_by ? (
                    <>
                      Changed by {p.updated_by}, <When iso={p.updated_at} />
                    </>
                  ) : (
                    'Starting plan'
                  )}
                </span>
              </div>
            </form>
          </Card>
        ))}
        <Card title="Add a plan">
          <form method="post" action="/promo/plans/new" className="tpl-save-row">
            <label className="f">
              Name
              <input className="in" name="name" maxLength={80} required placeholder="Club night, 3 weeks" />
            </label>
            <label className="f">
              Start as a copy of
              <select className="in" name="copy_from" defaultValue={plans[0]?.id}>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn pri" type="submit">
              Add plan
            </button>
          </form>
        </Card>
      </div>
      <PageScript src="promo-plans.js" version={APP_VERSION} />
    </Shell>
  );
}
