// Pieces shared by the Tour radar pages (app/radar). Same markup as the Hono version had.

import { FLAG_INFO, type FlagKey } from '../src/radar/flags';

export const radarHelp = {
  title: 'Tour radar',
  guide: '/help/tour-radar/weekly-routine',
  body: (
    <>
      <p>Tour dates for the artists on our watchlist, flagged by how soon we need to act.</p>
      <p>
        <b>Act now</b> means an Austin date 6 to 10 weeks out: find the agent and send an offer. Press <b>Send to Deal Desk</b>{' '}
        to start the offer there, or <b>Pass</b> if it isn’t for us.
      </p>
      <p>
        Each Monday, add any new dates you find and tick off the <b>manual sweep</b> (AXS, DICE, Posh, Instagram). Then copy
        the <b>digest</b> into the group chat.
      </p>
      <p>
        <a href="/help/tour-radar/flags">What each flag means</a> · <a href="/help/tour-radar/manual-sweep">The manual sweep</a>
      </p>
    </>
  ),
};

export function Flags({ flags }: { flags: FlagKey[] }) {
  return (
    <span className="flag-list">
      {flags.map((f) => (
        <span key={f} className={`pill ${FLAG_INFO[f].pill}`} title={FLAG_INFO[f].text}>
          {FLAG_INFO[f].label}
        </span>
      ))}
    </span>
  );
}
