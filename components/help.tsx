// The help center: one guide per feature, written as React. Add a guide here whenever a feature ships:
// a feature isn't done until its help is written. Drawn by app/help/ (list and one guide).

import type { ReactNode } from 'react';
import { can, ROLE_INFO, ROLES, type Capability, type Role } from '../lib/roles';
import { WHATS_NEW } from '../lib/whats-new';

export type HelpPage = {
  slug: string; // the address after /help/
  title: string;
  section: 'Start here' | 'Deal Desk' | 'Touring near us' | 'Contacts' | 'Promo kit' | 'The site' | 'Admin guide' | 'About the app';
  summary: string;
  needs?: Capability; // who can see it (default: everyone signed in)
  body: () => ReactNode;
};

/** The guides this role may see. */
export const visibleHelp = (role: Role) => HELP.filter((p) => !p.needs || can(role, p.needs));

export const HELP: HelpPage[] = [
  {
    slug: 'shows',
    title: 'Shows',
    section: 'Start here',
    needs: 'tools',
    summary: 'How the tools fit together: one board of every show, and one page per show.',
    body: () => (
      <>
        <p>
          Everything in BUNKER is about a show. The tools are steps of it: <b>Touring near us</b> spots a date, the{' '}
          <b>Deal Desk</b> makes and locks the offer, the <b>Promo kit</b> sells it, and the Deal Desk settles it.{' '}
          <b>Contacts</b> are the people at each step.
        </p>
        <h2>The board</h2>
        <p>
          <b>Shows</b> (in the menu, or “See the board” on the home page) has five columns. A show moves along by itself as you work:
        </p>
        <ul>
          <li><b>Spotted:</b> open radar dates worth an offer (Act now, Late, Coming up, SXSW, Texas run).</li>
          <li><b>Offer:</b> a Deal Desk event that is a draft or has been sent.</li>
          <li><b>Booked:</b> the offer is locked.</li>
          <li><b>Promo:</b> booked and announced in the Promo kit.</li>
          <li><b>Settled:</b> the settlement is locked. Settled shows leave the board 60 days after the night.</li>
        </ul>
        <p>Each card says the one next thing to do. Cancelled shows are left off the board but stay in the Deal Desk.</p>
        <h2>A show’s page</h2>
        <p>
          Click a show to open its page. The bar shows the five steps (a step started early, like promo before booking,
          says so). Under it are cards for its radar date, deal, promo and people, and a short <b>Next up</b> list. Click
          any of them to open that tool on this show.
        </p>
        <h2>Finding your way back</h2>
        <p>
          Inside the Deal Desk, Promo kit and a radar date, the top of the page shows which show you’re in, like{' '}
          <i>Shows › 2hollis, Feb 27 › Deal Desk</i>. The lime name takes you to the show’s page, and the buttons under it
          jump to the same show in another tool.
        </p>
        <p>A radar date joins a show when you press Send to Deal Desk. The promo kit joins it the first time you open it.</p>
        <h2>Partners and backers on a show</h2>
        <p>
          Owners see a <b>Partners and backers</b> card at the bottom of a show’s page. Add someone’s email and say whether
          they’re a partner or a backer. A backer is matched to their line on the deal, so add them on the deal’s SOC Fund
          and backers tab first. A partner is view only until you press <b>Let them edit promo</b>.
        </p>
        <p>
          Nobody on this list can sign in yet. The locks are in place: every page, save and download now checks that a
          partner or backer only gets into their own shows, and a test tries every door. Their logins turn on in a later update.
        </p>
      </>
    ),
  },
  {
    slug: 'getting-started',
    title: 'Getting started',
    section: 'Start here',
    summary: 'Signing in, finding your way around, saving, and dark or light mode.',
    body: () => (
      <>
        <h2>Signing in</h2>
        <p>
          Open bunker.sonsofcrisis.com, type your email and enter the one-time code it sends you. There are no passwords.
          Only people an owner has added can get in.
        </p>
        <h2>Finding your way around</h2>
        <p>
          The menu on the left (the ☰ button at the top on a phone) lists the tools you can use. For owners and crew, the
          first page is <b>Home</b>: the next show, what’s due this week, the SOC Fund and your shows as cards. <b>Shows</b>
          has every show on one board, and a page for each show that links its radar date, deal, promo and people. See{' '}
          <a href="/help/shows">Shows</a>.
        </p>
        <p>
          Every screen has a <b>?</b> button at the top right. It explains what the screen is for and links to the full
          guide here.
        </p>
        <h2>Tips</h2>
        <p>
          Hover over an icon button, or a word with a dotted line under it (like <b>Gross</b> or <b>Break-even</b>), and a
          short note explains it. On a phone, press and hold for half a second; let go to close it. With a keyboard, Tab
          to it.
        </p>
        <h2>Saving and messages</h2>
        <p>
          Saving doesn’t reload the page. You stay where you were, only the part you changed updates, and anything you’ve
          typed in other boxes is kept. A short message pops up at the bottom of the screen and fades away.
        </p>
        <p>
          If something didn’t save, the message stays until you close it and the box to fix turns red. If your signal
          drops, nothing you typed is lost: try again once you’re back online. Some messages have an <b>Undo</b> button,
          for example after removing a link or archiving a contact.
        </p>
        <p>
          Anything that deletes, locks or turns someone off asks first in a box in the middle of the screen. Press the
          button to go ahead, or Cancel, Esc or tap outside the box to back out. Leaving the Deal Desk with unsaved changes
          asks the same way.
        </p>
        <h2>Dark and light</h2>
        <p>The app is dark by default. Switch with the sun or moon button at the bottom of the menu, next to your name. It remembers your choice.</p>
      </>
    ),
  },
  {
    slug: 'roles',
    title: 'Roles explained',
    section: 'Start here',
    summary: 'The five roles and what each one can see.',
    body: () => (
      <>
        <p>Each person has one role. The app checks it on every page and every save, not just by hiding buttons.</p>
        <div className="tbox">
          <table className="stack-mobile">
            <thead>
              <tr>
                <th>Role</th>
                <th>Who</th>
                <th>What they can do</th>
              </tr>
            </thead>
            <tbody>
              {ROLES.map((r) => (
                <tr key={r}>
                  <td data-label="Role">
                    <b>{ROLE_INFO[r].label}</b>
                  </td>
                  <td data-label="Who">{ROLE_INFO[r].who}</td>
                  <td data-label="What they can do">{ROLE_INFO[r].can}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          Right now owners can add Owners and Crew. Partner, street team and backer roles switch on once events exist,
          because those people only see the events an owner adds them to.
        </p>
      </>
    ),
  },
  {
    slug: 'partners',
    title: 'For partners',
    section: 'Start here',
    summary: 'What a partner sees: the shows you do together, the offer, the settlement, their split and the promo kit.',
    body: () => (
      <>
        <p>
          A partner is a crew or collective doing a show with SOC. When you sign in as a partner, your home page lists the
          shows you’re on. Each one has three tabs.
        </p>
        <h2>The offer</h2>
        <p>
          The lineup and what each artist is paid, the ticket tiers, the cost budget, the break-even ticket, and your split
          if the show sells out. Backers appear only as the total they put in.
        </p>
        <h2>The settlement</h2>
        <p>
          After the night: tickets sold, the money in and out, the profit and your split, plus <b>Download your
          statement</b>.
        </p>
        <h2>Your split</h2>
        <p>
          Either a % of the profit or a set payout, set by Michael or Josh on the show. Both come out of what’s left after
          backers are paid their money back and their agreed profit. A set payout gets only what’s left, so if a night makes
          less, you get less.
        </p>
        <h2>Promo kit</h2>
        <p>
          The show’s promo kit. You can see all of it; you can change it only if editing is switched on for you on that show.
          Owners do that on the show’s page, under <b>Partners and backers</b>.
        </p>
      </>
    ),
  },
  {
    slug: 'backers',
    title: 'For backers',
    section: 'Start here',
    summary: 'What a backer sees: the shows they put money into, their terms and their payout.',
    body: () => (
      <>
        <p>
          A backer is someone who puts money into a show. When you sign in as a backer, your home page lists every show
          you’ve backed. Open one to see what you put in, your terms in plain words, and your payout.
        </p>
        <h2>Before the show</h2>
        <p>
          <b>What you’d get</b> shows your payout if we sell half the tickets, three quarters, or sell out, from the deal
          as it stands. If your payout is a share of the profit, the show’s profit is shown too, so you can see how it’s
          worked out. The numbers can change until the show settles.
        </p>
        <h2>After the show</h2>
        <p>
          Once the show settles you see the final number, and <b>Download your statement</b> gives you your own statement
          to save as a PDF.
        </p>
        <h2>What stays private</h2>
        <p>
          You only see your own money. Other backers, the SOC Fund, artist fees, costs and other shows stay with Michael and
          Josh. Owners add backers on a show’s page, under <b>Partners and backers</b>.
        </p>
      </>
    ),
  },
  {
    slug: 'admin/people',
    title: 'Adding and removing people',
    section: 'Admin guide',
    summary: 'Invite someone, change their role, or turn them off.',
    needs: 'admin',
    body: () => (
      <>
        <h2>Add someone</h2>
        <ol>
          <li>Go to Admin → People.</li>
          <li>Type their email, name and role, then press Add person.</li>
          <li>
            Make sure their email is also allowed by the Cloudflare login wall (see the owner’s handbook, “Let someone
            through the login wall”).
          </li>
          <li>Send them the app’s address. They sign in with Google or an emailed code.</li>
        </ol>
        <h2>Change a role</h2>
        <p>Open the person’s card, press Edit, pick the new role and Save. It takes effect on their next click.</p>
        <h2>Turn someone off</h2>
        <p>
          Open their card, press Edit, then Turn off. They can’t get in from their next click. Their account and past
          changes stay on file, and you can turn them back on at any time.
        </p>
        <h2>The two-owner rule</h2>
        <p>
          There are always at least two owners, so nobody gets locked out. The app refuses to turn off or downgrade an
          owner if that would leave fewer than two. Make someone else an owner first.
        </p>
        <h2>Seats</h2>
        <p>
          Cloudflare’s free login wall allows 50 people across every role. The People screen shows how many are in use.
          Turning someone off frees their seat.
        </p>
      </>
    ),
  },
  {
    slug: 'admin/settings',
    title: 'Changing shared numbers safely',
    section: 'Admin guide',
    summary: 'Tax, fees, SOC Fund terms, radar timing and other shared settings.',
    needs: 'admin',
    body: () => (
      <>
        <p>
          Settings holds the numbers every tool shares, grouped by tool. Each one shows who last changed it and when.
        </p>
        <h2>Money and SOC Fund settings</h2>
        <p>
          These are marked <b>Confirm</b>. When you save one, the app shows the old and new value side by side and asks
          you to confirm. Either owner can change them; the change goes in the Change log for the other owner to see.
        </p>
        <h2>Settled events never change</h2>
        <p>
          Each settlement saves the rates it used. Changing the tax rate today only affects events that haven’t been
          settled yet.
        </p>
        <h2>Tax: added on top or taken out</h2>
        <p>
          <b>Added on top</b> means a $20 ticket costs the fan $21.65 (at 8.25%). <b>Taken out</b> means the fan pays $20
          and $1.52 of it is tax.
        </p>
      </>
    ),
  },
  {
    slug: 'admin/change-log',
    title: 'Reading the change log',
    section: 'Admin guide',
    summary: 'Find who changed what, and when.',
    needs: 'admin',
    body: () => (
      <>
        <p>
          Every change anyone makes adds one row: who, when, which tool, and what changed (old value → new value). The
          newest is at the top.
        </p>
        <p>Use the Person and Tool filters to narrow it down. Times are shown in Central time; hover to see the exact time.</p>
        <p>Nobody can edit or delete the log, including owners. The database itself refuses it.</p>
        <h2>Undoing a mistake</h2>
        <p>
          For now, change the value back by hand. That’s logged too. A one-click undo from the log comes in admin phase 2.
          For a bigger mistake, the whole database can be rewound (see “Backups and restores”).
        </p>
      </>
    ),
  },
  {
    slug: 'admin/backups',
    title: 'Backups and restores',
    section: 'Admin guide',
    summary: 'Downloading everything, nightly backups and rewinding the database.',
    needs: 'admin',
    body: () => (
      <>
        <h2>Download everything</h2>
        <p>
          Admin → Data and backups. <b>Download JSON</b> is a full copy of every table. <b>CSV</b> gives one table at a
          time, ready for a spreadsheet. Downloads are logged.
        </p>
        <h2>Time Travel</h2>
        <p>
          Cloudflare keeps a running history of the database. It can be rewound to any minute in the last 7 days on the
          free plan. This is done from the command line; the owner’s handbook (in the GitHub repo) has the exact steps.
        </p>
        <h2>Nightly backups</h2>
        <p>
          Once switched on, the app saves a full copy every night to Cloudflare storage and keeps 30 days. The Data and
          backups screen shows when the last one ran.
        </p>
      </>
    ),
  },
  {
    slug: 'deal-desk/build-an-offer',
    title: 'Build an offer',
    section: 'Deal Desk',
    summary: 'Start an event, fill in the show, tickets and deal, and send the offer letter.',
    needs: 'tools',
    body: () => (
      <>
        <h2>Start an event</h2>
        <p>
          Open <b>Deal Desk</b> and press <b>New event</b>. Tax, fees and SOC Fund rules start from the shared numbers in
          Admin → Settings, and you can change them for this event. <b>Load the practice event</b> adds the Lucy Bedroque
          Dec 19 numbers to try things on; it’s marked Practice and can be deleted.
        </p>
        <h2>The Offer tab</h2>
        <ol>
          <li><b>Show</b> and <b>Venue</b>: the details that go on the letter.</li>
          <li><b>Tickets</b>: one row per tier, in the order they go on sale. Mark VIP rows so break-even shows with and without VIP.</li>
          <li><b>Deal</b>: the guarantee, the artist’s % of net (they get whichever is more), any bonus, the deposit, per-ticket fees we pay, the venue’s % of tickets (a door split), and sales tax.</li>
          <li><b>Our own show</b>: start one with <b>+ Our own show</b>, or set <b>Kind of show</b> on the Show card. No offer letter or agent step; acts can be paid $0 and tickets can be free. The button reads <b>Lock the plan</b>.</li>
          <li><b>Costs</b>: the budget for the night. Every cost counts against net.</li>
        </ol>
        <p>
          The numbers at the top update as you type: what goes into the SOC Fund at a sellout, the break-even gauge, and the
          health checks. Nothing is saved until you press <b>Save</b>; the bar at the bottom says when there are unsaved changes.
        </p>
        <h2>Send and lock</h2>
        <p>
          The <b>Offer letter</b> tab shows the letter as the artist will see it, updated as you type (even before you
          save). From there, <b>Save as PDF</b> prints just the letter with our logo, and <b>Copy as email</b> copies it as
          text. Press <b>Mark as sent</b> once it’s gone out; it saves any changes at the same time. When the artist agrees, press <b>Lock offer</b>: the deal terms, tickets and budgets freeze,
          and the SOC Fund’s money in is written to the fund ledger. Owners can unlock it; the ledger gets a matching reversal.
        </p>
        <p>The profit-by-sell-through chart is for us only. It never appears on the letter.</p>
        <h2>Templates</h2>
        <p>
          <b>+ New event</b> on the Deal Desk page offers a blank event or a template. A template fills in the ticket tiers and
          prices, cost budgets, fees and tax, venue, and the kind of deal each act gets (role, guarantee vs % or flat fee, and the %).
          You add the artist names, their guarantees or fees, the date and the backers, so old numbers never slip into a new offer.
        </p>
        <p>
          To make one, open a deal and use <b>Save as template</b> at the bottom of the page (it uses the last saved version). Rename
          or delete templates under <b>Deal templates</b> on the Deal Desk page. Events already started from a template keep their
          numbers. “Afterparty, 450 cap” comes with BUNKER: the Dec 19 tiers and costs, with the venue’s terms marked as not yet
          confirmed in writing.
        </p>
        <h2>More than one artist</h2>
        <p>
          The <b>Artists</b> card has a row for each act, in billing order: name, role (headliner, co-headliner, support or DJ),
          pay (a flat fee, or a guarantee vs % of net with an optional bonus), deposit and agent. <b>+ Add artist</b> adds a row.
          The first headliner is the name on the deal list and in the promo kit, and the promo lineup lists everyone else on the bill.
        </p>
        <p>
          Each artist gets their own offer letter: pick who at the top of the Offer letter tab, then Save as PDF, Copy as email or
          Email their agent. A % artist sees the ticket scaling with the other acts as one “Support acts” line, so they can check
          the net. A flat-fee act sees only their fee. The Statements tab has a settlement page for each artist, and the Excel
          sheets list each artist’s pay (the 1099 check adds each one up across the year).
        </p>
        <h2>Filled in from Contacts</h2>
        <p>
          When Contacts has more than one agent for an artist, their row shows a button for each agent: pick one and their name and
          email fill in. A manager is only suggested when the artist has no agent.
        </p>
        <ul>
          <li><b>Venue:</b> pick a venue that’s in Contacts and its address, capacity and usual terms fill in. A new venue gets an <b>Add to Contacts</b> button that saves it (with what you typed) without leaving the deal.</li>
          <li><b>Artist:</b> if someone in Contacts represents an artist, that row’s <b>Agent</b> and <b>Agent email</b> fill in, and their offer letter and email are addressed to them. No agent saved? Type one and press <b>Add agent to Contacts</b>.</li>
          <li><b>Backers:</b> a backer who was in an earlier deal gets a <b>Use last terms</b> button with what they got last time. It only changes their terms when you press it, and never what they put in.</li>
          <li><b>Buyer</b> starts as your name and SONSOFCRISIS on a new event.</li>
        </ul>
        <p>
          Only empty boxes are filled. If you already typed something different, you get <b>Use saved details</b> instead,
          and every fill has <b>Undo</b>. Nothing is saved until you press Save, a locked or settled deal is never filled in,
          and each deal keeps its own copy: changing a contact later never changes a deal already made.
        </p>
      </>
    ),
  },
  {
    slug: 'deal-desk/health-checks',
    title: 'Health checks',
    section: 'Deal Desk',
    summary: 'What the green, amber and red checks on an offer mean.',
    needs: 'tools',
    body: () => (
      <>
        <p>Three checks from the booking playbook, shown on every offer:</p>
        <ul>
          <li><b>Guarantee vs half of sellout net.</b> OK when the guarantee is no more than half of what a sellout nets. Close when it’s just over, High when it’s well over, Loss when the guarantee is more than a sellout nets.</li>
          <li><b>Break-even.</b> OK when you break even by selling 60% of tickets or fewer (sold in tier order, cheapest first, VIP left out). Risky above 60%.</li>
          <li><b>Sellout result.</b> OK when a sellout makes money for the SOC Fund, Loss when it doesn’t.</li>
        </ul>
        <p>Amber or red isn’t a ban. It’s a prompt to talk it through, or to change the guarantee, prices or costs.</p>
      </>
    ),
  },
  {
    slug: 'deal-desk/settle-a-night',
    title: 'Settle a night',
    section: 'Deal Desk',
    summary: 'Enter what sold and what it cost, pay the artist, and lock the settlement.',
    needs: 'tools',
    body: () => (
      <>
        <ol>
          <li>Open the event and go to <b>Settlement</b>. The offer should be locked first.</li>
          <li>Enter <b>tickets sold</b> per tier from the ticketing report, plus comps and guest list.</li>
          <li>For each cost, enter what it <b>actually</b> cost, who paid it, and whether there’s a receipt. Add costs that weren’t in the budget from the Offer tab.</li>
          <li>If the venue still owes us money, or held some back, enter it as the venue balance (use a minus for money they keep).</li>
          <li><b>Pay the artist tonight</b> shows the amount due: what they earned, less the deposit already paid.</li>
          <li><b>Who gets what</b> shows each backer’s payout.</li>
          <li>Press <b>Lock settlement</b>. The numbers freeze and the SOC Fund’s payout goes into the fund ledger.</li>
        </ol>
        <p>Once the offer is locked, a <b>Statements</b> tab appears: the artist’s settlement and one statement per backer, ready to <b>Save as PDF</b>. Owners can reopen a settlement; the ledger gets a reversal until it’s locked again.</p>
      </>
    ),
  },
  {
    slug: 'deal-desk/backers',
    title: 'SOC Fund and backers',
    section: 'Deal Desk',
    summary: 'Who puts money in, the four kinds of deal, caps, minimums and who is paid back first.',
    needs: 'tools',
    body: () => (
      <>
        <p>The SOC Fund is show profits saved for future projects, and it’s always the first backer. Add anyone else who puts money in with <b>+ Add backer</b>. Each one gets their own deal:</p>
        <ul>
          <li><b>Split by what they put in</b>: profit is shared in line with what each person put in.</li>
          <li><b>Agreed % of profit</b>: a set share of the night’s profit.</li>
          <li><b>Fixed return</b>: a set % on top of their money, for example 10% on $500 is $50.</li>
          <li><b>Flat bonus</b>: a set dollar amount on top of their money.</li>
        </ul>
        <p>
          <b>Most profit</b> caps what they can make; anything over goes to the SOC Fund. <b>Minimum profit</b> tops them up
          from the SOC Fund when there is profit. <b>Paid back first</b> means they get their money back before anyone else
          if the night loses money; otherwise they share the loss in line with what they put in.
        </p>
        <p>
          The SOC Fund rule switch decides whether the fund takes a profit share like a backer. Either way, the fund keeps
          what’s left. <b>What each person gets back</b> shows payouts at 40%, 60%, 80% and 100% sold.
        </p>
      </>
    ),
  },
  {
    slug: 'deal-desk/pool-ledger',
    title: 'The fund ledger',
    section: 'Deal Desk',
    summary: 'How the SOC Fund balance is worked out, and adding lines by hand.',
    needs: 'tools',
    body: () => (
      <>
        <p>The ledger is every dollar into and out of the SOC Fund. The balance is simply the sum of every line.</p>
        <ul>
          <li>Locking an offer adds a minus line: the SOC Fund’s money going into the event.</li>
          <li>Locking a settlement adds a plus line: the SOC Fund’s money back plus its profit.</li>
          <li>Unlocking or reopening adds a reversal, so the history stays complete.</li>
        </ul>
        <p>Owners can add lines by hand, such as the SOC Fund’s starting balance. Lines can’t be edited or deleted; fix a mistake with a correcting line.</p>
        <h2>The yearly sheet for your accountant</h2>
        <p>
          On the fund ledger, <b>Download Excel</b> under “For your accountant” gives one workbook for a year: every settled show (gross, tax,
          expenses, net, artist paid, profit), every backer payout, the fund ledger with its running balance, and a <b>1099 check</b>.
        </p>
        <p>
          The 1099 check adds up what each person was paid in the year. Artist fees of the 1099-NEC limit or more are flagged ($2,000 for money
          paid in 2026; $600 for 2025 and before; the IRS adjusts it for inflation from 2027). Backer profit is listed apart, because it’s a
          return on money put in, not a fee for work. It’s a starting point: your accountant decides what to file.
        </p>
        <p>
          Each show’s own sheet is on its Statements tab: <b>Download Excel</b> next to Save as PDF. Both sheets only read; every figure
          matches the statements to the cent.
        </p>
      </>
    ),
  },
  {
    slug: 'deal-desk/math',
    title: 'How the math works',
    section: 'Deal Desk',
    summary: 'Gross, net, the artist’s pay, break-even and who gets paid in what order.',
    needs: 'tools',
    body: () => (
      <>
        <h2>From tickets to profit</h2>
        <ol>
          <li><b>Gross</b> = tickets × price for every tier.</li>
          <li>If sales tax is taken out of the price, it comes off gross. If it’s added on top, fans pay it and it doesn’t touch our numbers.</li>
          <li><b>Net</b> = gross after tax, less every cost, the per-ticket fees we pay, and the venue’s % of tickets if there’s a door split (worked out on ticket money after tax).</li>
          <li><b>Artist</b> = the guarantee or their % of net, whichever is more, plus any bonus they hit.</li>
          <li><b>More than one artist:</b> flat fees come off first, then each % artist gets the higher of their guarantee or their % of the net after those fees. Co-headliners each take their % of that same net.</li>
          <li><b>Profit</b> = net less all the artists. On the night, add or subtract the venue balance.</li>
        </ol>
        <p>The <b>versus point</b> is the gross where the artist’s % starts paying more than the guarantee.</p>
        <h2>Who gets paid, in order</h2>
        <ol>
          <li>Backers get their money back. Paid-back-first backers come before everyone else. If the night lost money, the loss comes out here.</li>
          <li>Agreed amounts are paid: agreed %, fixed returns and flat bonuses. If they add up to more than the profit, they’re scaled down evenly.</li>
          <li>What’s left is split by what they put in, among the backers on that deal (and the SOC Fund, if the SOC Fund rule is on).</li>
          <li>Caps and minimums move money to or from the SOC Fund. Anything left over goes to the SOC Fund.</li>
        </ol>
        <p>The app and these pages use one shared copy of the math, so the screen, the letter and the statements always agree.</p>
      </>
    ),
  },
  {
    slug: 'tour-radar/weekly-routine',
    title: 'Your Monday on Touring near us',
    section: 'Touring near us',
    summary: 'The 15-minute weekly routine: add dates, act on the flags, do the sweep, send the digest.',
    needs: 'tools',
    body: () => (
      <>
        <p>
          Touring near us keeps track of where the artists on our watchlist are playing, and flags the Austin dates we
          should make an offer on. Do this once a week, ideally Monday morning.
        </p>
        <h2>1. Keep the watchlist current</h2>
        <p>
          The watchlist is on the right. Type a name and press <b>Add</b>. The star marks a <b>top</b> artist, whose
          Instagram tour posts you check by hand each week. The × takes someone off the list; their dates stay.
        </p>
        <h2>2. Add any new dates</h2>
        <p>
          Use <b>Add a date</b> for every show you find: artist, date, city, venue, and where you saw it. Add Texas dates
          outside Austin too, so the radar can spot a Texas run.
        </p>
        <h2>3. Act on the flags</h2>
        <p>
          Start with <b>Act now</b>. For each date, check the Agent column. Then either press <b>Send to Deal Desk</b>,
          which starts a draft offer with the artist and date filled in, or <b>Pass</b>. Both move the date to <em>Sent or
          passed</em>, and <b>Reopen</b> brings it back.
        </p>
        <h2>4. Do the manual sweep</h2>
        <p>
          Tick off AXS, DICE, Posh and Instagram as you check them. See <a href="/help/tour-radar/manual-sweep">The manual
          sweep</a>.
        </p>
        <h2>5. Send the digest</h2>
        <p>
          Press <b>Digest</b>, then <b>Copy</b>, and paste it into the group chat. It lists what changed, what needs
          action, and who the agent is.
        </p>
        <h2>When a date moves</h2>
        <p>
          Open the date, change it and press <b>Save</b>. The radar keeps the old date and shows a <b>Changed</b> flag for two
          weeks. If a show is called off, press <b>Cancelled</b>.
        </p>
      </>
    ),
  },
  {
    slug: 'tour-radar/flags',
    title: 'What each flag means',
    section: 'Touring near us',
    summary: 'Act now, Coming up, Late, Texas run, SXSW and the rest.',
    needs: 'tools',
    body: () => (
      <>
        <p>
          Weeks are counted from the Monday of this week to the show’s local date. The 6 and 10 week edges come from{' '}
          <b>Admin → Settings</b>, so an owner can change them.
        </p>
        <table>
          <tbody>
            <tr><th scope="row">Act now</th><td>Austin date 6 to 10 weeks out. Matches the playbook: add the show at 10 weeks, send the first email by 8.</td></tr>
            <tr><th scope="row">Coming up</th><td>Austin date 10 to 16 weeks out. It becomes Act now when it enters the window.</td></tr>
            <tr><th scope="row">Late</th><td>Austin date under 6 weeks out. Only worth chasing if we already know the agent.</td></tr>
            <tr><th scope="row">Later</th><td>Austin date more than 16 weeks out, or a date outside Texas.</td></tr>
            <tr><th scope="row">Texas run</th><td>The same artist plays Houston, Dallas or San Antonio within 3 days of the Austin date. Pitch two nights.</td></tr>
            <tr><th scope="row">Texas only</th><td>A Texas date with no Austin stop. Kept for the Texas expansion.</td></tr>
            <tr><th scope="row">Changed</th><td>The date or venue was edited in the last 14 days.</td></tr>
            <tr><th scope="row">SXSW</th><td>An Austin date during SXSW. The dates are in Admin → Settings.</td></tr>
            <tr><th scope="row">Cancelled</th><td>Someone marked the show as cancelled.</td></tr>
          </tbody>
        </table>
      </>
    ),
  },
  {
    slug: 'tour-radar/manual-sweep',
    title: 'The manual sweep',
    section: 'Touring near us',
    summary: 'Checking AXS, DICE, Posh and Instagram by hand, about 10 minutes a week.',
    needs: 'tools',
    body: () => (
      <>
        <p>
          Ticketmaster and SeatGeek have free data feeds. AXS, DICE and Posh don’t, and a lot of this scene sells there, so
          someone checks them by hand once a week.
        </p>
        <ul>
          <li><b>AXS</b>: AEG shows, like United Heritage Hall. Search each top artist, or browse Austin.</li>
          <li><b>DICE</b>: set the city to Austin and scan rap, hip-hop and electronic.</li>
          <li><b>Posh</b>: Austin parties and afterparties, which also shows who else is throwing after shows.</li>
          <li><b>Instagram</b>: the tour posts of every artist marked with a star.</li>
        </ul>
        <p>
          Add anything new with <b>Add a date</b>, then tick the box. Ticks reset every Monday and show who did them. Press
          a tick again to undo it.
        </p>
      </>
    ),
  },
  {
    slug: 'tour-radar/automatic-check',
    title: 'The automatic check (coming)',
    section: 'Touring near us',
    summary: 'How the Monday Ticketmaster and SeatGeek check and the digest email will work.',
    needs: 'tools',
    body: () => (
      <>
        <p>
          Today every date is added by hand. The plan is a scheduled job that runs every Monday at 9 AM Central and asks
          Ticketmaster and SeatGeek for each watchlist artist’s upcoming US dates. New dates land on the radar, moved dates
          get the Changed flag, and the digest goes out by email.
        </p>
        <p>To switch it on, an owner needs to:</p>
        <ol>
          <li>Get a free Ticketmaster developer key and a SeatGeek client ID.</li>
          <li>Set up an email sender for the digest.</li>
          <li>Confirm each watchlist artist’s Ticketmaster and SeatGeek match, so “Lucy” doesn’t match every Lucy.</li>
        </ol>
        <p>Nothing about how you use the radar changes. Dates you add by hand stay alongside the automatic ones.</p>
      </>
    ),
  },
  {
    slug: 'contacts/daily-routine',
    title: 'Contacts in 5 minutes a day',
    section: 'Contacts',
    summary: 'The Today screen, logging a touch, follow-ups, and who represents an artist.',
    needs: 'tools',
    body: () => (
      <>
        <p>
          Contacts is one private list of every agent, venue, promoter, collective and crew member we work with: when we last
          talked, what was said, and who needs a follow-up. It only records conversations. It never sends anything.
        </p>
        <h2>The Today screen</h2>
        <ul>
          <li><b>Follow up now</b>: follow-ups due today or overdue. Overdue cards have a red edge.</li>
          <li><b>This week</b>: follow-ups coming in the next 7 days.</li>
          <li><b>Gone quiet</b>: people we’re Talking to or have Worked with, with no touch in 30 days and no follow-up set. The 30 days is in Admin → Settings.</li>
          <li><b>Act now shows with no agent</b>: Dates in Touring near us, in the offer window, where nobody in Contacts represents the artist.</li>
        </ul>
        <h2>Log a touch</h2>
        <p>
          After any call, email, text or DM, open the contact (on a laptop, press <kbd>L</kbd> to jump to the box). Pick how you
          talked, write one line, and choose when to follow up: in 3 days, a week or 2 weeks. <b>Log it</b> updates “last
          talked” and moves a New contact to Talking.
        </p>
        <p>
          If you followed up some other way or it no longer matters, press <b>Follow-up done</b>.
        </p>
        <h2>Who represents an artist?</h2>
        <p>
          Type an artist on the Today screen. You’ll see every agent or manager whose <b>Represents</b> list includes them, agents
          first. Use the same spelling as the Touring near us watchlist so it can show the agent too.
        </p>
        <h2>Finding people</h2>
        <p>
          <b>People</b> lists everyone as cards or a table. Search by name, company, artist or city (press <kbd>/</kbd> to
          jump to the search box), and filter by type or owner.
        </p>
        <h2>Export</h2>
        <p><b>Export CSV</b> downloads everything as a spreadsheet, archived contacts included.</p>
      </>
    ),
  },
  {
    slug: 'contacts/messages',
    title: 'Write a message from a contact',
    section: 'Contacts',
    summary: 'Agent offers, follow-ups and venue holds, filled in from the contact and a deal.',
    needs: 'tools',
    body: () => (
      <>
        <p>
          Every contact’s page has a <b>Write a message</b> card. Pick the message and the deal it’s about. The names, date,
          venue, city, capacity and offer fill in. Agents start on the first offer, venues on the hold request.
        </p>
        <p>
          Anything with nothing to fill in shows in square brackets, like [date], with a note listing what to add. Change any
          words in the boxes for this one message, then <b>Copy message</b> or <b>Open in email</b>. Nothing is sent from
          BUNKER. Log a touch once you’ve sent it.
        </p>
        <h2>Changing the wording</h2>
        <p>
          Owners edit, add and delete messages in <b>Admin › Messages</b>, which also lists every word that fills in. Every change
          is written to the Change log.
        </p>
      </>
    ),
  },
  {
    slug: 'contacts/fields',
    title: 'What each contact field means',
    section: 'Contacts',
    summary: 'Type, represents, relationship, owner, unconfirmed and archive.',
    needs: 'tools',
    body: () => (
      <>
        <table>
          <tbody>
            <tr><th scope="row">Type</th><td>Agent, Manager, Venue, Promoter, Collective, Artist / DJ, Crew, Press or Other. Each type has its own colour on the cards.</td></tr>
            <tr><th scope="row">Company</th><td>The agency, venue or crew they belong to, so THE.TEAM’s people group together.</td></tr>
            <tr><th scope="row">Represents</th><td>The artists an agent or manager represents, separated by commas.</td></tr>
            <tr><th scope="row">Relationship</th><td><b>New</b>: haven’t really talked. <b>Talking</b>: in conversation. <b>Worked with us</b>: we’ve done a show together. <b>Cold</b>: went nowhere. Shown as the small dot on each card.</td></tr>
            <tr><th scope="row">Owner</th><td>Who on our side keeps this relationship, for example Joshua.</td></tr>
            <tr><th scope="row">Next follow-up</th><td>The day this person shows on the Today screen.</td></tr>
            <tr><th scope="row">Unconfirmed</th><td>Came from our notes and nobody has checked it yet. Untick it once you have.</td></tr>
            <tr><th scope="row">Archive</th><td>Hides someone from the lists without deleting their history. Bring them back from People → Archived.</td></tr>
          </tbody>
        </table>
      </>
    ),
  },
  {
    slug: 'promo-kit/start',
    title: 'Promoting a show with the Promo kit',
    section: 'Promo kit',
    summary: 'Links and QR codes, flyers, captions, the timeline, the street team and the budget.',
    needs: 'tools',
    body: () => (
      <>
        <p>
          Every event in the Deal Desk gets a promo kit. The show details (artist, date, venue, doors, age, lineup) come from
          the Deal Desk, so change them there and the kit follows. Until you tick <b>Announced</b> on the Show tab, the whole
          kit is marked <b>Draft</b>.
        </p>
        <h2>Show</h2>
        <p>
          Set the <b>link name</b> (month and day, like <code>mar06</code>, from the URL plan), the ticket link, and the
          partner crews. Each partner crew gets its own link automatically.
        </p>
        <h2>Links + QR</h2>
        <p>
          There is one event link, like <code>sonsofcrisis.com/mar06</code>. Every place you post it gets the same link with a
          tag on the end, like <code>?from=ig-bio</code> or <code>?from=street-jay</code>. Once link tracking is switched on, the
          site counts which tags brought people in. <b>Copy</b> copies a link; <b>Download</b> saves its QR code as an SVG that
          prints sharp at any size. Use the <b>Flyer QR code</b> on printed flyers.
        </p>
        <h2>Flyers</h2>
        <p>
          Upload the finished flyers here (PNG, JPG or WebP, up to 10 MB each, 12 per show). The first one is the{' '}
          <b>cover</b>, which shows on the home page; <b>Make cover</b> picks another. Partners can upload when their promo
          editing is on. Below that: the sizes and safe zones for every format, and the checklist of what must be on each flyer. Items with missing
          details show <em>Not filled in yet</em>.
        </p>
        <h2>Captions</h2>
        <p>
          Drafts for every step (announce, lineup, price going up, week of, day of, last call, thank you) and every place
          (Instagram, story, TikTok, X, group text). Edit in the box, then press <b>Copy</b>. Edits aren’t saved; they’re just
          for the copy.
        </p>
        <h2>Timeline</h2>
        <p>
          The promo steps with real dates counted back from the show. Steps due in the next 3 days have a lime edge; late
          ones turn red. Tick each step when it’s done.
        </p>
        <h2>Street team</h2>
        <p>
          The rules, what to bring, and who’s out. Add each person with their spot and time, and they get their own link
          and QR code, so we can see who sold tickets. The street team starts only after the announce.
        </p>
        <h2>Budget</h2>
        <p>
          Type the total and the share for paid social and print; the rest is the reserve. Each show keeps its own numbers.
          New shows start from the defaults an owner sets in Admin → Settings. Put the total in the Deal Desk’s Promo cost
          line too.
        </p>
      </>
    ),
  },
  {
    slug: 'promo-kit/plans',
    title: 'Promo plans',
    section: 'Promo kit',
    summary: 'Change the promo steps, keep a few named timelines, and pick one per show.',
    needs: 'tools',
    body: () => (
      <>
        <p>
          A promo plan is the list of steps on a show’s <b>Timeline</b> tab, each so many days before or after the show.
          BUNKER starts with “Afterparty, 5 weeks”, the timeline the promo kit has always used.
        </p>
        <h2>Change a plan</h2>
        <p>
          Open <b>Edit promo plans</b> on any Timeline tab (or go to Promo kit › Promo plans). Change a step’s name, days or what to
          do, add steps with <b>+ Add step</b>, remove them with ×, then <b>Save plan</b>. Steps are put in date order. Every show on
          that plan shows the change right away, and ticks on the steps you kept stay ticked.
        </p>
        <h2>More than one plan</h2>
        <p>
          <b>Add a plan</b> starts as a copy of another, so a shorter club-night plan is a copy with steps taken out. Pick a plan at
          the top of a show’s Timeline tab. Shows that never picked one follow the <b>default</b>; <b>Make default</b> changes which.
          Deleting a plan moves its shows to the default. Every change is in the Change log.
        </p>
      </>
    ),
  },
  {
    slug: 'the-site/uploads',
    title: 'Sending photos and clips',
    section: 'The site',
    summary: 'From your phone to BUNKER: what to pick, what happens to it, and what to do when something stops.',
    needs: 'site',
    body: () => (
      <>
        <p>
          <b>The site</b> is where photos and clips for sonsofcrisis.com go. Nothing you send is on the site yet; posting comes
          in a later update. Only owners see this page. For shows and credits, see <a href="/help/the-site/shows">Shows and credits</a>.
        </p>
        <h2>Send from your phone</h2>
        <ol>
          <li>Open <b>The site</b> in the menu, open the show, and press <b>Add photos and clips</b>. Don’t know the show yet? Use the same button on The site, and move them later.</li>
          <li>Choose Photo Library and pick as many as you like. On a computer you can also drag files onto the page.</li>
          <li>Keep the page open until it says they’re sent. The screen stays on by itself while it’s sending.</li>
        </ol>
        <p>
          On an iPhone, clips can be shrunk before the browser gets them. If a clip matters, save it to Files first and pick
          it with <b>Choose Files</b>. Open it here afterwards: <b>Original</b> shows the size that arrived.
        </p>
        <h2>What it does to them</h2>
        <p>
          The original is kept exactly as it was, and <b>Download original</b> gives it back. The site gets lighter copies:
          upright, with normal colours on every screen (iPhone HDR video too), and with the location and camera details
          taken out. Photos take a few seconds, clips roughly as long as they play. You don’t have to wait for it.
        </p>
        <h2>What works</h2>
        <ul>
          <li>Photos: JPG, HEIC, PNG and WebP, up to 100 MB. Camera RAW files need to be exported as JPG first.</li>
          <li>Clips: MOV and MP4, up to 4 GB.</li>
        </ul>
        <h2>If something stops</h2>
        <ul>
          <li><b>No signal:</b> it waits and carries on by itself.</li>
          <li>
            <b>The page got closed, or a tile says Not fully sent:</b> pick the same files again. It carries on where it stopped,
            and skips the ones already here. After six days it starts that file over.
          </li>
          <li><b>Didn’t work:</b> open it to see why. <b>Try again</b> helps if the converter had a hiccup; a damaged file has to be sent again.</li>
          <li><b>The converter isn’t answering:</b> what you sent is safe and gets converted once it’s back. If it stays like that, see “Switch on The site” in the owner’s handbook.</li>
        </ul>
        <h2>Removing</h2>
        <p>
          If it isn’t in a show, open it and press <b>Remove</b>. That deletes the original too, for good, so download it first
          if it’s the only copy. In a show, you take it down instead, and it’s <a href="/help/the-site/order">kept for 30 days</a>.
        </p>
      </>
    ),
  },
  {
    slug: 'the-site/shows',
    title: 'Shows and credits',
    section: 'The site',
    summary: 'The shows on sonsofcrisis.com: bring them in, fix a fact, say who shot what, and add a new one.',
    needs: 'site',
    body: () => (
      <>
        <p>
          <b>The site</b> lists the shows on sonsofcrisis.com. What you change here stays in BUNKER as a{' '}
          <a href="/help/the-site/drafts">draft</a>; posting it comes in the next update.
        </p>
        <h2>Bring in what’s on the site</h2>
        <p>
          The first time, press <b>Copy them in</b>. It copies Sept 4 and Brainrot with their facts, credits, order, photos and
          clips. Keep the page open until it’s done. If it stops, open The site again and it carries on. The people who shot
          them, and the host, are added to Contacts if they aren’t there.
        </p>
        <h2>Add a show</h2>
        <ol>
          <li>Press <b>Add a show</b>. If it’s in the Deal Desk, pick it at the top and press <b>Fill in</b>.</li>
          <li>Check the name, date, venue and lineup. If someone else hosted it, say who. If you don’t know something, leave it empty.</li>
          <li>Press <b>Save as a draft</b>, then press <b>Add photos and clips</b> on the show’s page. They go straight into that show.</li>
        </ol>
        <h2>Say who shot what</h2>
        <ol>
          <li>
            On the show’s page, press <b>Without a credit</b> or <b>Change credits</b>.
          </li>
          <li>Tick the photos and clips one person shot. The <b>Tick</b> buttons do many at once.</li>
          <li>
            Type the name and press <b>Save</b>. Pick a suggestion if they’re in Contacts. For someone new, add their Instagram too.
          </li>
        </ol>
        <p>
          The site shows their name from Contacts, linked to the Instagram there. So to fix a spelling or a link, open the person
          in Contacts and change it once.
        </p>
        <h2>The order</h2>
        <p>
          The show’s page has the photos in the order the site uses: the cover and main video at the top, then the first 12, then
          the ones behind “Show all”. To change it, see <a href="/help/the-site/order">Order, cover and taking down</a>.
        </p>
        <h2>Put a photo in another show</h2>
        <p>Open it, pick the show and press <b>Move</b>. It goes to the end of that show and gets a new number there.</p>
        <h2>Press kit numbers</h2>
        <p>
          Turnout, capacity and tickets sold are for the press kit only and never go on the public site. Tick <b>Turnout is an
          estimate</b> if nobody counted.
        </p>
        <h2>Good to know</h2>
        <ul>
          <li>A show’s link on the site can’t change once it’s there, even if you rename the show.</li>
          <li>To remove a show, use <b>Take this show down</b> at the bottom of <b>Edit facts</b>. An empty one can be deleted there straight away.</li>
          <li>The first shows came from the site, so BUNKER has their web copies, not the camera originals. Keep those where they are.</li>
        </ul>
      </>
    ),
  },
  {
    slug: 'the-site/order',
    title: 'Order, cover and taking down',
    section: 'The site',
    summary: 'Drag photos into order, pick the cover and main video, take something down, and undo a change.',
    needs: 'site',
    body: () => (
      <>
        <p>
          All of this is on a show’s page in <b>The site</b>. It changes BUNKER only for now; posting to sonsofcrisis.com comes
          in a later update. If something has to come off the site itself today, that still has to be done in the site’s code.
        </p>
        <h2>Change the order</h2>
        <ol>
          <li>Open the show and press <b>Change the order</b>.</li>
          <li>
            On a phone, drag by the handle in the corner, or hold a photo for a moment and drag. On a computer, just drag. Go to
            the edge of the screen and the page scrolls along.
          </li>
          <li>Press <b>Save order</b>. Nothing changes until you do.</li>
        </ol>
        <p>
          The first 12 show when the page opens; the rest wait behind “Show all”. For a photo that has far to go, tap it and use{' '}
          <b>To the front</b>, or type its new place. With a keyboard: Space picks one up, the arrow keys move it, Space puts it
          down, Escape puts it back.
        </p>
        <h2>The cover</h2>
        <p>
          Press <b>Change cover</b>, or open a photo and press <b>Make it the cover</b>. Phones are narrow, so they show only part
          of a wide photo: drag the bright part, or use the slider, until the right people are in it. The cover sits at the top of
          the show’s page, so it doesn’t use up one of the first 12.
        </p>
        <p>
          <b>Put it behind the Shows list</b>, on a photo’s page, picks the photo behind the site’s list of shows. Without one, the
          cover is used.
        </p>
        <h2>The main video</h2>
        <p>
          Open a clip and press <b>Make it the main video</b>. BUNKER makes a sharper copy, one for phones, and the silent loops
          the site plays behind things. That takes a few minutes; you don’t have to wait. The old main video becomes a normal clip.
        </p>
        <h2>Take something down</h2>
        <p>
          Open the photo or clip and press <b>Take down</b>. For a whole show: <b>Edit facts</b>, then <b>Take this show down</b>.
          It’s kept for 30 days under <b>Taken down</b> on The site. <b>Bring back</b> puts it where it was. After 30 days it’s
          deleted for good, original included, or press <b>Delete for good</b> to do it now.
        </p>
        <h2>History and undo</h2>
        <p>
          After most changes, the message at the bottom has an <b>Undo</b>. Missed it? Press <b>History</b> on the show’s page: it
          has every change, who made it and when, each with its own Undo. If the same thing was changed again since, undo the newer
          change first. Something deleted for good can’t come back.
        </p>
      </>
    ),
  },
  {
    slug: 'the-site/drafts',
    title: 'Drafts and preview',
    section: 'The site',
    summary: 'See what the site doesn’t have yet, check what’s missing, and look at a show the way the site will show it.',
    needs: 'site',
    body: () => (
      <>
        <p>
          Everything you change in <b>The site</b> is saved in BUNKER as a draft. Nobody outside BUNKER sees it until it’s posted.
          Posting comes in the next update.
        </p>
        <h2>Start a new show</h2>
        <p>
          Press <b>Add a show</b>, fill in what you know and press <b>Save as a draft</b>. Only the name and date are needed; the
          rest can wait. On The site, it’s marked <b>Draft</b>.
        </p>
        <h2>What’s different from the site</h2>
        <p>
          A show that’s already on the site says <b>Changes not on the site</b> once you change something. Open it to see the list:
          which facts, how many photos, a new order, another cover. Put everything back and the list is empty again.
        </p>
        <h2>Worth a look before posting</h2>
        <p>
          The show’s page lists what’s missing, like a credit, the venue or the lineup, with a link to fix it. Nothing on that list
          stops you. Photos that are still converting are left out until they’re done.
        </p>
        <h2>Preview</h2>
        <p>
          <b>Preview</b> on the show’s page draws it the way sonsofcrisis.com does, on your phone or a computer. Tap a photo or
          video to open it in a new tab. The site’s menu and its photo viewer aren’t in the preview.
        </p>
        <h2>Turnout stays private</h2>
        <p>
          The site gets two files: one for everyone, and one for the press kit. Turnout, capacity and tickets sold are only ever in
          the press kit one, and BUNKER refuses to make a public file with anything extra in it. The one thing to watch is the note
          about the night: everyone can read it, so don’t type a number there that should stay private. BUNKER warns you if it
          spots one. You can download both files at the bottom of The site.
        </p>
      </>
    ),
  },
  {
    slug: 'whats-new',
    title: 'What’s new',
    section: 'About the app',
    summary: 'Every update, newest first.',
    body: () => (
      <>
        {WHATS_NEW.map((v) => (
          <section key={v.version}>
            <h2>
              Version {v.version} <small className="faint">· {v.date}</small>
            </h2>
            <ul>
              {v.items.map((i) => (
                <li key={i}>{i}</li>
              ))}
            </ul>
          </section>
        ))}
      </>
    ),
  },
];
