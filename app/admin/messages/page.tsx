// Admin · Messages: the wording for "Write a message" on contact pages. Saves: lib/saves/adminMessages.ts.
// Data: loadMessageTemplates() in lib/data/messages.ts.

import type { Metadata } from 'next';
import { Shell } from '../../../components/Shell';
import { Card, FlashBanner, When } from '../../../components/parts';
import { AdminTabs, messagesHelp } from '../../../components/admin';
import { frame } from '../../../lib/frame';
import { pageTitle, takeFlash } from '../../../lib/session';
import { FOR_KINDS, PLACEHOLDERS, loadMessageTemplates, type MessageTemplate } from '../../../lib/data/messages';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: await pageTitle('Admin') };
}

function Fields({ m }: { m?: MessageTemplate }) {
  return (
    <>
      <div className="msg-picks">
        <label className="f">
          Name
          <input className="in" name="name" defaultValue={m?.name ?? ''} maxLength={80} required placeholder="Agent: first offer" />
        </label>
        <label className="f">
          For
          <select className="in" name="for_kind" defaultValue={m?.for_kind ?? 'any'}>
            {FOR_KINDS.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="f">
        Subject
        <input className="in" name="subject" defaultValue={m?.subject ?? ''} maxLength={200} />
      </label>
      <label className="f">
        Message
        <textarea className="in msg-body" name="body" rows={12} defaultValue={m?.body ?? ''}></textarea>
      </label>
    </>
  );
}

export default async function AdminMessages() {
  const { db, ...f } = await frame('admin');
  const [templates, flash] = await Promise.all([loadMessageTemplates(db), takeFlash()]);
  return (
    <Shell {...f} title="Admin" nav="admin" help={messagesHelp}>
      <AdminTabs active="messages" />
      <FlashBanner flash={flash} />
      <div className="stack">
        <Card title="Words that fill in">
          <p className="lead-sm">Put any of these in curly brackets in a subject or message.</p>
          <dl className="ph-list">
            {PLACEHOLDERS.map(([k, l]) => (
              <div key={k}>
                <dt>
                  <code>{`{${k}}`}</code>
                </dt>
                <dd>{l}</dd>
              </div>
            ))}
          </dl>
        </Card>
        {templates.map((m) => (
          <Card key={m.id} title={m.name} id={`m-${m.id}`}>
            <form method="post" action={`/admin/messages/${m.id}/save`} className="msg">
              <Fields m={m} />
              <div className="btns">
                <button className="btn pri" type="submit">
                  Save
                </button>
                <button
                  className="btn"
                  type="submit"
                  formAction={`/admin/messages/${m.id}/delete`}
                  data-confirm={`Delete “${m.name}”? Its words stay in the Change log.`}
                  data-confirm-ok="Delete"
                  data-danger="true"
                >
                  Delete
                </button>
                <span className="who-changed">
                  {m.updated_by ? (
                    <>
                      Changed by {m.updated_by}, <When iso={m.updated_at} />
                    </>
                  ) : (
                    'Starting wording'
                  )}
                </span>
              </div>
            </form>
          </Card>
        ))}
        <Card title="Add a message">
          <form method="post" action="/admin/messages/new" className="msg">
            <Fields />
            <div className="btns">
              <button className="btn pri" type="submit">
                Add message
              </button>
            </div>
          </form>
        </Card>
      </div>
    </Shell>
  );
}
