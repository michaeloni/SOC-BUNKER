// Every update adds one entry at the top. Shown in Help → What's new.
// Keep APP_VERSION in step with package.json.

export const APP_VERSION = '0.1.1';

export const WHATS_NEW: { version: string; date: string; items: string[] }[] = [
  {
    version: '0.1.1',
    date: '2026-12-20',
    items: ['Smaller, tighter text and spacing everywhere, so more fits on screen.'],
  },
  {
    version: '0.1.0',
    date: '2026-12-20',
    items: [
      'The base of BUNKER: sign-in through Cloudflare Access, dark and light mode, and a layout that works on phones.',
      'Admin: People (owners and crew), Settings for the shared numbers, the Change log, and exports.',
      'Help center with a ? panel on every screen.',
    ],
  },
];
