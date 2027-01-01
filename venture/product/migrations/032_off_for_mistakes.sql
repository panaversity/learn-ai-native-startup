-- The founder decided on 2027-01-01: a mistake of ours takes an amount off the month, and not the whole month.
ALTER TABLE charges ADD COLUMN off numeric(12, 2) NOT NULL DEFAULT 0;
UPDATE charges SET off = amount WHERE dispute_outcome = 'upheld'; -- until now the whole month was free
ALTER TABLE charges ADD CONSTRAINT off_only_when_upheld CHECK (off BETWEEN 0 AND amount AND (off > 0) = (dispute_outcome IS NOT DISTINCT FROM 'upheld'));
