// Who can do what. The server checks these on every page and every save;
// hiding a button is never the only lock.

export const ROLES = ['owner', 'crew', 'partner', 'street_team', 'backer'] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_INFO: Record<Role, { label: string; who: string; can: string }> = {
  owner: {
    label: 'Owner',
    who: 'Michael, Josh',
    can: 'Everything, including admin. There are always at least two, so nobody gets locked out.',
  },
  crew: {
    label: 'Crew',
    who: 'Trusted SOC helpers',
    can: 'Use every tool. No admin, no restoring backups, no changing shared numbers.',
  },
  partner: {
    label: 'Partner',
    who: 'A co-promoter or collective on a collab show',
    can: 'For their shared events only: see the offer and settlement, work on promo, see their own split.',
  },
  street_team: {
    label: 'Street team',
    who: 'Promoters for a show',
    can: 'Promo kit only, for their assigned shows. No money, no contacts.',
  },
  backer: {
    label: 'Backer',
    who: 'Friends or partners who put money into an event',
    can: 'Read-only view of their own payout for the events they backed.',
  },
};

// Roles an owner can hand out right now. Partner, street team and backer
// switch on in admin phase 2, once event assignment exists.
export const INVITABLE_ROLES: Role[] = ['owner', 'crew'];

// The fewest active owners the app will allow. Changes that would go below
// this (or below the current count, if it is already lower) are refused.
export const MIN_OWNERS = 2;

// 'site': posting to sonsofcrisis.com. Owners only for now; crew one by one later (Michael, 2026-12-24).
export type Capability = 'admin' | 'tools' | 'site' | 'help';

const CAPS: Record<Role, Capability[]> = {
  owner: ['admin', 'tools', 'site', 'help'],
  crew: ['tools', 'help'],
  partner: ['help'],
  street_team: ['help'],
  backer: ['help'],
};

export function can(role: Role, cap: Capability): boolean {
  return CAPS[role].includes(cap);
}

export function isRole(v: unknown): v is Role {
  return typeof v === 'string' && (ROLES as readonly string[]).includes(v);
}
