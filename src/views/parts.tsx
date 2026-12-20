/** @jsxImportSource hono/jsx */
import type { Child } from 'hono/jsx';

export type Undo = { action: string; fields?: Record<string, string>; label?: string };
export type Flash = { kind: 'ok' | 'err'; text: string; field?: string; undo?: Undo } | null;

/** The message after a save. With JavaScript on it becomes a pop-up (see app.js); without, it shows as a banner. */
export function FlashBanner({ flash }: { flash: Flash }) {
  if (!flash) return null;
  return (
    <div
      class={`flash ${flash.kind === 'ok' ? 'flash-ok' : 'flash-err'}`}
      role={flash.kind === 'err' ? 'alert' : 'status'}
      data-toast={flash.kind}
      data-field={flash.field}
    >
      <span class="flash-text">{flash.text}</span>
      {flash.undo && (
        <form method="post" action={flash.undo.action} class="flash-undo">
          {Object.entries(flash.undo.fields ?? {}).map(([k, v]) => (
            <input type="hidden" name={k} value={v} />
          ))}
          <button class="btn sm">{flash.undo.label ?? 'Undo'}</button>
        </form>
      )}
    </div>
  );
}

export type AdminTab = 'people' | 'settings' | 'log' | 'data';

const TABS: { key: AdminTab | 'health'; label: string; href: string; soon?: boolean }[] = [
  { key: 'people', label: 'People', href: '/admin/people' },
  { key: 'settings', label: 'Settings', href: '/admin/settings' },
  { key: 'log', label: 'Change log', href: '/admin/log' },
  { key: 'data', label: 'Data and backups', href: '/admin/data' },
  { key: 'health', label: 'Health', href: '#', soon: true },
];

export function AdminTabs({ active }: { active: AdminTab }) {
  return (
    <nav class="seg tabs-seg" aria-label="Admin sections">
      {TABS.map((t) =>
        t.soon ? (
          <span class="seg-item soon" aria-disabled="true" title="Coming in admin phase 2">
            {t.label}
          </span>
        ) : (
          <a class="seg-item" href={t.href} aria-current={t.key === active ? 'page' : undefined}>
            {t.key === active && <span class="dot"></span>}
            {t.label}
          </a>
        ),
      )}
    </nav>
  );
}

export function Card(p: { title?: string; class?: string; children: Child; action?: Child }) {
  return (
    <section class={`card ${p.class ?? ''}`}>
      {(p.title || p.action) && (
        <div class="chead">
          {p.title && <h3>{p.title}</h3>}
          {p.action}
        </div>
      )}
      {p.children}
    </section>
  );
}

/** "3 hours ago" style dates, with the exact time on hover. */
export function When({ iso }: { iso: string | null }) {
  if (!iso) return <span class="faint">Never</span>;
  return (
    <time datetime={iso} title={formatExact(iso)}>
      {ago(iso)}
    </time>
  );
}

export function ago(iso: string): string {
  const s = Math.round((Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} day${d === 1 ? '' : 's'} ago`;
  return formatExact(iso);
}

export function formatExact(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    timeZone: 'America/Chicago',
    dateStyle: 'medium',
    timeStyle: 'short',
  }) + ' CT';
}
