// Promo kit content: links, the promo timeline, caption drafts and flyer specs.
// Everything is worked out from the Deal Desk event plus a few promo fields, so it stays in step.

export type PromoEvent = {
  id: number;
  name: string;
  artist: string;
  follows: string;
  date: string;
  doors: string;
  set_time: string;
  lineup: string;
  age_policy: string;
  venue_name: string;
  venue_address: string;
  city: string;
  status: string;
  tiers_json: string;
};
export type Promo = {
  event_id: number;
  slug: string;
  ticket_url: string;
  announced: number;
  budget: number;
  social_pct: number;
  print_pct: number;
  partners: string;
  plan_id: number | null;
};
export type PromoLink = { id: number; tag: string; label: string; kind: 'channel' | 'street' | 'partner'; detail: string };

const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** The URL plan's short name: three-letter month plus day, like dec19. */
export function defaultSlug(date: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  return m ? `${MON[Number(m[2]) - 1]}${m[3]}` : '';
}

/** Campaign name used in tags and reports, like mar06-2027. */
export function campaign(date: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  return m ? `${MON[Number(m[2]) - 1]}${m[3]}-${m[1]}` : 'no-date';
}

export const tagify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 40);

export const CHANNELS: { tag: string; label: string }[] = [
  { tag: 'ig-bio', label: 'Instagram bio' },
  { tag: 'ig-story', label: 'Instagram story' },
  { tag: 'ig-post', label: 'Instagram post' },
  { tag: 'tiktok', label: 'TikTok' },
  { tag: 'x', label: 'X' },
  { tag: 'text', label: 'Group chats and texts' },
  { tag: 'flyer-qr', label: 'Flyer QR code' },
];

export function eventLink(base: string, slug: string, tag?: string): string {
  const b = base.endsWith('/') ? base : `${base}/`;
  return `${b}${slug}${tag ? `?from=${encodeURIComponent(tag)}` : ''}`;
}

/** Every link for the event: the fixed channels, each partner crew, each street team member and any extras. */
export function allLinks(p: Promo, extra: PromoLink[]): { tag: string; label: string; kind: PromoLink['kind']; id?: number; detail?: string }[] {
  const out: { tag: string; label: string; kind: PromoLink['kind']; id?: number; detail?: string }[] = CHANNELS.map((c) => ({ ...c, kind: 'channel' as const }));
  for (const name of p.partners.split(',').map((s) => s.trim()).filter(Boolean)) out.push({ tag: `crew-${tagify(name)}`, label: name, kind: 'partner' });
  for (const l of extra) if (!out.some((o) => o.tag === l.tag)) out.push({ tag: l.tag, label: l.label, kind: l.kind, id: l.id, detail: l.detail });
  return out;
}

// ---------- Dates ----------

const DAY = 86400000;
export const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

export type Step = { key: string; offset: number; title: string; text: string };

/** Promo steps counted back from the show. Offsets are days before (-) or after (+) the show. */
export const TIMELINE: Step[] = [
  { key: 'billing', offset: -35, title: 'Billing approved', text: 'Get the agent’s OK on the artist name, photo and wording before anything goes out.' },
  { key: 'flyer', offset: -30, title: 'Flyer done', text: 'IG post, story and square sizes, plus the print files. Run the flyer check.' },
  { key: 'announce', offset: -28, title: 'Announce', text: 'Post the flyer, update the link in bio, send to the group chats. Switch the kit to Announced.' },
  { key: 'partners', offset: -27, title: 'Partner crews share', text: 'Send each partner crew their own link and the flyer.' },
  { key: 'print', offset: -24, title: 'Print run', text: 'Handbills, posters and QR cards. Order early enough to have them a week before street team starts.' },
  { key: 'lineup', offset: -21, title: 'Lineup reveal', text: 'Support acts and set times, if they’re confirmed.' },
  { key: 'street', offset: -14, title: 'Street team starts', text: 'Only after the announce, and only outside. Clear it with the main show’s promoter first.' },
  { key: 'price', offset: -10, title: 'Price goes up', text: 'Post before the tier changes so people buy at the lower price.' },
  { key: 'week', offset: -7, title: 'Week-of post', text: 'Reminder post and story with the date, venue and doors.' },
  { key: 'day', offset: 0, title: 'Day-of', text: 'Morning story, then a last call in the evening. Street team at the main show’s doors.' },
  { key: 'thanks', offset: 1, title: 'Thank you', text: 'Thank-you post with photos. Repoint the short link to the next show or the events page.' },
];

// ---------- Captions ----------

export type Caption = { stage: string; title: string; versions: { label: string; text: string }[] };

function niceDate(iso: string, long = false) {
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return 'date TBA';
  return d.toLocaleDateString('en-US', long ? { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' } : { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }).toUpperCase();
}

export function captions(e: PromoEvent, link: (tag: string) => string): Caption[] {
  const who = e.artist || e.name || 'TBA';
  const venue = e.venue_name || 'venue TBA';
  // The address, from the deal (filled in from the venue's contact), for messages people act on.
  const where = e.venue_address ? ` (${e.venue_address})` : '';
  const doors = e.doors ? `doors ${e.doors}` : 'doors TBA';
  const age = e.age_policy || '21+';
  const after = e.follows ? ` (after ${e.follows})` : '';
  const city = (e.city || 'Austin').split(',')[0];
  const lineup = e.lineup.trim();
  const d = niceDate(e.date);
  const dl = niceDate(e.date, true);
  const base = (tag: string) => link(tag);
  return [
    {
      stage: 'announce',
      title: 'Announce',
      versions: [
        { label: 'Instagram post', text: `SONSOFCRISIS presents the ${who} afterparty.${e.follows ? `\nafter ${e.follows}` : ''}\n${dl} · ${venue}, ${city}\n${doors} · ${age}\n\ntickets: link in bio` },
        { label: 'Story', text: `${who.toUpperCase()} AFTERPARTY\n${d} · ${venue}\ntap the link ↓` },
        { label: 'TikTok', text: `${who} afterparty in ${city} ${d.toLowerCase()} 🖤 link in bio` },
        { label: 'X', text: `${who} afterparty${after}. ${d} at ${venue}, ${city}. ${age}. ${base('x')}` },
        { label: 'Group text', text: `yo, we’re throwing the ${who} afterparty ${d.toLowerCase()} at ${venue}. ${doors}, ${age}. tickets: ${base('text')}` },
      ],
    },
    {
      stage: 'lineup',
      title: 'Lineup reveal',
      versions: [
        { label: 'Instagram post', text: `${who} afterparty lineup\n\n${lineup || '[lineup here]'}\n\n${dl} · ${venue}\nlink in bio` },
        { label: 'Story', text: `LINEUP\n${lineup || '[lineup here]'}\n${d}` },
        { label: 'X', text: `${who} afterparty lineup: ${lineup.replace(/\n+/g, ', ') || '[lineup]'}. ${d}, ${venue}. ${base('x')}` },
      ],
    },
    {
      stage: 'price',
      title: 'Price going up',
      versions: [
        { label: 'Story', text: `price goes up soon\n${who} afterparty · ${d}\ngrab yours now ↓` },
        { label: 'X', text: `last chance at the lower price for ${who} afterparty, ${d}. ${base('x')}` },
        { label: 'Group text', text: `heads up, ${who} afterparty tickets go up soon. ${base('text')}` },
      ],
    },
    {
      stage: 'week',
      title: 'Week of',
      versions: [
        { label: 'Instagram post', text: `this ${dl.split(',')[0].toLowerCase()}. ${who} afterparty.\n${venue}, ${doors}, ${age}.\nlink in bio` },
        { label: 'Story', text: `THIS WEEK\n${who} afterparty\n${d} · ${venue}` },
        { label: 'Group text', text: `${who} afterparty is this week, ${d.toLowerCase()} at ${venue}${where}. ${base('text')}` },
      ],
    },
    {
      stage: 'day',
      title: 'Day of',
      versions: [
        { label: 'Story', text: `TONIGHT\n${who} afterparty\n${venue} · ${doors}` },
        { label: 'X', text: `tonight: ${who} afterparty at ${venue}. ${doors}. ${base('x')}` },
        { label: 'Group text', text: `tonight!! ${who} afterparty at ${venue}${where}, ${doors}. ${base('text')}` },
      ],
    },
    {
      stage: 'last',
      title: 'Last call',
      versions: [
        { label: 'Story', text: `LAST CALL\nfew tickets left\n${venue} · ${doors}` },
        { label: 'Group text', text: `last few tickets for tonight: ${base('text')}` },
      ],
    },
    {
      stage: 'thanks',
      title: 'Thank you',
      versions: [
        { label: 'Instagram post', text: `thank you ${city} 🖤 ${who} afterparty at ${venue}. more soon.` },
        { label: 'X', text: `thank you to everyone who came out to the ${who} afterparty. more soon.` },
      ],
    },
  ];
}

// ---------- Flyers ----------

export const FLYER_SIZES: { name: string; size: string; note: string }[] = [
  { name: 'Instagram post', size: '1080 × 1350 px (4:5)', note: 'Keep text inside the middle 1080 × 1080 so the grid crop doesn’t cut it.' },
  { name: 'Instagram / TikTok story', size: '1080 × 1920 px (9:16)', note: 'Leave the top 250 px and bottom 340 px clear for the app’s buttons.' },
  { name: 'Square', size: '1080 × 1080 px', note: 'For reposts and partner crews.' },
  { name: 'X post', size: '1600 × 900 px (16:9)', note: 'Main text in the centre; the timeline crops the edges.' },
  { name: 'Link preview', size: '1200 × 630 px', note: 'Shows when the event link is pasted in a chat.' },
  { name: 'Handbill', size: '4 × 6 in, plus 0.125 in bleed', note: '1275 × 1875 px at 300 dpi including bleed. Keep text 0.125 in inside the trim.' },
  { name: 'Poster', size: '11 × 17 in, plus 0.125 in bleed', note: '3375 × 5175 px at 300 dpi including bleed.' },
  { name: 'QR card', size: '3.5 × 2 in, plus 0.125 in bleed', note: 'QR at least 0.8 in wide, with a white quiet zone around it.' },
];

export const FLYER_CHECKS: { key: string; label: string; field?: keyof PromoEvent | 'slug' }[] = [
  { key: 'date', label: 'Date, with the day of the week', field: 'date' },
  { key: 'venue', label: 'Venue name', field: 'venue_name' },
  { key: 'address', label: 'Venue address (or “address on ticket”)', field: 'venue_address' },
  { key: 'doors', label: 'Doors time', field: 'doors' },
  { key: 'age', label: 'Age (18+ or 21+)', field: 'age_policy' },
  { key: 'link', label: 'Short link or QR code', field: 'slug' },
  { key: 'billing', label: 'Billing approved by the agent' },
  { key: 'logo', label: 'SONSOFCRISIS logo' },
];

export const STREET_RULES = [
  'Start only after the show is announced.',
  'Stay outside the venue, on the public sidewalk. Never inside the main show.',
  'Clear it with the main show’s promoter first. Don’t hand out flyers at their doors without an OK.',
  'Take every flyer you bring back with you. No leaving stacks or posters where they aren’t allowed.',
];

export const STREET_KIT = [
  { key: 'handbills', label: 'Handbills' },
  { key: 'qrcards', label: 'QR cards' },
  { key: 'posters', label: 'Posters for allowed spots' },
  { key: 'tape', label: 'Tape and a marker' },
  { key: 'list', label: 'Who’s where and when, shared in the group chat' },
];
