-- A partner's split on a show (step 4 of partner and backer logins). Michael, 2026-12-22: either a % of the profit
-- or a set payout. Both come out of what's left after backers are paid; a set payout gets only what's left.
ALTER TABLE show_access ADD COLUMN split_kind TEXT NOT NULL DEFAULT '' CHECK (split_kind IN ('', 'pct', 'flat'));
ALTER TABLE show_access ADD COLUMN split_value REAL NOT NULL DEFAULT 0;
