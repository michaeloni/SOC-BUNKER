// Every update adds one entry at the top. Shown in Help → What's new.
// Keep APP_VERSION in step with package.json.

export const APP_VERSION = '0.14.0';

export const WHATS_NEW: { version: string; date: string; items: string[] }[] = [
  {
    version: '0.14.0',
    date: '2026-12-25',
    items: [
      'The site: every show says where it stands. A new one is a draft, and one that’s on the site lists exactly what you changed that isn’t there yet.',
      'Preview: look at a show the way sonsofcrisis.com will show it, on your phone or a computer, before anyone else can.',
      'A short list of what’s missing before you post, like credits, the venue or a lineup, with links to fix it.',
      'What the site will get is ready: one file for everyone, and a separate one for the press kit with turnout in it. Posting itself comes next.',
    ],
  },
  {
    version: '0.13.0',
    date: '2026-12-25',
    items: [
      'The site: drag a show’s photos and clips into order, on your phone or a computer. There are buttons too, for a photo that has far to go.',
      'Pick a show’s cover and slide to the part phones should show. Any clip can become the main video; BUNKER makes the copies it needs.',
      'Take down a photo, a clip or a whole show. It’s kept for 30 days, so you can bring it back, or delete it for good yourself.',
      'Every show has a History: who changed what and when, with Undo. None of this changes sonsofcrisis.com yet; that comes in a later update.',
    ],
  },
  {
    version: '0.12.0',
    date: '2026-12-24',
    items: [
      'The site: your shows are in here now. Copy in Sept 4 and Brainrot with one button, then look through their photos, clips, credits, lineup and order, and fix any fact.',
      'Say who shot what by ticking photos. Names come from Contacts, and a new name is saved there. Photos without a credit are marked.',
      'Add a new show, from scratch or from a Deal Desk show, and send photos straight into it. Changes don’t reach sonsofcrisis.com yet; that comes in a later update.',
    ],
  },
  {
    version: '0.11.0',
    date: '2026-12-24',
    items: [
      'The site (owners): send photos and clips for sonsofcrisis.com straight from your phone. Pick as many as you like; a dropped signal or a closed page doesn’t lose what was already sent. BUNKER keeps the originals and makes the lighter copies the site uses: upright, normal colours on every screen, no location inside. Posting them to the site comes next.',
    ],
  },
  {
    version: '0.10.0',
    date: '2026-12-22',
    items: [
      'The Artist box now suggests artists from Contacts, your watchlist, the artists agents represent, and acts on past shows.',
      'Name boxes (artist, agent, venue, backer, contacts, people) no longer show the little arrow that moved the text cursor, and spell check no longer underlines names. Suggestions still appear as you type.',
      'A partner’s split now comes out of the SOC Fund’s share: the Deal Desk shows “Partners, out of the SOC Fund’s share”, and the fund’s settlement line in the ledger is after partners. Shows without a partner split are unchanged.',
      'One-step invites: adding someone in Admin › People now puts their email on the Cloudflare sign-in list, and turning them off takes it off. No more trip to Cloudflare. If BUNKER can’t reach Cloudflare, the message says so and what to do.',
      'Our own show: in the Deal Desk press + Our own show for a show SONSOFCRISIS throws itself. There’s no offer letter or agent step, acts can play for free, the show can be free, and you press Lock the plan when the lineup and budget are set. Any show can switch with Kind of show on its Offer tab.',
      'Venue takes % of tickets (Deal card): for a door split. The venue’s share is worked out from ticket money after sales tax, before our ticketing fees, and taken off before artist percentages and profit. Shows with it at 0 work out exactly as before.',
      'Flyers (not on BUNKER online yet): upload a show’s flyers on the Promo kit’s Flyers tab and pick a cover; the cover shows on the home page. Needs the picture storage switched on in Cloudflare first.',
      'New home page: your next show, what’s due this week (contact follow-ups and promo steps), the SOC Fund and your shows as cards in two rows: Coming up (booked, ones to settle first) and In the works (offers), four of each. Promo steps for one show are grouped into one line. The board of every show is now its own Shows page in the menu, and its columns no longer hide shows past 12.',
      'Shows: owners can list the partners and backers on each show, at the bottom of the show’s page. It’s the first step toward their own logins; nobody on the list can sign in yet.',
      'Backers (not switched on yet): a backer’s own view, with the shows they backed, their terms, what they’d get at a few ticket levels before the show, and the final payout and their own statement after it. New Help page: For backers.',
      'Partners (not switched on yet): a partner’s own view of each shared show, with the offer, the settlement, their split and the promo kit (editable only when you switch it on). Set a partner’s split on the show page: a % of the profit or a set payout, out of what’s left after backers. New Help page: For partners.',
      'Behind the scenes: every page, save and download now checks that partners and backers only get into their own shows, with a test that tries every door. Nothing changes for owners and crew.',
    ],
  },
  {
    version: '0.9.1',
    date: '2026-12-21',
    items: [
      'Tips: hover over an icon button or a word with a dotted line under it (Gross, Break-even, Tax rate, a backer’s Most profit and more) for a one-line explanation. On a phone, press and hold.',
      'Touring near us: the “Add the starter artists” button no longer touches the add-an-artist box.',
      'Contacts: the Log a touch and Write a message cards on a contact’s page have the same gap as every other card.',
      'The help panel slides in from the right while the page dims, and slides back out when you close it (×, Esc or a tap outside). On a phone the menu eases open. No motion if your device is set to reduce motion.',
    ],
  },
  {
    version: '0.9.0',
    date: '2026-12-21',
    items: [
      'Deal Desk: when Contacts has more than one agent for an artist (Lucy Bedroque has Greg Horbal and Hayden Coplen), the artist row offers each one as a button instead of picking for you.',
      'Promo kit: promo plans. The timeline steps are yours to change in Promo kit › Promo plans: rename steps, change their days, add or remove them, and keep more than one plan (a shorter club-night plan, say). Pick a plan at the top of a show’s Timeline tab; ticks on steps you keep stay ticked.',
      'Contacts: tidied the starter list (no street team or TrueStatus; MoonBaby, EthernetVomit and SuperHellaRad are promoters; Yomme Studios is a store). Promoters now come up as partner crew suggestions in the promo kit.',
      'Contacts: every contact has Write a message. Pick an agent first offer, a follow-up or a venue hold request, and the deal it’s about; names, date, venue, capacity and the offer fill in. Copy it or open it in your email. Nothing is sent from BUNKER. Owners edit the wording in Admin › Messages.',
      'Deal Desk templates: New event can start from a template (the first one is “Afterparty, 450 cap”, from the Dec 19 offer), and any deal can be saved as one with Save as template at the bottom of its page. A template keeps the ticket tiers, cost budgets, fees, venue and the kind of artist deal, never names, fees, dates or backers. Rename or delete them under Deal templates on the Deal Desk page.',
      'Deal Desk: the Artists card has depth. Each act sits on its own panel with its billing number, name, role and what they get at a sellout; the lead act is marked in lime.',
      'Deal Desk: the break-even gauge shows no stray dots at 0%. With no costs or artist pay yet it says so instead of “Ticket 0 of 100”, and “with VIP sold out” only shows when there’s a VIP tier.',
      'Deal Desk: more than one artist per show. Each act gets a row with role, pay (flat fee, or guarantee vs % of net), deposit and agent. Flat fees come off first; each % is of the net after them. Every artist gets their own offer letter and settlement page, and the Excel sheets and 1099 check list each one. Shows made before this read as one headliner with exactly the same numbers.',
      'Deal Desk fills in from Contacts: pick a venue and its address, capacity and terms fill in; pick an artist and their agent and email fill in, and the offer letter is addressed to them. A new venue or agent can be added to Contacts right from the deal. Only empty boxes are filled, with Undo, and nothing saves until you press Save.',
      'Backers: someone from an earlier deal gets a Use last terms button. It changes their terms only when pressed, never the amount they put in.',
      'Contacts: venues have an address, ticketed capacity and usual terms. New events start with you as the buyer. The promo kit puts the venue address in the this-week and tonight group texts and the flyer check.',
      'The move to Next.js is finished: every tool, save and download now runs on it, and the old Hono code is gone. Nothing looks or works differently.',
      'On a phone, short pages (like “Confirm this change” and “Not here”) no longer stretch the top bar.',
      'Deal Desk: deleting a draft works again after its promo kit was opened or it was locked and unlocked. Its pool lines stay in the pool’s history.',
      'Promo kit: the short name box checks letters, numbers and dashes as you type, and what you type now sits after sonsofcrisis.com/ instead of on top of it.',
      'The save bar at the bottom of the Deal Desk (like “Settled and locked.”) and the pop-up messages are easy to read again, also over the white letter and statements.',
      'The light and dark switch always switches now. Before, when the browser skipped its fade, the click could do nothing.',
      'Contacts › People: filter by relationship, follow-up (due or late, due this week, none set) and the artist someone covers, and sort by any column. In the table, click a column name to sort; click again to flip it. On a phone, use the Sort menu and the arrow next to it.',
      'Running BUNKER on your PC: opened at 127.0.0.1:8787 the page looked right but nothing worked (live numbers, + Add buttons, saving without a reload). Both 127.0.0.1 and localhost work now.',
      'Deal Desk: the live numbers and + Add buttons reconnect if the page gets redrawn after loading (a browser extension can cause that), and if they ever can’t start, the page says so instead of quietly doing nothing. The light/dark switch and phone menu got the same fix.',
      'Deal Desk: + Add tier (and + Add cost, + Add backer) work even when a browser extension changes the page, and no blank rows can sneak into a save. The GA/VIP picker is wide enough to read, and on smaller screens Tickets sits above Deal so every column fits.',
      'Plainer words: Tour radar is now Touring near us, Covers is Represents, Short name is Link name, Share by money in is Split by what they put in, and Seats used is Logins used. Settlement keeps its name (venues and agents use it) with a line explaining it.',
      'The pool is now the SOC Fund: show profits saved for future projects. Its ledger is the Fund ledger. Only the name changed; every number is the same.',
      'Admin › People: cards keep their own height when one is opened for editing, Edit looks like a button, long emails no longer break mid-word, an email isn’t shown twice when there’s no name, and the first owner shows “Set up BUNKER”.',
      'Hints under a form or its buttons (Admin › People, Promo kit, Deal Desk backers) have breathing room instead of touching the button.',
      'Excel downloads: each show’s settlement (Statements tab → Download Excel), and a yearly sheet for your accountant on the Pool ledger with every settled show, backer payout, the pool ledger and a 1099 check. They only read, and every figure matches the statements to the cent.',
      'Contacts links in more places: the Deal Desk venue, artist (with who covers them), lineup and backers, and the Promo kit street team. Each suggests names from Contacts as you type, links to the contact once saved, or offers + Add to Contacts. The money maths is unchanged.',
      'Promo kit: partner crews link to Contacts. Typing suggests the crews and collectives already there; a crew in Contacts opens its page, and a new one has a + to add it to Contacts (opens in a new tab, so nothing typed is lost).',
      'Promo kit: partner crews are chips. Type a crew and press Enter or a comma; × (or Backspace) removes one.',
      'Tour radar: on a laptop screen the filters and the date table fit without scrolling sideways; the watchlist sits below them.',
    ],
  },
  {
    version: '0.8.0',
    date: '2026-12-20',
    items: [
      'BUNKER now runs on Next.js, the same framework as the SONSOFCRISIS site. Nothing looks or works differently; the tools move over one at a time.',
      'Admin → Settings: changing a money or pool setting shows the “Confirm this change” step again, instead of a “Not here” page.',
    ],
  },
  {
    version: '0.7.0',
    date: '2026-12-20',
    items: [
      'Shows: the first page is now a board of every show, from Spotted to Settled, with the next thing to do on each.',
      'Each show has its own page with a progress bar and links to its radar date, deal, promo and people.',
      'The Deal Desk, Promo kit and radar dates show which show you’re in, with buttons to jump to the same show in another tool.',
    ],
  },
  {
    version: '0.6.2',
    date: '2026-12-20',
    items: [
      'Offer letter is now a tab in the Deal Desk, like Offer and Settlement, and shows your changes as you type.',
      'Statements is a tab too, once the offer is locked. Save as PDF still prints just the paper, with the logo.',
      'The letter’s buttons line up, and Mark as sent saves your changes along with it.',
      'Tour radar: tidier date rows (one-line dates and agents, flags stacked), and a clearer “Where it stands” card.',
      'Fixed: changing only follows, doors, set time, lineup, address, city or buyer now saves (before, it said “No changes to save”).',
    ],
  },
  {
    version: '0.6.1',
    date: '2026-12-20',
    items: [
      'Questions like “Delete this event?” now open a box in the BUNKER look instead of the browser’s pop-up.',
      'Leaving the Deal Desk with unsaved changes asks first in the same box, and a failed save keeps the warning on.',
      'Tour radar keeps your filter after Pass, Cancel or adding a date. On Sundays the digest covers the coming week.',
      'Promo kit: the ticket link shows on the Links tab, two shows can’t share a short name, and past shows say so.',
      'Turning someone off in Admin asks first. Bigger tick boxes and buttons on phones.',
    ],
  },
  {
    version: '0.6.0',
    date: '2026-12-20',
    items: [
      'Saving no longer reloads the page. You stay where you were, and anything typed in other boxes is kept.',
      'Messages pop up at the bottom of the screen and fade away. Errors stay until you close them and point at the box to fix.',
      'Undo on the pop-up after removing a link, taking an artist off the watchlist, passing on a date or archiving a contact.',
      'Promo budget defaults live in Admin → Settings; Will, Justus, Mason and Austin are in the Contacts starter list.',
    ],
  },
  {
    version: '0.5.0',
    date: '2026-12-20',
    items: [
      'Promo kit: every Deal Desk event gets one, with its show details filled in.',
      'One event link with a ?from= tag for each channel, partner crew and street team member, plus QR codes to download.',
      'Flyer sizes, safe zones and a must-have checklist; caption drafts for every step and platform.',
      'A promo timeline with real dates counted back from the show, the street team rules and roster, and the budget split.',
      'Everything is marked Draft until the show is switched to Announced.',
    ],
  },
  {
    version: '0.4.0',
    date: '2026-12-20',
    items: [
      'Contacts: one list of agents, venues, promoters, collectives and crew, as cards or a table, with search and filters.',
      'A Today screen with follow-ups due, warm contacts who have gone quiet, and Act now shows with no known agent.',
      'Log a touch in about 10 seconds, with a timeline of every conversation and quick follow-up dates.',
      'Who covers this artist? lookup, linked from the Tour radar’s Agent column. CSV export.',
      'A starter list of 27 contacts from our notes, with anything unchecked marked Unconfirmed.',
    ],
  },
  {
    version: '0.3.0',
    date: '2026-12-20',
    items: [
      'Tour radar: a watchlist of artists and their tour dates, flagged Act now, Coming up, Late, Texas run, SXSW and Changed.',
      'Send to Deal Desk starts a draft offer from a tour date in one press. Pass and Reopen keep the list clean.',
      'The weekly manual sweep (AXS, DICE, Posh, Instagram) with ticks that reset every Monday.',
      'A Monday digest to copy into the group chat.',
    ],
  },
  {
    version: '0.2.1',
    date: '2026-12-20',
    items: [
      'New look for the menu: a floating frosted panel, a lime marker on the screen you’re on, and upcoming tools grouped under Coming soon.',
      'Dark and light is now a sun/moon button at the bottom of the menu, and the page fades smoothly between them.',
      'Tidier health checks on the Deal Desk, and softer cards that ease in as a page opens.',
    ],
  },
  {
    version: '0.2.0',
    date: '2026-12-20',
    items: [
      'Deal Desk: build offers with live break-even, health checks and profit by sell-through.',
      'Settle a night: tickets sold, actual costs, what to pay the artist, and who gets what.',
      'Pool and backers: four kinds of backer deal with caps, minimums and paid-back-first, plus what-if payouts.',
      'Offer letter (Save as PDF or copy as email), artist settlement and backer statements.',
      'Pool ledger: the pool balance, written automatically when offers and settlements are locked.',
    ],
  },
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
