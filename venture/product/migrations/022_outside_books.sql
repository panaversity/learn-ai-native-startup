-- Step 45: a shop whose books are in QuickBooks. Its entries stay there. We keep the bank's lines, receipts, approvals, and what was used once.
ALTER TABLE connections DROP CONSTRAINT connections_kind_check;
ALTER TABLE connections ADD CONSTRAINT connections_kind_check CHECK (kind IN ('bank-feed', 'quickbooks'));
-- Which account at the other side, as a hash. One of theirs belongs to one shop of ours, whatever a mix-up does.
ALTER TABLE connections ADD COLUMN account text UNIQUE;
ALTER TABLE connections ADD CONSTRAINT account_named CHECK (kind <> 'quickbooks' OR account IS NOT NULL);
GRANT UPDATE (sealed) ON connections TO app_worker; -- their tokens change by themselves

-- A bank line, a document or an entry taken back counts once. Our own books refuse a second by an index. Theirs don't, so it is claimed here first.
CREATE TABLE outside_claims (
  company_id text NOT NULL REFERENCES companies,
  kind       text NOT NULL CHECK (kind IN ('posting', 'bank', 'document', 'undoes')),
  value      text NOT NULL,
  idempotency_key text NOT NULL,
  PRIMARY KEY (company_id, kind, value)
);
ALTER TABLE outside_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE outside_claims FORCE ROW LEVEL SECURITY;
CREATE POLICY one_company ON outside_claims USING (company_id = NULLIF(current_setting('app.company_id', true), '')) WITH CHECK (company_id = NULLIF(current_setting('app.company_id', true), ''));
GRANT SELECT, INSERT ON outside_claims TO app_worker;

-- They refused it, so nothing was posted and the claims are given back. Only for a posting that went outside: ours can't be undone.
CREATE FUNCTION release_outside(p_key text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE c text := NULLIF(current_setting('app.company_id', true), '');
BEGIN
  IF NOT EXISTS (SELECT 1 FROM outside_claims WHERE company_id = c AND kind = 'posting' AND value = p_key) THEN RETURN; END IF;
  DELETE FROM receipts WHERE company_id = c AND idempotency_key = p_key;
  DELETE FROM outside_claims WHERE company_id = c AND idempotency_key = p_key;
  DELETE FROM postings WHERE company_id = c AND idempotency_key = p_key;
END $$;
REVOKE ALL ON FUNCTION release_outside(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION release_outside(text) TO app_worker;
