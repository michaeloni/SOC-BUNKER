// Small helpers around the database. Every save goes through logChange.

import type { Person } from './types';

export type ChangeInput = {
  actor: string;
  tool: string;
  entity: string;
  entityId?: string | number | null;
  action: string;
  summary: string;
  oldValue?: string | null;
  newValue?: string | null;
  eventId?: string | null;
};

export function logStatement(db: D1Database, ch: ChangeInput): D1PreparedStatement {
  return db
    .prepare(
      `INSERT INTO change_log (actor, tool, entity, entity_id, action, summary, old_value, new_value, event_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      ch.actor,
      ch.tool,
      ch.entity,
      ch.entityId == null ? null : String(ch.entityId),
      ch.action,
      ch.summary,
      ch.oldValue ?? null,
      ch.newValue ?? null,
      ch.eventId ?? null,
    );
}

export async function logChange(db: D1Database, ch: ChangeInput): Promise<void> {
  await logStatement(db, ch).run();
}

export type Setting = {
  key: string;
  grp: string;
  label: string;
  kind: 'percent' | 'money' | 'number' | 'text' | 'choice' | 'bool' | 'email_list';
  value: string;
  choices: string | null;
  hint: string;
  sensitive: number;
  sort: number;
  updated_by: string | null;
  updated_at: string | null;
};

export async function allSettings(db: D1Database): Promise<Setting[]> {
  const r = await db.prepare('SELECT * FROM settings ORDER BY grp, sort').all<Setting>();
  return r.results;
}

export async function activeOwnerCount(db: D1Database): Promise<number> {
  const r = await db.prepare("SELECT COUNT(*) AS n FROM people WHERE role = 'owner' AND active = 1").first<{ n: number }>();
  return r?.n ?? 0;
}

export async function personById(db: D1Database, id: number): Promise<Person | null> {
  return db.prepare('SELECT * FROM people WHERE id = ?').bind(id).first<Person>();
}

/** Turns a stored setting value into words for people. */
export function showSetting(s: Pick<Setting, 'kind' | 'value' | 'choices'>, value = s.value): string {
  switch (s.kind) {
    case 'percent':
      return `${value}%`;
    case 'money':
      return `$${Number(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    case 'bool':
      return value === '1' ? 'On' : 'Off';
    case 'choice': {
      const list: { value: string; label: string }[] = s.choices ? JSON.parse(s.choices) : [];
      return list.find((x) => x.value === value)?.label ?? value;
    }
    case 'email_list':
      return value || 'Nobody yet';
    default:
      return value;
  }
}

/** Checks and tidies a value typed into a setting. Returns an error message or the clean value. */
export function cleanSetting(s: Setting, raw: string): { ok: true; value: string } | { ok: false; error: string } {
  const v = raw.trim();
  switch (s.kind) {
    case 'percent': {
      const n = Number(v.replace('%', ''));
      if (!Number.isFinite(n) || n < 0 || n > 500) return { ok: false, error: 'Enter a percent between 0 and 500.' };
      return { ok: true, value: String(n) };
    }
    case 'money': {
      const n = Number(v.replace(/[$,]/g, ''));
      if (!Number.isFinite(n) || n < 0) return { ok: false, error: 'Enter an amount of $0 or more.' };
      return { ok: true, value: n.toFixed(2) };
    }
    case 'number': {
      const n = Number(v);
      if (!Number.isInteger(n) || n < 0) return { ok: false, error: 'Enter a whole number.' };
      return { ok: true, value: String(n) };
    }
    case 'bool':
      return { ok: true, value: v === '1' || v === 'on' ? '1' : '0' };
    case 'choice': {
      const list: { value: string }[] = s.choices ? JSON.parse(s.choices) : [];
      if (!list.some((x) => x.value === v)) return { ok: false, error: 'Pick one of the options.' };
      return { ok: true, value: v };
    }
    case 'email_list': {
      const emails = v
        .split(',')
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean);
      const bad = emails.find((e) => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e));
      if (bad) return { ok: false, error: `“${bad}” doesn’t look like an email address.` };
      return { ok: true, value: emails.join(', ') };
    }
    default:
      if (v.length > 500) return { ok: false, error: 'Keep it under 500 characters.' };
      return { ok: true, value: v };
  }
}
