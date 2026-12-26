-- Step 30: each shop's own connections, where each file came from, and what was deleted.

CREATE TABLE connections (
  company_id text NOT NULL REFERENCES companies,
  kind       text NOT NULL CHECK (kind IN ('bank-feed')),
  sealed     text NOT NULL, -- encrypted, and bound to this company and kind: a copy under another company can't be opened
  made_by    text NOT NULL,
  made_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, kind)
);

-- The lineage of a file: written before the file is, so that no file is without it.
CREATE TABLE files (
  company_id      text NOT NULL REFERENCES companies,
  file            text NOT NULL, -- its key in the bucket, after the company
  conversation_id text NOT NULL, -- '' when it was sent on our page
  at              timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, file, conversation_id)
);

-- What was deleted, where, and what stayed. No reference to companies: it outlives the company.
-- Only the tables' owner writes it. The Worker deletes nothing that isn't planned here.
CREATE TABLE erasures (
  company_id      text NOT NULL,
  erasure_id      text NOT NULL,
  scope           text NOT NULL CHECK (scope IN ('conversation', 'company')),
  conversation_id text, -- null: the whole company
  asked_by        text NOT NULL CHECK (asked_by IN ('owner', 'member', 'us')), -- a role, never a name
  begun_at        timestamptz NOT NULL DEFAULT now(),
  plan            jsonb, -- the IDs to delete. Emptied when it is done
  done_at         timestamptz,
  result          jsonb, -- for each store: found, removed, left
  kept            jsonb, -- what stayed, and why
  PRIMARY KEY (company_id, erasure_id)
);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['connections', 'files', 'erasures'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY one_company ON %I USING (company_id = NULLIF(current_setting('app.company_id', true), '')) WITH CHECK (company_id = NULLIF(current_setting('app.company_id', true), ''))$p$, t);
  END LOOP;
END $$;
-- For a deletion, by an owner of the tables who doesn't stand above the walls. The Worker has no right to delete here.
CREATE POLICY drop_own ON company_ids FOR DELETE USING (company_id = NULLIF(current_setting('app.company_id', true), ''));
CREATE POLICY drop_own ON close_schedule FOR DELETE USING (company_id = NULLIF(current_setting('app.company_id', true), ''));
GRANT SELECT, INSERT, DELETE ON connections TO app_worker;
GRANT SELECT, INSERT ON files TO app_worker;
GRANT SELECT ON erasures TO app_worker;
