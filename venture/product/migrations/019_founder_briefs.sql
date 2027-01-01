-- The founders' weekly numbers, over all shops that count. No shop's ID, name or text is in it.
CREATE TABLE founder_briefs (
  week    date PRIMARY KEY, -- its Monday
  body    text NOT NULL,
  made_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz
);
GRANT SELECT, INSERT ON founder_briefs TO app_worker;
GRANT UPDATE (sent_at) ON founder_briefs TO app_worker;
-- Ours, and no shop's: while a shop is chosen, it can't be read.
ALTER TABLE founder_briefs ENABLE ROW LEVEL SECURITY;
ALTER TABLE founder_briefs FORCE ROW LEVEL SECURITY;
CREATE POLICY no_shop ON founder_briefs USING (coalesce(current_setting('app.company_id', true), '') = '');
