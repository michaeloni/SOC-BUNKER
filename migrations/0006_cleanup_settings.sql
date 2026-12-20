-- The street team tag prefix was never used: street team links are always tagged street-<name>.
DELETE FROM settings WHERE key = 'promo.utm_source_default';
