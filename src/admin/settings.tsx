/** @jsxImportSource hono/jsx */
// Admin · Settings saves, and the "Confirm this change" page (a Hono page until Hono is deleted). The settings list is React: app/admin/settings.
import { Hono } from 'hono';
import type { AppEnv } from '../lib/types';
import { render, flash } from '../lib/page';
import { AdminTabs, Card } from '../views/parts';
import { cleanSetting, logStatement, showSetting, type Setting } from '../lib/db';

const help = {
  title: 'Settings',
  guide: '/help/admin/settings',
  body: (
    <>
      <p>The shared numbers every tool uses. Each one shows who last changed it and when.</p>
      <ul>
        <li>
          <b>Money and pool settings</b> ask you to confirm and show the old and new value before saving.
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

const app = new Hono<AppEnv>();

app.post('/:key', async (c) => {
  const me = c.get('user');
  const db = c.env.DB;
  const key = c.req.param('key');
  const s = await db.prepare('SELECT * FROM settings WHERE key = ?').bind(key).first<Setting>();
  if (!s) return c.notFound();

  const f = await c.req.formData();
  const all = f.getAll('value').map(String);
  const raw = s.kind === 'bool' ? (all.includes('1') ? '1' : '0') : (all[0] ?? '');
  const clean = cleanSetting(s, raw);
  if (!clean.ok) {
    flash(c, 'err', `${s.label}: ${clean.error}`);
    return c.redirect('/admin/settings');
  }
  if (clean.value === s.value) {
    flash(c, 'ok', `${s.label} is unchanged.`);
    return c.redirect('/admin/settings');
  }

  // Money and pool settings: show what will change and ask to confirm first.
  if (s.sensitive && f.get('confirm') !== 'yes') {
    return render(
      c,
      { title: 'Admin', nav: 'admin', help },
      <>
        <AdminTabs active="settings" />
        <Card title="Confirm this change" class="confirm">
          <p>
            You’re changing <b>{s.label}</b>.
          </p>
          <div class="diff">
            <div>
              <small>Now</small>
              <b class="num">{showSetting(s)}</b>
            </div>
            <span aria-hidden="true">→</span>
            <div>
              <small>New</small>
              <b class="num accent">{showSetting(s, clean.value)}</b>
            </div>
          </div>
          <p class="hint">
            Events already settled keep the old value. The change is logged and the other owners can see it in the Change
            log.
          </p>
          <form method="post" action={`/admin/settings/${encodeURIComponent(s.key)}`} class="btns">
            <input type="hidden" name="value" value={clean.value} />
            <input type="hidden" name="confirm" value="yes" />
            <button class="btn pri" type="submit">
              Yes, change it
            </button>
            <a class="btn ghost" href="/admin/settings">
              Cancel
            </a>
          </form>
        </Card>
      </>,
    );
  }

  await db.batch([
    db
      .prepare("UPDATE settings SET value = ?, updated_by = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE key = ?")
      .bind(clean.value, me.email, s.key),
    logStatement(db, {
      actor: me.email,
      tool: 'admin',
      entity: 'setting',
      entityId: s.key,
      action: 'update',
      summary: `${s.label}: ${showSetting(s)} → ${showSetting(s, clean.value)}`,
      oldValue: s.value,
      newValue: clean.value,
    }),
  ]);
  flash(c, 'ok', `${s.label} is now ${showSetting(s, clean.value)}.`);
  return c.redirect('/admin/settings');
});

export default app;
