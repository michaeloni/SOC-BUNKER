-- Plainer words on screen: "Touring near us" (was Tour radar) and "link name" (was short name). Labels only.
UPDATE settings SET hint = 'Which day the Touring near us email goes out.' WHERE key = 'radar.digest_day';
UPDATE settings SET hint = 'Each event’s address is this plus its link name, like https://sonsofcrisis.com/dec19. Tracking adds ?from=<tag>.' WHERE key = 'promo.link_base';
