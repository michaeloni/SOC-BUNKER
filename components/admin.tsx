// Admin pieces shared by the four admin pages: the tab bar and each page's help panel.
// AdminTabs and the help blocks for the Admin pages.

import type { Setting } from '../lib/db';
import { MIN_OWNERS } from '../lib/roles';
import { SEATS } from '../lib/data/admin';

export type AdminTab = 'people' | 'settings' | 'messages' | 'log' | 'data';

const TABS: { key: AdminTab | 'health'; label: string; href: string; soon?: boolean }[] = [
  { key: 'people', label: 'People', href: '/admin/people' },
  { key: 'settings', label: 'Settings', href: '/admin/settings' },
  { key: 'messages', label: 'Messages', href: '/admin/messages' },
  { key: 'log', label: 'Change log', href: '/admin/log' },
  { key: 'data', label: 'Data and backups', href: '/admin/data' },
  { key: 'health', label: 'Health', href: '#', soon: true },
];

export function AdminTabs({ active }: { active: AdminTab }) {
  return (
    <nav className="seg tabs-seg" aria-label="Admin sections">
      {TABS.map((t) =>
        t.soon ? (
          <span key={t.key} className="seg-item soon" aria-disabled="true" tabIndex={0} data-tip="Not built yet. Coming in a later update.">
            {t.label}
          </span>
        ) : (
          <a key={t.key} className="seg-item" href={t.href} aria-current={t.key === active ? 'page' : undefined}>
            {t.key === active && <span className="dot"></span>}
            {t.label}
          </a>
        ),
      )}
    </nav>
  );
}

export const peopleHelp = {
  title: 'People',
  guide: '/help/admin/people',
  body: (
    <>
      <p>Everyone who can sign in to the app, with their role.</p>
      <ul>
        <li>
          <b>Add someone</b> with their email and a role. BUNKER adds them to the Cloudflare sign-in list itself; if it can’t, the message says so and you add them in Cloudflare by hand. Then send them the app’s address. They sign in with Google or a
          one-time code emailed to them; nobody gets a password.
        </li>
        <li>
          <b>Turn someone off</b> to stop them getting in. Their email also comes off the Cloudflare sign-in list (an active owner’s never does). Their past changes stay in the log, and you can turn them back on.
        </li>
        <li>There are always at least {MIN_OWNERS} owners. The app won’t let you remove or downgrade the last ones.</li>
        <li>Logins: Cloudflare’s free login wall allows {SEATS} logins in total. Turning someone off frees theirs.</li>
      </ul>
    </>
  ),
};

export const messagesHelp = {
  title: 'Messages',
  guide: '/help/contacts/messages',
  body: (
    <>
      <p>The wording for <b>Write a message</b> on each contact’s page. Words in curly brackets fill in from the contact and the deal picked there.</p>
      <ul>
        <li>A word with nothing to fill shows as [artist] in the message, so it’s clear what to add before sending.</li>
        <li><b>For</b> decides which message a contact page starts on: agents and managers start on the first agent message.</li>
        <li>The app never sends these. Every change is written to the Change log.</li>
      </ul>
    </>
  ),
};

export const settingsHelp = {
  title: 'Settings',
  guide: '/help/admin/settings',
  body: (
    <>
      <p>The shared numbers every tool uses. Each one shows who last changed it and when.</p>
      <ul>
        <li>
          <b>Money and SOC Fund settings</b> ask you to confirm and show the old and new value before saving.
        </li>
        <li>
          <b>Settled events never change.</b> Each settlement keeps the rates it used, so changing the tax rate today
          doesn’t rewrite last month.
        </li>
        <li>Every change is written to the Change log.</li>
      </ul>
    </>
  ),
};

export const logHelp = {
  title: 'Change log',
  guide: '/help/admin/change-log',
  body: (
    <>
      <p>One row for every change anyone makes, newest first: who, when, which tool and what changed.</p>
      <ul>
        <li>Filter by person or tool to find a change.</li>
        <li>Nobody can edit or delete the log, including owners.</li>
        <li>Undo from the log arrives in admin phase 2. Until then, change the value back by hand; that is logged too.</li>
      </ul>
    </>
  ),
};

export const dataHelp = {
  title: 'Data and backups',
  guide: '/help/admin/backups',
  body: (
    <>
      <p>Download everything, and see how the data is protected.</p>
      <ul>
        <li>
          <b>JSON</b> is the full copy, good for a restore or for handing to a developer.
        </li>
        <li>
          <b>CSV</b> opens in Excel, Numbers or Google Sheets, one file per table.
        </li>
        <li>
          <b>Time Travel</b>: Cloudflare can rewind the whole database to any minute in the recent past. The owner’s
          handbook explains how.
        </li>
      </ul>
    </>
  ),
};

export const GROUPS: { key: string; title: string; blurb: string }[] = [
  { key: 'money', title: 'Money', blurb: 'Used by the Deal Desk for offers and settlements.' },
  { key: 'pool', title: 'SOC Fund', blurb: 'How the SOC Fund and backers are paid back.' },
  { key: 'radar', title: 'Touring near us', blurb: 'When the weekly digest goes out and what counts as act-now.' },
  { key: 'contacts', title: 'Contacts', blurb: 'When a contact is marked as gone quiet.' },
  { key: 'promo', title: 'Promo kit', blurb: 'Defaults for tracking links.' },
];

export function Field({ s }: { s: Setting }) {
  const id = `s-${s.key.replace('.', '-')}`;
  if (s.kind === 'choice') {
    const list: { value: string; label: string }[] = s.choices ? JSON.parse(s.choices) : [];
    return (
      <select className="in" id={id} name="value" defaultValue={s.value}>
        {list.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    );
  }
  if (s.kind === 'bool') {
    return (
      <span className="sw2">
        <input type="hidden" name="value" value="0" />
        <input type="checkbox" id={id} name="value" value="1" defaultChecked={s.value === '1'} />
        <span>On</span>
      </span>
    );
  }
  const pre = s.kind === 'money' ? '$' : null;
  const post = s.kind === 'percent' ? '%' : null;
  return (
    <span className={`affix${pre ? ' has-pre' : ''}${post ? ' has-post' : ''}`}>
      {pre && <span className="pre">{pre}</span>}
      <input
        className="in num"
        id={id}
        name="value"
        defaultValue={s.value}
        inputMode={s.kind === 'percent' || s.kind === 'money' || s.kind === 'number' ? 'decimal' : undefined}
      />
      {post && <span className="post">{post}</span>}
    </span>
  );
}
