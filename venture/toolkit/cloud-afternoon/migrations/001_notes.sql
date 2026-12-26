-- Run as the database owner. The Worker never signs in as the owner.

CREATE TABLE notes (
  company_id text NOT NULL,
  body       text NOT NULL
);

-- Turn the filter on. By itself this doesn't bind the table's owner.
ALTER TABLE notes ENABLE ROW LEVEL SECURITY;
-- Bind the owner too, so a query run as the owner can't see every company.
ALTER TABLE notes FORCE ROW LEVEL SECURITY;

CREATE POLICY one_company ON notes
  -- USING: which rows a query can see, change or delete.
  -- "true" means a missing setting gives NULL and not an error. NULLIF turns the
  -- empty string, which Postgres leaves behind after a transaction, into NULL as
  -- well. Nothing equals NULL, so no company set means no rows.
  USING (company_id = NULLIF(current_setting('app.company_id', true), ''))
  -- WITH CHECK: which rows a query may write.
  WITH CHECK (company_id = NULLIF(current_setting('app.company_id', true), ''));

-- The Worker's role. It isn't the owner and can't skip the policy.
-- Set its password by hand, outside Git: ALTER ROLE app_worker PASSWORD '...';
CREATE ROLE app_worker LOGIN NOSUPERUSER NOBYPASSRLS;
GRANT SELECT, INSERT ON notes TO app_worker;
