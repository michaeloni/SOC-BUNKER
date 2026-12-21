-- "Pool" is called the SOC Fund on screen now. Only the labels people read change; keys and values stay.
UPDATE settings SET label = 'SOC Fund counts as a backer', hint = 'When on, the SOC Fund is paid back pro rata alongside backers.' WHERE key = 'pool.counts_as_backer';
UPDATE settings SET label = 'Minimum SOC Fund balance warning', hint = 'Show a warning when the SOC Fund drops below this.' WHERE key = 'pool.min_balance_warning';
