// The help center. Add a page here whenever a feature ships: a feature
// isn't done until its help is written.

import type { Child } from 'hono/jsx';
import type { Capability } from '../lib/roles';
import { ROLE_INFO, ROLES } from '../lib/roles';
import { WHATS_NEW } from '../lib/whats-new';

export type HelpPage = {
  slug: string; // the address after /help/
  title: string;
  section: 'Start here' | 'Admin guide' | 'About the app';
  summary: string;
  needs?: Capability; // who can see it (default: everyone signed in)
  body: () => Child;
};

export const HELP: HelpPage[] = [
  {
    slug: 'getting-started',
    title: 'Getting started',
    section: 'Start here',
    summary: 'Signing in, finding your way around, and dark or light mode.',
    body: () => (
      <>
        <h2>Signing in</h2>
        <p>
          Open the app’s address and sign in with Google, or ask for a one-time code by email if you don’t use Google.
          There are no passwords. Only people an owner has added can get in.
        </p>
        <h2>Finding your way around</h2>
        <p>
          The menu on the left (the ☰ button at the top on a phone) lists the tools you can use. Tools marked
          <em> Soon</em> are on their way.
        </p>
        <p>
          Every screen has a <b>?</b> button at the top right. It explains what the screen is for and links to the full
          guide here.
        </p>
        <h2>Dark and light</h2>
        <p>The app is dark by default. Switch with Dark / Light at the bottom of the menu. It remembers your choice.</p>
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
        <div class="tbox">
          <table class="stack-mobile">
            <thead>
              <tr>
                <th>Role</th>
                <th>Who</th>
                <th>What they can do</th>
              </tr>
            </thead>
            <tbody>
              {ROLES.map((r) => (
                <tr>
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
    summary: 'Tax, fees, pool terms, radar timing and other shared settings.',
    needs: 'admin',
    body: () => (
      <>
        <p>
          Settings holds the numbers every tool shares, grouped by tool. Each one shows who last changed it and when.
        </p>
        <h2>Money and pool settings</h2>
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
    slug: 'whats-new',
    title: 'What’s new',
    section: 'About the app',
    summary: 'Every update, newest first.',
    body: () => (
      <>
        {WHATS_NEW.map((v) => (
          <section>
            <h2>
              Version {v.version} <small class="faint">· {v.date}</small>
            </h2>
            <ul>
              {v.items.map((i) => (
                <li>{i}</li>
              ))}
            </ul>
          </section>
        ))}
      </>
    ),
  },
];
