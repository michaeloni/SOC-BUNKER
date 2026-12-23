// The Lucy Bedroque Dec 19 numbers, loaded as a practice event.
// Figures match the Deal Desk plan and mockup (sellout gross $14,125, costs $2,250, $6K vs 85%).

import type { Deal } from './store';

export function lucySample(): Omit<Deal, 'id' | 'status' | 'locked_json' | 'locked_at' | 'locked_by' | 'settled_json' | 'settled_at' | 'settled_by' | 'is_sample' | 'created_by' | 'created_at' | 'updated_at'> {
  return {
    name: 'Sample: Lucy Bedroque afterparty',
    artist: 'Lucy Bedroque',
    follows: 'Lucy Bedroque main show',
    date: '2026-12-19',
    city: 'Austin, TX',
    doors: '10:00 PM',
    set_time: '12:00 to 12:30 AM',
    lineup: 'Lucy Bedroque, support DJs',
    age_policy: '21+',
    venue_name: 'Cheer Up Charlies',
    venue_address: '900 Red River St, Austin, TX',
    capacity: 450,
    venue_terms: '',
    buyer: 'Joshua Bajowa, SONSOFCRISIS (sole proprietor)',
    agent_name: 'Greg Horbal',
    agent_email: '',
    artists: [],
    guarantee: 6000,
    artist_pct: 85,
    bonus_at: 0,
    bonus_amount: 0,
    deposit: 3000,
    ticket_fee_pct: 0,
    venue_door_pct: 0,
    own_show: 0,
    tax_mode: 'on_top',
    tax_rate: 8.25,
    pool_shares: 1,
    tiers: [
      { name: 'VIP', qty: 50, price: 50, vip: true, sold: 46 },
      { name: 'Tier 1', qty: 75, price: 20, vip: false, sold: 75 },
      { name: 'Tier 2', qty: 100, price: 25, vip: false, sold: 100 },
      { name: 'Tier 3', qty: 125, price: 30, vip: false, sold: 118 },
      { name: 'Final release', qty: 75, price: 35, vip: false, sold: 41 },
      { name: 'Door', qty: 25, price: 50, vip: false, sold: 19 },
    ],
    costs: [
      { name: 'Security', budget: 600, actual: 600, paid_by: 'SOC Fund', receipt: true },
      { name: 'Door staff', budget: 150, actual: 150, paid_by: 'SOC Fund', receipt: true },
      { name: 'Hospitality', budget: 150, actual: 120, paid_by: 'Dre', receipt: false },
      { name: 'Promo', budget: 300, actual: 300, paid_by: 'SOC Fund', receipt: true },
      { name: 'Support DJs', budget: 300, actual: 300, paid_by: 'SOC Fund', receipt: false },
      { name: 'Insurance', budget: 150, actual: 150, paid_by: 'SOC Fund', receipt: true },
      { name: 'Wristbands', budget: 50, actual: 50, paid_by: 'Dre', receipt: false },
      { name: 'Photo and video', budget: 400, actual: 400, paid_by: 'SOC Fund', receipt: false },
      { name: 'Contingency', budget: 150, actual: 0, paid_by: '', receipt: false },
    ],
    backers: [
      { name: 'SOC Fund', pool: true, amount: 2000, kind: 'pro', value: 0, max: 0, min: 0, risk: 'share', note: '' },
      { name: 'Dre', pool: false, amount: 1500, kind: 'pct', value: 25, max: 1200, min: 0, risk: 'share', note: 'Also covering hospitality and wristbands up front' },
      { name: 'Kayla', pool: false, amount: 500, kind: 'fixed', value: 10, max: 0, min: 0, risk: 'first', note: '' },
    ],
    comps: 12,
    venue_owes: 0,
    notes: 'Practice event with the Dec 19 offer numbers. Sold counts are made up.',
  };
}
