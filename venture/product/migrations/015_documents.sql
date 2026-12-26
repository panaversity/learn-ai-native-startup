-- Step 32: a shop's own documents, cut into passages that can be searched by meaning, and the rules our expert approved.
-- pgvector must be there on Neon: `npm run setup` checks it. The free demo has a Postgres without it, and searches by words only.

CREATE TABLE documents (
  company_id  text NOT NULL REFERENCES companies,
  document_id text NOT NULL, -- the fingerprint of its text: the same text twice is one document
  name        text NOT NULL,
  body        text NOT NULL,
  added_by    text NOT NULL,
  added_at    timestamptz NOT NULL DEFAULT now(),
  status      text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'ready', 'failed')),
  PRIMARY KEY (company_id, document_id)
);
CREATE TABLE passages (
  company_id  text NOT NULL,
  document_id text NOT NULL,
  passage     int NOT NULL,
  line_from   int NOT NULL,
  line_to     int NOT NULL,
  heading     text NOT NULL,
  body        text NOT NULL,
  words       tsvector GENERATED ALWAYS AS (to_tsvector('simple', heading || ' ' || body)) STORED,
  PRIMARY KEY (company_id, document_id, passage),
  FOREIGN KEY (company_id, document_id) REFERENCES documents ON DELETE CASCADE
);
-- What our expert approved, the same for every shop. Written only by the tables' owner, with `npm run knowledge`.
CREATE TABLE knowledge_passages (
  document  text NOT NULL,
  version   text NOT NULL,
  passage   int NOT NULL,
  line_from int NOT NULL,
  line_to   int NOT NULL,
  heading   text NOT NULL,
  body      text NOT NULL,
  words     tsvector GENERATED ALWAYS AS (to_tsvector('simple', heading || ' ' || body)) STORED,
  PRIMARY KEY (document, passage)
);

-- No index over the vectors: one shop has a few hundred passages, found by its ID, and then all are compared. An
-- approximate index looks at every shop's passages first and lets the wall take them away after, so it could miss ours.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'vector') THEN
    CREATE EXTENSION IF NOT EXISTS vector;
    ALTER TABLE passages ADD COLUMN embedding vector(1024);
    ALTER TABLE knowledge_passages ADD COLUMN embedding vector(1024);
  ELSE RAISE NOTICE 'pgvector is not here: documents are searched by words only';
  END IF;
END $$;

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['documents', 'passages'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY one_company ON %I USING (company_id = NULLIF(current_setting(''app.company_id'', true), '''')) WITH CHECK (company_id = NULLIF(current_setting(''app.company_id'', true), ''''))', t);
  END LOOP;
END $$;
ALTER TABLE knowledge_passages ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_passages FORCE ROW LEVEL SECURITY;
CREATE POLICY for_everyone ON knowledge_passages FOR SELECT USING (true);
CREATE POLICY published ON knowledge_passages USING (current_setting('app.publishing', true) = 'yes') WITH CHECK (current_setting('app.publishing', true) = 'yes');

GRANT SELECT, INSERT, DELETE, UPDATE (status, name, added_by, added_at) ON documents TO app_worker;
GRANT SELECT, INSERT, DELETE ON passages TO app_worker;
GRANT SELECT ON knowledge_passages TO app_worker;
