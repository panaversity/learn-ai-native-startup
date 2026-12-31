-- Step 30: a shop that has left. Its books are kept apart until `books_until`, and nobody can sign in to it.
CREATE TABLE left_shops (
  company_id  text PRIMARY KEY REFERENCES companies,
  asked_by    text NOT NULL CHECK (asked_by IN ('owner', 'member', 'us')), -- a role, never a name
  left_at     timestamptz NOT NULL DEFAULT now(),
  books_until timestamptz NOT NULL
);
ALTER TABLE left_shops ENABLE ROW LEVEL SECURITY;
ALTER TABLE left_shops FORCE ROW LEVEL SECURITY;
CREATE POLICY one_company ON left_shops USING (company_id = NULLIF(current_setting('app.company_id', true), '')) WITH CHECK (company_id = NULLIF(current_setting('app.company_id', true), ''));
GRANT SELECT ON left_shops TO app_worker;
