// Contacts › Add a contact. The form posts to /contacts/add (Hono, through app/contacts/add/route.ts).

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

type Props = { searchParams: Promise<{ covers?: string | string[] }> };

export default async function NewContact({ searchParams }: Props) {
  const { db: _db, ...f } = await frame('tools');
  const c = (await searchParams).covers;
  const covers = ((Array.isArray(c) ? c[0] : c) ?? '').slice(0, 80);
  const flash = await takeFlash();
  return (
    <Shell {...f} title="Add a contact" nav="contacts" help={contactsHelp}>
      <p className="crumbs">
        <a href="/contacts">Contacts</a> / New
      </p>
      <FlashBanner flash={flash} />
      <Card>
        <ContactForm x={{ covers, kind: 'agent' }} action="/contacts/add" submit="Add contact" />
      </Card>
    </Shell>
  );
}
