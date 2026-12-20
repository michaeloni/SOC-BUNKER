import type { Person } from '../lib/types';

/** Two letters for the round avatar. */
export function initials(p: Pick<Person, 'name' | 'email'>): string {
  const src = p.name || p.email.split('@')[0];
  const parts = src.split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '?') + (parts[1]?.[0] ?? '')).toUpperCase();
}
