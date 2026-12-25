// The site's shared pieces: the ? panel, one upload in the grid, what its state says, the sending card, a show's card
// and its facts form.

import { DOWN_DAYS, fmtLength, mediaUrl, type Media } from '../lib/data/site';
import { fmtDate } from '../lib/format';
import type { ShowCard, SiteShow } from '../lib/data/siteShows';
import type { Check, Draft } from '../lib/data/sitePosts';
import { Card } from './parts';
import { PeopleList, type ContactRef } from './contactLinks';

export const siteHelp = {
  title: 'The site',
  guide: '/help/the-site/uploads',
  body: (
    <>
      <p>The shows on sonsofcrisis.com, with their photos, clips and credits. Open a show to look through it, fix a fact, say who shot what, or send more from your phone. You can also drag the photos into order, pick the cover and main video, and take something down.</p>
      <ul>
        <li>Press <b>Add photos and clips</b> and pick as many as you like.</li>
        <li>Keep the page open until it says everything is sent. After that you can close it; converting carries on by itself.</li>
        <li>If your signal drops, it waits and carries on. If the page got closed, pick the same files again and it continues where it stopped.</li>
      </ul>
      <p>Everything saves as a draft: a show’s page says what the site doesn’t have yet, and <b>Preview</b> shows how it will look there. Posting comes in the next update.</p>
      <p>
        <a href="/help/the-site/shows">Shows and credits</a>, <a href="/help/the-site/order">Order, cover and taking down</a>, <a href="/help/the-site/drafts">Drafts and preview</a>
      </p>
    </>
  ),
};

/** What an upload that isn't ready says, in a word or two. */
export function stateText(m: Media, answering: boolean, progress?: number) {
  if (m.state === 'uploading') return 'Not fully sent';
  if (m.state === 'failed') return 'Didn’t work';
  if (m.state === 'working' && progress) return `Converting ${Math.round(progress * 100)}%`;
  return m.state === 'working' && answering ? 'Converting' : 'Waiting';
}

export function MediaTile({ m, answering, progress, flag }: { m: Media; answering: boolean; progress?: number; flag?: string }) {
  const ready = m.state === 'ready';
  return (
    <li id={`media-${m.id}`}>
      <a href={`/site/${m.id}`} className="media-tile" aria-label={`${m.kind === 'photo' ? 'Photo' : 'Clip'} ${m.name}${ready ? '' : `, ${stateText(m, answering, progress)}`}`}>
        {ready ? (
          <img src={mediaUrl(m.id, m.kind === 'photo' ? '640.jpg' : 'poster.jpg')} alt="" loading="lazy" />
        ) : (
          <span className={`media-wait${m.state === 'failed' ? ' neg' : ''}`}>
            <b>{stateText(m, answering, progress)}</b>
            <small>{m.name}</small>
          </span>
        )}
        {ready && m.seconds != null && <span className="media-len">{fmtLength(m.seconds)}</span>}
        {flag && <span className="media-flag">{flag}</span>}
      </a>
    </li>
  );
}

/** The question before something is taken down. Until BUNKER posts to the site, it only comes off here: say so. */
export const downQuestion = (what: string, onSite: boolean) =>
  `Take ${what} down? It’s kept for ${DOWN_DAYS} days, so you can bring it back.${onSite ? ' It stays on sonsofcrisis.com for now: BUNKER can’t change the site yet.' : ''}`;

/** The button that sends photos and clips (public/js/site-upload.js). With `show`, they go straight into it. */
export function SendCard({ on, show }: { on: boolean; show?: number }) {
  if (!on) return <div className="flash flash-info">Storage for the site isn’t switched on yet. The steps are in the owner’s handbook, “Switch on The site”.</div>;
  return (
    <section className="card send" id="send" data-show={show}>
      <div className="send-pick">
        <label className="btn pri">
          <input type="file" multiple accept="image/*,video/*,.heic,.heif,.mov" className="visually-hidden" id="send-files" />
          Add photos and clips
        </label>
        <p className="small muted">Photos up to 100 MB, clips up to 4 GB.</p>
      </div>
      {/* Filled in by site-upload.js; innerHTML keeps React from checking it. */}
      <div className="send-now" id="send-now" aria-live="polite" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: '' }} />
    </section>
  );
}

/** Copies a show's photos and clips from the site. public/js/site-shows.js keeps it going by itself. */
export function CopyForm({ id, name, done }: { id: number; name: string; done: number }) {
  return (
    <form method="post" action={`/site/shows/${id}/copy`} className="copying" data-copy="">
      <div>
        <b>{name}</b>
        <p className="small muted" data-copy-text="" aria-live="polite">
          {done ? `${done} copied so far.` : 'Its photos and clips still have to be copied from the site.'}
        </p>
        <div className="track">
          <b />
        </div>
      </div>
      <button className="btn sm">Copy</button>
    </form>
  );
}

/** Where the show stands: what the site doesn't have yet, what to look at first, and the preview. */
export function DraftCard({ s, draft, checks }: { s: SiteShow; draft: Draft; checks: Check[] }) {
  const same = !!draft.before && !draft.changes.length;
  return (
    <Card title={!draft.before ? 'Draft' : same ? 'Same as on the site' : 'Changes that aren’t on the site yet'} id="site-draft" className="draft-card">
      {!draft.before && <p>This show isn’t on the site. Everything you add here is saved; nobody outside BUNKER sees it.</p>}
      {(draft.changes.length > 0 || checks.length > 0) && (
        <div className="draft-cols">
          {draft.changes.length > 0 && (
            <ul>
              {draft.changes.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          )}
          {checks.length > 0 && (
            <div>
              <h4>Worth a look before posting</h4>
              <ul>
                {checks.map((x) => (
                  <li key={x.text}>{x.href ? <a href={x.href}>{x.text}</a> : x.text}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      <div className="btns">
        <a className="btn" href={`/site/shows/${s.id}/preview`}>
          Preview
        </a>
        <span className="small faint">Posting comes in the next update.</span>
      </div>
    </Card>
  );
}

export const placeLine = (s: Pick<SiteShow, 'venue' | 'city'>) => [s.venue, s.city].filter(Boolean).join(', ');
export const countText = (n: number) => (n === 0 ? 'No photos or clips yet' : n === 1 ? '1 photo or clip' : `${n} photos and clips`);

export const daysText = (n: number) => (n <= 0 ? 'less than a day' : n === 1 ? '1 day' : `${n} days`);

/** `note` is what stands on the picture: a draft, or changes the site doesn’t have. */
export function ShowTile({ s, note }: { s: ShowCard; note?: string }) {
  return (
    <li>
      <a href={`/site/shows/${s.id}`} className="site-show">
        <span className="site-show-pic">
          {s.cover != null && <img src={mediaUrl(s.cover, '1280.jpg')} alt="" loading="lazy" style={{ objectPosition: s.cover_focus || undefined }} />}
          {note && <span className="media-flag">{note}</span>}
        </span>
        <span className="site-show-text">
          <b>{s.name}</b>
          <small>{[fmtDate(s.date), s.venue].filter(Boolean).join(' · ')}</small>
          <small>
            {countText(s.n)}
            {s.uncredited > 0 && <span className="warn">, {s.uncredited} without a credit</span>}
          </small>
        </span>
      </a>
    </li>
  );
}

type Facts = Partial<Omit<SiteShow, 'lineup'>> & { lineup: string[]; host?: string };

export function ShowForm({ x, action, submit, people, deals, orgName }: { x: Facts; action: string; submit: string; people: ContactRef[]; deals: { id: number; name: string; date: string }[]; orgName: string }) {
  const num = (v: number | null | undefined) => (v == null ? '' : String(v));
  return (
    <form method="post" action={action} className="form two show-form">
      <PeopleList id="site-people" people={people} />
      <PeopleList id="site-venues" people={people} kinds={['venue']} />
      <label className="f">
        Name, as on the flyer
        <input className="in" name="name" defaultValue={x.name ?? ''} required maxLength={120} spellCheck={false} autoComplete="off" />
      </label>
      <label className="f">
        Date
        <input className="in" type="date" name="date" defaultValue={x.date ?? ''} required />
      </label>
      <label className="f">
        Venue
        <input className="in" name="venue" defaultValue={x.venue ?? ''} list="site-venues" spellCheck={false} autoComplete="off" />
      </label>
      <label className="f">
        City
        <input className="in" name="city" defaultValue={x.city ?? 'Austin, TX'} spellCheck={false} />
      </label>
      <label className="f">
        Kind of night
        <input className="in" name="type" defaultValue={x.type ?? ''} placeholder="e.g. SONSOFCRISIS show, club night" />
      </label>
      <label className="f">
        Ticket link
        <input className="in" type="url" name="tickets_url" defaultValue={x.tickets_url ?? ''} placeholder="https://" pattern="https://.*" title="It has to start with https://" autoComplete="off" />
      </label>
      <fieldset className="wide-field own">
        <legend>Who hosted it?</legend>
        <label>
          <input type="radio" name="own" value="yes" defaultChecked={x.own_show !== 0} /> {orgName}
        </label>
        <label>
          <input type="radio" name="own" value="no" defaultChecked={x.own_show === 0} /> Someone else
        </label>
        <div className="form two host-only">
          <label className="f">
            Their name
            <input className="in" name="host" defaultValue={x.host ?? ''} list="site-people" placeholder="Leave empty if you don’t know yet" spellCheck={false} autoComplete="off" />
          </label>
          <label className="f">
            Their Instagram, if they’re new
            <input className="in" name="host_instagram" placeholder="@handle" spellCheck={false} autoComplete="off" autoCapitalize="none" />
          </label>
        </div>
      </fieldset>
      <label className="f wide-field">
        Lineup, one name per line, in billing order
        <textarea className="in" name="lineup" rows={Math.min(14, Math.max(5, x.lineup.length + 1))} defaultValue={x.lineup.join('\n')} spellCheck={false} />
      </label>
      <label className="f check-f wide-field">
        <input type="checkbox" name="lineup_more" value="1" defaultChecked={!!x.lineup_more} />
        <span>Names are missing: say “and more” after the lineup</span>
      </label>
      <label className="f wide-field">
        A line or two about the night
        <textarea className="in" name="note" rows={2} defaultValue={x.note ?? ''} maxLength={600} />
      </label>
      {deals.length > 0 && (
        <label className="f wide-field">
          The same show in the Deal Desk
          <select className="in" name="event_id" defaultValue={x.event_id ?? ''}>
            <option value="">Not linked</option>
            {deals.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name || 'Untitled show'}
                {d.date && `, ${fmtDate(d.date)}`}
              </option>
            ))}
          </select>
        </label>
      )}
      <fieldset className="wide-field kit">
        <legend>For the press kit only</legend>
        <p className="small muted">These numbers never go on the public site. Leave a box empty if you don’t have the real number.</p>
        <div className="form">
          <label className="f">
            Turnout
            <input className="in num" name="attendance" inputMode="numeric" defaultValue={num(x.attendance)} />
          </label>
          <label className="f">
            Capacity
            <input className="in num" name="capacity" inputMode="numeric" defaultValue={num(x.capacity)} />
          </label>
          <label className="f">
            Tickets sold
            <input className="in num" name="tickets_sold" inputMode="numeric" defaultValue={num(x.tickets_sold)} />
          </label>
        </div>
        <label className="check-f f">
          <input type="checkbox" name="attendance_est" value="1" defaultChecked={!!x.attendance_est} />
          <span>Turnout is an estimate</span>
        </label>
        <label className="f kit-in">
          Show this night in the press kit
          <select className="in" name="press_kit" defaultValue={x.press_kit == null ? '' : x.press_kit ? 'yes' : 'no'}>
            <option value="">Only if we hosted it</option>
            <option value="yes">Yes</option>
            <option value="no">No</option>
          </select>
        </label>
      </fieldset>
      <div className="form-end btns">
        <button className="btn pri">{submit}</button>
        <a className="btn ghost" href={x.id ? `/site/shows/${x.id}` : '/site'}>
          Cancel
        </a>
      </div>
    </form>
  );
}
