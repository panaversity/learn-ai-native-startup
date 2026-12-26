-- Why: an approval from the screen in an AI app is written down as such, apart from one on our own page.
ALTER TABLE audit DROP CONSTRAINT audit_via_check;
ALTER TABLE audit ADD CONSTRAINT audit_via_check CHECK (via IN ('agent', 'direct', 'screen'));
