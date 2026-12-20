-- Promo kit: the starting budget and split for new events. Each event can change its own on the Budget tab.
INSERT INTO settings (key, grp, label, kind, value, choices, hint, sensitive, sort) VALUES
('promo.default_budget', 'promo', 'Starting promo budget', 'money', '300', NULL,
 'What a new event’s promo kit starts with. Change it per event on the Budget tab.', 0, 30),
('promo.social_pct', 'promo', 'Paid social share', 'percent', '50', NULL,
 'Share of the promo budget for boosted posts and stories. Per event on the Budget tab.', 0, 31),
('promo.print_pct', 'promo', 'Print share', 'percent', '30', NULL,
 'Share for handbills, posters and QR cards. What’s left after social and print is the reserve.', 0, 32);
