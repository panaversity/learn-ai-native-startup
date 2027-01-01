-- Step 44: which lessons a shop's worker reads, as numbered releases that never change. A new one is tried on a few jobs first.
CREATE TABLE releases (
  company_id  text NOT NULL REFERENCES companies,
  release     int NOT NULL CHECK (release > 0),
  manifest    jsonb NOT NULL, -- the lessons, word for word, how each was gated, who approved it, and what was shared at the time
  status      text NOT NULL CHECK (status IN ('canary', 'current', 'replaced', 'rolled_back')),
  made_at     timestamptz NOT NULL DEFAULT now(),
  approved_by text NOT NULL, -- a role, and never a name
  ended_at    timestamptz,
  ended_by    text CHECK (ended_by IN ('code', 'founder')),
  why         text NOT NULL DEFAULT '',
  PRIMARY KEY (company_id, release)
);
CREATE UNIQUE INDEX one_canary ON releases (company_id) WHERE status = 'canary';
CREATE UNIQUE INDEX one_current ON releases (company_id) WHERE status = 'current';
ALTER TABLE releases ENABLE ROW LEVEL SECURITY;
ALTER TABLE releases FORCE ROW LEVEL SECURITY;
CREATE POLICY one_company ON releases USING (company_id = NULLIF(current_setting('app.company_id', true), '')) WITH CHECK (company_id = NULLIF(current_setting('app.company_id', true), ''));

-- Nobody rewrites a release, not even we. And code may only take one back, never let one in.
CREATE FUNCTION keep_release() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
  IF (NEW.company_id, NEW.release, NEW.manifest, NEW.made_at, NEW.approved_by) IS DISTINCT FROM (OLD.company_id, OLD.release, OLD.manifest, OLD.made_at, OLD.approved_by) THEN RAISE EXCEPTION 'A release never changes'; END IF;
  IF current_user = 'app_worker' AND NOT (OLD.status = 'canary' AND NEW.status = 'rolled_back') THEN RAISE EXCEPTION 'Only a person lets a release in'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER keep_release BEFORE UPDATE ON releases FOR EACH ROW EXECUTE FUNCTION keep_release();
GRANT SELECT, UPDATE (status, ended_at, ended_by, why) ON releases TO app_worker;

-- With which release a job was done. Null: with none.
ALTER TABLE assignments ADD COLUMN release int;
ALTER TABLE experience ADD COLUMN release int;
