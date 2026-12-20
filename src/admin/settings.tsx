/** @jsxImportSource hono/jsx */
import { Hono } from 'hono';
import type { AppEnv } from '../lib/types';
import { render, flash, takeFlash } from '../lib/page';
import { AdminTabs, Card, FlashBanner, When } from '../views/parts';
import { allSettings, cleanSetting, logStatement, showSetting, type Setting } from '../lib/db';

const GROUPS: { key: string; title: string; blurb: string }[] = [
  { key: 'money', title: 'Money', blurb: 'Used by the Deal Desk for offers and settlements.' },
  { key: 'pool', title: 'Pool', blurb: 'How the SOC pool and backers are paid back.' },
  { key: 'radar', title: 'Tour radar', blurb: 'When the weekly digest goes out and what counts as act-now.' },
  { key: 'contacts', title: 'Contacts', blurb: 'When a contact is marked as gone quiet.' },
  { key: 'promo', title: 'Promo kit', blurb: 'Defaults for tracking links.' },
];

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

function Field({ s }: { s: Setting }) {
  const id = `s-${s.key.replace('.', '-')}`;
  if (s.kind === 'choice') {
    const list: { value: string; label: string }[] = s.choices ? JSON.parse(s.choices) : [];
    return (
      <select class="in" id={id} name="value">
        {list.map((o) => (
          <option value={o.value} selected={o.value === s.value}>
            {o.label}
          </option>
        ))}
      </select>
    );
  }
  if (s.kind === 'bool') {
    return (
      <span class="sw2">
        <input type="hidden" name="value" value="0" />
        <input type="checkbox" id={id} name="value" value="1" checked={s.value === '1'} />
        <span>On</span>
      </span>
    );
  }
  const pre = s.kind === 'money' ? '$' : null;
  const post = s.kind === 'percent' ? '%' : null;
  return (
    <span class={`affix${pre ? ' has-pre' : ''}${post ? ' has-post' : ''}`}>
      {pre && <span class="pre">{pre}</span>}
      <input
        class="in num"
        id={id}
        name="value"
        value={s.value}
        inputmode={s.kind === 'percent' || s.kind === 'money' || s.kind === 'number' ? 'decimal' : undefined}
      />
      {post && <span class="post">{post}</span>}
    </span>
  );
}

const app = new Hono<AppEnv>();

app.get('/', async (c) => {
  const settings = await allSettings(c.env.DB);
  return render(
    c,
    { title: 'Admin', nav: 'admin', help },
    <>
      <AdminTabs active="settings" />
      <FlashBanner flash={takeFlash(c)} />
      <div class="stack">
        {GROUPS.map((g) => (
          <Card title={g.title}>
            <p class="lead-sm">{g.blurb}</p>
            <div class="settings">
              {settings
                .filter((s) => s.grp === g.key)
                .map((s) => (
                  <form method="post" action={`/admin/settings/${encodeURIComponent(s.key)}`} class="setting">
                    <div class="setting-text">
                      <label for={`s-${s.key.replace('.', '-')}`}>
                        <b>{s.label}</b>
                        {s.sensitive ? <span class="pill p-hold">Confirm</span> : null}
                      </label>
                      <p class="hint">{s.hint}</p>
                      <p class="who-changed">
                        {s.updated_by ? (
                          <>
                            Changed by {s.updated_by}, <When iso={s.updated_at} />
                          </>
                        ) : (
                          'Starting value'
                        )}
                      </p>
                    </div>
                    <div class="setting-input">
                      <Field s={s} />
                      <button class="btn" type="submit">
                        Save
                      </button>
                    </div>
                  </form>
                ))}
            </div>
          </Card>
        ))}
      </div>
    </>,
  );
});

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
