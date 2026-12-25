-- Step 43: what happened in each job, what a dream proposed, and what a person let into memory.
-- The Worker writes experience and candidates. It can't write memory: only the tables' owner can, after a person said yes.
CREATE TABLE experience (
  company_id     text NOT NULL REFERENCES companies,
  experience_id  text NOT NULL, -- message:<assignment> or close:<job>
  correlation_id text NOT NULL,
  work           text NOT NULL CHECK (work IN ('message', 'close')),
  worker         text NOT NULL,
  worker_version int NOT NULL,
  asked          text NOT NULL, -- each text went through the privacy filter first
  did            text NOT NULL,
  judged         text CHECK (judged IN ('accepted', 'corrected')), -- by a person, or nobody has
  signals        jsonb NOT NULL, -- what was said in it, and by whom
  cost_usd       numeric(12, 6), -- null: a call in it had no price
  held_out       boolean NOT NULL, -- kept for the gate. No dream reads it
  at             timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, experience_id)
);
CREATE TABLE dreams (
  company_id text NOT NULL REFERENCES companies,
  dream_id   text NOT NULL,
  read       int NOT NULL, -- jobs it was shown
  proposed   int NOT NULL, -- candidates that passed the checks in code
  model      text, -- null: a person let dreams go on after they had stopped
  at         timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, dream_id)
);
CREATE TABLE candidates (
  company_id   text NOT NULL REFERENCES companies,
  candidate_id text NOT NULL,
  dream_id     text NOT NULL,
  kind         text NOT NULL CHECK (kind IN ('lesson', 'procedure')), -- a procedure can only become a draft for the KSoR
  body         text NOT NULL,
  evidence     text[] NOT NULL, -- experience IDs
  proposer     text NOT NULL, -- the model
  status       text NOT NULL CHECK (status IN ('proposed', 'refused', 'gated', 'failed', 'approved', 'released', 'retired')),
  why          text NOT NULL DEFAULT '',
  gate         jsonb, -- the cases, the judge and the result
  approved_by  text, -- a role, and never a name
  at           timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, candidate_id),
  CHECK (status NOT IN ('approved', 'released') OR (approved_by IS NOT NULL AND gate IS NOT NULL AND kind = 'lesson'))
);
CREATE TABLE memory (
  company_id   text NOT NULL REFERENCES companies,
  memory_id    text NOT NULL,
  version      int NOT NULL DEFAULT 1,
  candidate_id text NOT NULL, -- and through it the jobs it came from
  body         text NOT NULL,
  scope        text NOT NULL DEFAULT 'company' CHECK (scope = 'company'), -- what is true for all shops is a rule, and goes to the expert
  words        tsvector GENERATED ALWAYS AS (to_tsvector('simple', body)) STORED,
  status       text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'retired')),
  at           timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, memory_id, version),
  FOREIGN KEY (company_id, candidate_id) REFERENCES candidates
);
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'vector') THEN ALTER TABLE memory ADD COLUMN embedding vector(1024); END IF;
END $$;
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['experience', 'dreams', 'candidates', 'memory'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY one_company ON %I USING (company_id = NULLIF(current_setting('app.company_id', true), '')) WITH CHECK (company_id = NULLIF(current_setting('app.company_id', true), ''))$p$, t);
    EXECUTE format('GRANT SELECT ON %I TO app_worker', t);
  END LOOP;
END $$;
GRANT INSERT ON experience, dreams TO app_worker;
GRANT INSERT (company_id, candidate_id, dream_id, kind, body, evidence, proposer, status, why) ON candidates TO app_worker; -- not who approved it, and no gate
