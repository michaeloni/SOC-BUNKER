// Admin · Settings saves. A money or pool setting first goes to the "Confirm this change" page (app/admin/settings/confirm).
import { flash, type Ctx } from '../actions';
import { cleanSetting, logStatement, showSetting, type Setting } from '../../src/lib/db';


export const save = async (c: Ctx) => {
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
    return c.redirect(`/admin/settings/confirm?${new URLSearchParams({ key: s.key, value: clean.value })}`, 303);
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
};

