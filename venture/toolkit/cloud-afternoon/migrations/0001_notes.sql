-- Step 5: one shared table, many companies, and the database itself keeps them apart.
-- Run once as the owner role (neondb_owner in Neon). Safe to re-run.

CREATE TABLE IF NOT EXISTS notes (
  company_id text NOT NULL,
  body       text NOT NULL
);

-- ENABLE turns row-level security on for ordinary roles.
ALTER TABLE notes ENABLE ROW LEVEL SECURITY;
-- FORCE applies it to the table's owner too. Without FORCE the owner sees every row.
ALTER TABLE notes FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS notes_by_company ON notes;
-- USING filters what a query can READ; WITH CHECK filters what it can WRITE.
-- current_setting('app.company_id', true): the `true` means "return NULL instead of an
-- error when nothing is set". NULL = anything is never true, so no company set means no rows.
-- NULLIF(..., '') covers a session where the setting was used before and is now empty.
CREATE POLICY notes_by_company ON notes
  USING      (company_id = NULLIF(current_setting('app.company_id', true), ''))
  WITH CHECK (company_id = NULLIF(current_setting('app.company_id', true), ''));

-- The Worker's own role: can log in, can read and add notes, and can NOT bypass RLS.
-- Created in SQL on purpose: in Neon, roles made in the Console join neon_superuser,
-- which can carry BYPASSRLS. A role made in SQL does not. New roles are NOBYPASSRLS by default.
-- Set its password separately in the Neon SQL Editor, never in this file:
--   ALTER ROLE ledger_desk_worker WITH PASSWORD '<long random password>';
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ledger_desk_worker') THEN
    CREATE ROLE ledger_desk_worker LOGIN;
  END IF;
END $$;
DO $$
BEGIN
  EXECUTE format('GRANT CONNECT ON DATABASE %I TO ledger_desk_worker', current_database());
END $$;
GRANT USAGE ON SCHEMA public TO ledger_desk_worker;
GRANT SELECT, INSERT ON notes TO ledger_desk_worker;
