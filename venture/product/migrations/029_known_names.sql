-- Step 31: names that a shop's owner told us to hide from the model, such as staff and family. The filter misses one name in four.
CREATE TABLE known_names (
  company_id text NOT NULL REFERENCES companies,
  name       text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 60),
  added_by   text NOT NULL,
  added_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, name)
);
ALTER TABLE known_names ENABLE ROW LEVEL SECURITY;
ALTER TABLE known_names FORCE ROW LEVEL SECURITY;
CREATE POLICY one_company ON known_names USING (company_id = NULLIF(current_setting('app.company_id', true), '')) WITH CHECK (company_id = NULLIF(current_setting('app.company_id', true), ''));
GRANT SELECT, INSERT, DELETE ON known_names TO app_worker;
