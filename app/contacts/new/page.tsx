// Contacts › Add a contact. The form posts to /contacts/add (route file app/contacts/add/route.ts).

import { KINDS, type Kind } from '../../../lib/data/contacts';
import type { Metadata } from 'next';
import { Shell } from '../../../components/Shell';
import { Card, FlashBanner } from '../../../components/parts';
import { ContactForm, contactsHelp } from '../../../components/contacts';
import { frame } from '../../../lib/frame';
import { pageTitle, takeFlash } from '../../../lib/session';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: await pageTitle('Add a contact') };
}

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function NewContact({ searchParams }: Props) {
  const { db: _db, ...f } = await frame('tools');
  const sp = await searchParams;
  const one = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v) ?? '';
  };
  const covers = one('covers').slice(0, 80);
  // ?name=&kind= prefill the form, e.g. from a new partner crew in the Promo kit.
  const name = one('name').trim().slice(0, 80);
  const kind = (KINDS as readonly string[]).includes(one('kind')) ? (one('kind') as Kind) : 'agent';
  const flash = await takeFlash();
  return (
    <Shell {...f} title="Add a contact" nav="contacts" help={contactsHelp}>
      <p className="crumbs">
        <a href="/contacts">Contacts</a> / New
      </p>
      <FlashBanner flash={flash} />
      <Card>
        <ContactForm x={{ covers, kind, name }} action="/contacts/add" submit="Add contact" />
      </Card>
    </Shell>
  );
}
