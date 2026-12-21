// Contacts › Who covers…: which agent or manager to ask about an artist. Data: loadCovers().

import type { Metadata } from 'next';
import { Shell } from '../../../components/Shell';
import { Card } from '../../../components/parts';
import { PersonCard, contactsHelp } from '../../../components/contacts';
import { frame } from '../../../lib/frame';
import { pageTitle } from '../../../lib/session';
import { REL_INFO, loadCovers } from '../../../lib/data/contacts';
import { todayCentral } from '../../../lib/radar/flags';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: await pageTitle('Who covers…') };
}

type Props = { searchParams: Promise<{ artist?: string | string[] }> };

export default async function Covers({ searchParams }: Props) {
  const { db, ...f } = await frame('tools');
  const a = (await searchParams).artist;
  const artist = ((Array.isArray(a) ? a[0] : a) ?? '').trim().slice(0, 80);
  const today = todayCentral();
  const rows = await loadCovers(db, artist);
  return (
    <Shell {...f} title="Who covers…" nav="contacts" help={contactsHelp}>
      <p className="crumbs">
        <a href="/contacts">Contacts</a> / Who covers
      </p>
      <form method="get" className="card covers-search">
        <label className="f">
          <span>Artist</span>
          <span className="add-inline">
            <input className="in" name="artist" defaultValue={artist} placeholder="e.g. 2hollis" required />
            <button className="btn pri">Look up</button>
          </span>
        </label>
      </form>
      {artist && (
        <>
          <h2 className="section-title serif">{artist}</h2>
          {rows.length ? (
            <div className="contact-grid">
              {rows.map((x) => (
                <PersonCard key={x.id} c={x} today={today} why={`${REL_INFO[x.relationship].label}. Covers ${x.covers}.`} />
              ))}
            </div>
          ) : (
            <Card>
              <p>We don’t know who covers {artist} yet.</p>
              <p className="faint">Ask an agent we already talk to, then add them here so the Tour radar can show it.</p>
              <a className="btn pri mt" href={`/contacts/new?covers=${encodeURIComponent(artist)}`}>
                Add who covers {artist}
              </a>
            </Card>
          )}
        </>
      )}
    </Shell>
  );
}
