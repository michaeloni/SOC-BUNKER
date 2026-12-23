// Pieces of the Promo kit pages (app/promo).

import { MAX_FLYERS, flyerUrl } from '../lib/data/files';
import { ContactHint, PeopleList } from './contactLinks';
import { Card } from './parts';
import { fmtDate } from '../lib/format';
import { money } from '../public/js/dealmath.js';
import {
  FLYER_CHECKS,
  FLYER_SIZES,
  STREET_KIT,
  STREET_RULES,
  addDays,
  campaign,
  captions,
  defaultSlug,
  eventLink,
} from '../lib/promo/content';
import type { PromoPage, Tab } from '../lib/data/promo';
import { whenText } from '../lib/promo/plans';

export const promoListHelp = {
  title: 'Promo kit',
  guide: '/help/promo-kit/start',
  body: (
    <>
      <p>Every event in the Deal Desk gets a promo kit. Pick one to get its links, captions, flyer checks and timeline.</p>
      <p>To add a show, start it in the Deal Desk (or send it there from Touring near us). It shows up here straight away.</p>
    </>
  ),
};

function CopyRow({ id, value, label }: { id: string; value: string; label?: string }) {
  return (
    <span className="copy-row">
      <input className="in mono" id={id} defaultValue={value} readOnly aria-label={label ?? 'Link'} />
      <button className="btn sm" type="button" data-copy={`#${id}`}>
        Copy
      </button>
    </span>
  );
}

function Tick({ eventId, k, done, label, tab }: { eventId: number; k: string; done: boolean; label: string; tab: Tab }) {
  return (
    <form method="post" action={`/promo/${eventId}/check`} className="tick-form">
      <input type="hidden" name="key" value={k} />
      <input type="hidden" name="tab" value={tab} />
      <button className="tick" type="submit" aria-pressed={done ? 'true' : 'false'} aria-label={done ? `Undo: ${label}` : `Done: ${label}`}>
        {done ? '✓' : ''}
      </button>
    </form>
  );
}

export function PromoTab({ tab, d }: { tab: Tab; d: PromoPage }) {
  const { e, p, base, extra, done, links, slug, tiers, today, draft, crews, people, plans, plan, steps } = d;
  const crewId = new Map(crews.map((c) => [c.name.toLowerCase(), c.id]));
  const link = (tag?: string) => (slug ? eventLink(base, slug, tag) : '');

  switch (tab) {
    case 'show':
      return (
        <div className="bento">
          <Card title="From the Deal Desk" className="span-5" action={<a href={`/deals/${e.id}`}>Edit</a>}>
            <dl className="facts one-col">
              <dt>Show</dt>
              <dd>{e.name || '—'}</dd>
              <dt>Date</dt>
              <dd>{e.date ? fmtDate(e.date) : <span className="neg">No date yet</span>}</dd>
              <dt>Venue</dt>
              <dd>{e.venue_name || <span className="neg">No venue yet</span>}</dd>
              <dt>Doors · age</dt>
              <dd>{[e.doors || 'doors TBA', e.age_policy].filter(Boolean).join(' · ')}</dd>
              <dt>After</dt>
              <dd>{e.follows || '—'}</dd>
              <dt>Lineup</dt>
              <dd className="pre-line">{e.lineup || '—'}</dd>
              <dt>Tickets from</dt>
              <dd>{tiers.length ? money(Math.min(...tiers.map((t) => Number(t.price) || 0))) : '—'}</dd>
            </dl>
          </Card>
          <Card title="Promo details" className="span-7">
            <form method="post" action={`/promo/${e.id}/save`} className="form two">
              <input type="hidden" name="tab" value="show" />
              <label className="f">
                <span>Link name</span>
                <span className="prefixed">
                  <span className="pre">{base.replace(/^https?:\/\//, '')}</span>
                  <input className="in" name="slug" defaultValue={slug} pattern="[A-Za-z0-9\-]{2,40}" title="Letters, numbers and dashes, 2 to 40 characters" placeholder={defaultSlug(e.date) || 'mar06'} />
                </span>
              </label>
              <label className="f">
                Ticket link
                <input className="in" type="url" name="ticket_url" defaultValue={p.ticket_url} placeholder="https://" />
              </label>
              {/* Not a <label>: a click on its text would press the first chip's remove button. */}
              <div className="f wide-field">
                <span id="partners-label">Partner crews</span>
                <div className="chips" data-chips>
                  {p.partners.split(',').map((s) => s.trim()).filter(Boolean).map((n) => {
                    // A crew in Contacts links to its page; one that isn't offers to add it.
                    const id = crewId.get(n.toLowerCase());
                    return (
                      <span className={`chip${id ? '' : ' chip-new'}`} key={n}>
                        {id ? (
                          <a className="chip-t" href={`/contacts/${id}`} target="_blank" rel="noopener" title="Open in Contacts (new tab)">{n}</a>
                        ) : (
                          <span className="chip-t">{n}</span>
                        )}
                        {!id && (
                          <a className="chip-add" target="_blank" rel="noopener" href={`/contacts/new?kind=collective&name=${encodeURIComponent(n)}`} title={`Add ${n} to Contacts`} aria-label={`Add ${n} to Contacts`}>+</a>
                        )}
                        <button type="button" className="chip-x" aria-label={`Remove ${n}`}>×</button>
                      </span>
                    );
                  })}
                  {/* Typed text that isn't a chip yet is still saved (partners_new). */}
                  <input className="chip-in" spellCheck={false} name="partners_new" list="crew-list" aria-labelledby="partners-label" placeholder="Add a crew, then Enter" autoComplete="off" />
                  <datalist id="crew-list">
                    {crews.map((c) => (
                      <option key={c.id} value={c.name} data-id={c.id} />
                    ))}
                  </datalist>
                  <input type="hidden" name="partners" defaultValue={p.partners} />
                </div>
              </div>
              <label className="f check-f wide-field">
                <input type="checkbox" name="announced" value="1" defaultChecked={!!p.announced} />
                <span>Announced: the show is public, so captions and links are no longer drafts</span>
              </label>
              <div className="form-end">
                <button className="btn pri">Save</button>
              </div>
            </form>
            <p className="hint mt">
              The link name follows the URL plan: month and day, like <code>{defaultSlug(e.date) || 'mar06'}</code>. The site needs a
              matching redirect to the event page.
            </p>
          </Card>
        </div>
      );
    case 'links':
      return (
        <>
          <Card title="The event link">
            {slug ? (
              <>
                <CopyRow id="main-link" value={link()} label="Event link" />
                <p className="hint mt">
                  Campaign <code>{campaign(e.date)}</code>. Every link below is this one with <code>?from=</code> added, so the site
                  can count where people came from once link tracking is switched on.
                </p>
              </>
            ) : (
              <p className="neg">Set a link name on the Show tab first.</p>
            )}
          </Card>
          <Card title="Where tickets are sold" className="mt">
            {p.ticket_url ? (
              <>
                <CopyRow id="ticket-link" value={p.ticket_url} label="Ticket link" />
                <p className="hint mt">
                  The event page sends people here. Post the event link above, not this one, so we can see where buyers came from.
                </p>
              </>
            ) : (
              <p className="neg">
                No ticket link yet. Add it on the <a href={`/promo/${e.id}`}>Show tab</a> so the event page can send people to buy.
              </p>
            )}
          </Card>
          {slug && (
            <div className="tbox mt">
              <table className="stack-mobile link-table">
                <thead>
                  <tr>
                    <th>Where</th>
                    <th>Link</th>
                    <th className="r">QR</th>
                  </tr>
                </thead>
                <tbody>
                  {links.map((l, i) => (
                    <tr key={l.tag}>
                      <td data-label="Where">
                        <div className="cell">
                          <b>{l.label}</b>
                          <small className="faint block">{l.kind === 'partner' ? 'Partner crew' : l.kind === 'street' ? 'Street team' : 'Channel'}</small>
                        </div>
                      </td>
                      <td data-label="Link">
                        <div className="cell">
                          <CopyRow id={`l${i}`} value={link(l.tag)} label={`Link for ${l.label}`} />
                        </div>
                      </td>
                      <td data-label="QR" className="r">
                        <div className="cell qr-cell">
                          <a href={`/promo/${e.id}/qr/${encodeURIComponent(l.tag)}.svg`} target="_blank" rel="noopener" title="Open QR code">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={`/promo/${e.id}/qr/${encodeURIComponent(l.tag)}.svg`} alt={`QR code for ${l.label}`} width={44} height={44} loading="lazy" />
                          </a>
                          <a className="btn sm ghost" href={`/promo/${e.id}/qr/${encodeURIComponent(l.tag)}.svg?dl=1`}>
                            Download
                          </a>
                          {l.id && l.kind === 'channel' && (
                            <form method="post" action={`/promo/${e.id}/links/${l.id}/remove`}>
                              <button className="x" aria-label={`Remove ${l.label}`}>
                                ×
                              </button>
                            </form>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Card title="Add a place" className="mt">
            <form method="post" action={`/promo/${e.id}/links`} className="form">
              <input type="hidden" name="kind" value="channel" />
              <label className="f">
                Name
                <input className="in" name="label" placeholder="e.g. Reddit r/Austin" required />
              </label>
              <label className="f">
                <span>Tag (optional)</span>
                <input className="in" name="tag" placeholder="made from the name" />
              </label>
              <div className="form-end">
                <button className="btn">Add link</button>
              </div>
            </form>
            <p className="hint mt">Partner crews come from the Show tab, and street team links from the Street team tab.</p>
          </Card>
        </>
      );
    case 'flyers':
      return (
        <div className="bento">
          <Card title="Flyers" className="span-12 flyers-card">
            {d.flyers.length > 0 ? (
              <ul className="flyer-grid">
                {d.flyers.map((x) => (
                  <li key={x.id} className={x.is_cover ? 'cover' : undefined}>
                    <a href={flyerUrl(e.id, x.id)} target="_blank" rel="noopener" className="flyer-img">
                      <img src={flyerUrl(e.id, x.id)} alt={`Flyer: ${x.name}`} loading="lazy" />
                    </a>
                    <div className="flyer-meta">
                      <span className="small">{x.is_cover ? <span className="pill p-ok">Cover</span> : x.name}</span>
                      <span className="flyer-acts">
                        {!x.is_cover && (
                          <form method="post" action={`/promo/${e.id}/flyers/${x.id}/cover`}>
                            <button className="btn sm">Make cover</button>
                          </form>
                        )}
                        <form method="post" action={`/promo/${e.id}/flyers/${x.id}/remove`} data-confirm="Remove this flyer? This can’t be undone.">
                          <button className="btn sm">Remove</button>
                        </form>
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="lead-sm">No flyers yet. The cover shows on the home page and the show’s page.</p>
            )}
            {d.flyers.length < MAX_FLYERS && (
              <form method="post" action={`/promo/${e.id}/flyers`} encType="multipart/form-data" className="flyer-up">
                <label className="f">
                  <span>Add flyers (PNG, JPG or WebP, up to 10 MB each)</span>
                  <input className="in" type="file" name="file" accept="image/png,image/jpeg,image/webp" multiple required />
                </label>
                <button className="btn pri">Upload</button>
              </form>
            )}
          </Card>
          <Card title="Must be on every flyer" className="span-5">
            <ul className="sweep">
              {FLYER_CHECKS.map((f) => {
                const known = f.field ? (f.field === 'slug' ? !!slug : !!String(e[f.field] ?? '').trim()) : true;
                return (
                  <li key={f.key} className={done.has(`flyer:${f.key}`) ? 'done' : ''}>
                    <Tick eventId={e.id} k={`flyer:${f.key}`} done={done.has(`flyer:${f.key}`)} label={f.label} tab="flyers" />
                    <span>
                      <b>{f.label}</b>
                      {!known && <small className="neg block">Not filled in yet</small>}
                      {known && f.field === 'date' && e.date && <small className="faint block">{fmtDate(e.date)}</small>}
                      {known && f.field === 'venue_name' && <small className="faint block">{e.venue_name}</small>}
                      {known && f.field === 'doors' && <small className="faint block">{e.doors}</small>}
                      {known && f.field === 'age_policy' && <small className="faint block">{e.age_policy}</small>}
                      {known && f.field === 'slug' && <small className="faint block">{link().replace(/^https?:\/\//, '')}</small>}
                    </span>
                  </li>
                );
              })}
            </ul>
          </Card>
          <Card title="Sizes and safe zones" className="span-7">
            <ul className="rows">
              {FLYER_SIZES.map((s) => (
                <li key={s.name} className="row">
                  <span>
                    <b>{s.name}</b>
                    <small>{s.note}</small>
                  </span>
                  <span className="mono small r">{s.size}</span>
                </li>
              ))}
            </ul>
            <p className="hint">
              Use the <b>Flyer QR code</b> from the Links tab on print, so scans are counted apart from Instagram.
            </p>
          </Card>
        </div>
      );
    case 'captions':
      return (
        <>
          {draft && <div className="flash flash-info">Draft: this show isn’t announced yet. Don’t post until it is.</div>}
          {!p.ticket_url && (
            <div className="flash flash-info">
              No ticket link yet. The captions point to the event page, which needs the ticket link to send people on. Add it on the{' '}
              <a href={`/promo/${e.id}`}>Show tab</a>.
            </div>
          )}
          <div className="caption-grid">
            {captions(e, (t) => link(t) || '[link]').map((cap) => (
              <Card key={cap.stage} title={cap.title} className="caption-card" action={draft ? <span className="pill p-hold">Draft</span> : undefined}>
                {cap.versions.map((v, i) => {
                  const id = `cap-${cap.stage}-${i}`;
                  return (
                    <div key={id} className="caption">
                      <div className="caption-head">
                        <span className="small muted">{v.label}</span>
                        <button className="btn sm" type="button" data-copy={`#${id}`}>
                          Copy
                        </button>
                      </div>
                      <textarea className="in" id={id} rows={Math.min(9, v.text.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 38)), 0) + 1)} aria-label={`${cap.title}, ${v.label}`} defaultValue={v.text} />
                    </div>
                  );
                })}
              </Card>
            ))}
          </div>
        </>
      );
    case 'timeline': {
      const picker = (
        <div className="plan-bar">
          {plans.length > 1 ? (
            <form method="post" action={`/promo/${e.id}/plan`} className="plan-pick">
              <label className="f">
                Promo plan
                <select className="in" name="plan_id" defaultValue={plan?.id ?? ''}>
                  {plans.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                      {x.is_default ? ' (default)' : ''}
                    </option>
                  ))}
                </select>
              </label>
              <button className="btn" type="submit">
                Use this plan
              </button>
            </form>
          ) : (
            <p className="small muted">
              Promo plan: <b>{plan?.name ?? 'Standard'}</b>
            </p>
          )}
          <a className="btn sm" href="/promo/plans">
            Edit promo plans
          </a>
        </div>
      );
      return e.date ? (
        <>
        {picker}
        <ol className="promo-timeline">
          {steps.map((s) => {
            const day = addDays(e.date, s.offset);
            const isDone = done.has(`step:${s.key}`);
            const late = !isDone && day < today;
            const now = !isDone && day >= today && day <= addDays(today, 3);
            return (
              <li key={s.key} className={`${isDone ? 'done' : ''}${late ? ' late' : ''}${now ? ' now' : ''}`}>
                <Tick eventId={e.id} k={`step:${s.key}`} done={isDone} label={s.title} tab="timeline" />
                <div className="pt-body">
                  <div className="pt-head">
                    <b>{s.title}</b>
                    <span className={`small ${late ? 'neg strong' : 'faint'}`}>
                      {fmtDate(day)} · {whenText(s.offset)}
                      {late ? ' · late' : ''}
                    </span>
                  </div>
                  <p>{s.text}</p>
                  {isDone && <small className="faint">Done by {done.get(`step:${s.key}`)!.split('@')[0]}</small>}
                </div>
              </li>
            );
          })}
        </ol>
        </>
      ) : (
        <>
          {picker}
          <Card>
            <p className="neg">Set the show date in the Deal Desk to see the timeline.</p>
          </Card>
        </>
      );
    }
    case 'street': {
      const team = extra.filter((l) => l.kind === 'street');
      return (
        <div className="bento">
          <Card title="Rules" className="span-5">
            <ol className="rules">
              {STREET_RULES.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ol>
            {draft && <p className="neg small mt">Not announced yet, so the street team can’t start.</p>}
            <h3 className="mt">What to bring</h3>
            <ul className="sweep mt">
              {STREET_KIT.map((k) => (
                <li key={k.key} className={done.has(`kit:${k.key}`) ? 'done' : ''}>
                  <Tick eventId={e.id} k={`kit:${k.key}`} done={done.has(`kit:${k.key}`)} label={k.label} tab="street" />
                  <span>
                    <b>{k.label}</b>
                  </span>
                </li>
              ))}
            </ul>
          </Card>
          <Card title={`Who’s out · ${team.length}`} className="span-7">
            {team.length ? (
              <ul className="rows">
                {team.map((m, i) => (
                  <li key={m.id} className="row street-row">
                    <span>
                      <b>{m.label}</b>
                      <small>{m.detail || 'No spot or time yet'}</small>
                      <ContactHint name={m.label} people={people} kind="crew" />
                      <CopyRow id={`st${i}`} value={link(m.tag)} label={`Link for ${m.label}`} />
                    </span>
                    <form method="post" action={`/promo/${e.id}/links/${m.id}/remove`}>
                      <input type="hidden" name="tab" value="street" />
                      <button className="x" aria-label={`Remove ${m.label}`}>
                        ×
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="faint">No one yet. Add each person so they get their own link and we can see who sold tickets.</p>
            )}
            <form method="post" action={`/promo/${e.id}/links`} className="form mt">
              <input type="hidden" name="kind" value="street" />
              <label className="f">
                Name
                <input className="in" spellCheck={false} name="label" placeholder="First name" required list="street-list" autoComplete="off" />
                <PeopleList id="street-list" people={people} kinds={['crew']} />
              </label>
              <label className="f">
                Spot and time
                <input className="in" name="detail" placeholder="e.g. Mohawk doors, 9–11 PM" />
              </label>
              <div className="form-end">
                <button className="btn">Add person</button>
              </div>
            </form>
          </Card>
        </div>
      );
    }
    case 'budget': {
      const social = (p.budget * p.social_pct) / 100;
      const print = (p.budget * p.print_pct) / 100;
      const reserve = p.budget - social - print;
      return (
        <div className="bento">
          <Card title="Budget" className="span-5">
            <form method="post" action={`/promo/${e.id}/save`} className="form one">
              <input type="hidden" name="tab" value="budget" />
              <label className="f">
                Total promo budget
                <span className="affix has-pre">
                  <span className="pre">$</span>
                  <input className="in num" name="budget" defaultValue={String(p.budget)} inputMode="decimal" />
                </span>
              </label>
              <label className="f">
                Paid social
                <span className="affix has-post">
                  <input className="in num" name="social_pct" defaultValue={String(p.social_pct)} inputMode="decimal" />
                  <span className="post">%</span>
                </span>
              </label>
              <label className="f">
                Print
                <span className="affix has-post">
                  <input className="in num" name="print_pct" defaultValue={String(p.print_pct)} inputMode="decimal" />
                  <span className="post">%</span>
                </span>
              </label>
              <div className="form-end">
                <button className="btn pri">Save</button>
              </div>
            </form>
          </Card>
          <Card title="The split" className="span-7">
            <div className="split-bar" aria-hidden="true">
              <b className="s1" style={{ width: `${Math.max(0, p.social_pct)}%` }}></b>
              <b className="s2" style={{ width: `${Math.max(0, p.print_pct)}%` }}></b>
            </div>
            <ul className="rows">
              <li className="row">
                <span>
                  <span className="key k1"></span>Paid social <small>Boosted posts and stories, mostly the week of</small>
                </span>
                <span className="num strong">{money(social)}</span>
              </li>
              <li className="row">
                <span>
                  <span className="key k2"></span>Print <small>Handbills, posters and QR cards</small>
                </span>
                <span className="num strong">{money(print)}</span>
              </li>
              <li className="row">
                <span>
                  <span className="key k3"></span>Reserve <small>Kept back for a last push or a surprise cost</small>
                </span>
                <span className={`num strong${reserve < 0 ? ' neg' : ''}`}>{money(reserve)}</span>
              </li>
            </ul>
            {reserve < 0 && <p className="neg small">Paid social and print add up to more than 100%.</p>}
            <p className="hint">
              New events start with the budget and split in Admin → Settings; change them here for this show. Put the promo total
              in the Deal Desk’s Promo cost line too, so the show’s math includes it.
            </p>
          </Card>
        </div>
      );
    }
  }
}
