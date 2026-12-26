-- Who pays, and for which months. No card, and no name: those are with the payment company.
CREATE TABLE subscriptions (
  company_id      text PRIMARY KEY REFERENCES companies,
  status          text NOT NULL DEFAULT 'trial' CHECK (status IN ('trial', 'active', 'past_due', 'ended')),
  trial_until     timestamptz, -- null: the usual time after the shop was opened. The founder may set another by hand
  stripe_customer text UNIQUE,
  stripe_subscription text,
  started_at      timestamptz, -- months signed before it are free
  changed_at      timestamptz NOT NULL DEFAULT now(),
  CHECK (status IN ('trial', 'ended') OR stripe_subscription IS NOT NULL)
);
-- One closed month is one charge, whatever happened on the way to it.
CREATE TABLE charges (
  company_id      text NOT NULL REFERENCES companies,
  period          text NOT NULL,
  proposal_id     text NOT NULL, -- what the accountant signed
  correlation_id  text NOT NULL,
  band            text NOT NULL,
  bank_lines      int NOT NULL,
  amount          numeric(12, 2) NOT NULL CHECK (amount >= 0),
  currency        text NOT NULL,
  accepted_at     timestamptz NOT NULL,
  tried_at        timestamptz, -- when we first told the payment company
  reported_at     timestamptz, -- when it said that it knows
  disputed_at     timestamptz,
  disputed_by     text,
  dispute_note    text CHECK (length(dispute_note) <= 1000),
  dispute_outcome text CHECK (dispute_outcome IN ('upheld', 'refused')),
  dispute_answer  text CHECK (length(dispute_answer) <= 1000),
  decided_at      timestamptz,
  credited_at     timestamptz,
  PRIMARY KEY (company_id, period),
  CHECK ((dispute_outcome IS NULL) = (decided_at IS NULL)),
  CHECK (dispute_outcome IS NULL OR disputed_at IS NOT NULL),
  CHECK (credited_at IS NULL OR dispute_outcome = 'upheld')
);
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['subscriptions', 'charges'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY one_company ON %I USING (company_id = NULLIF(current_setting('app.company_id', true), '')) WITH CHECK (company_id = NULLIF(current_setting('app.company_id', true), ''))$p$, t);
  END LOOP;
END $$;
-- The payment company names its customer, not our shop: only the row with exactly this one.
CREATE POLICY one_customer ON subscriptions FOR SELECT USING (stripe_customer = NULLIF(current_setting('app.stripe_customer', true), ''));

GRANT SELECT, INSERT ON subscriptions, charges TO app_worker;
GRANT UPDATE (status, stripe_customer, stripe_subscription, started_at, changed_at) ON subscriptions TO app_worker;
-- The Worker can't change a price, a month or how a dispute ended: a person decides that, with the owner's login.
GRANT UPDATE (tried_at, reported_at, disputed_at, disputed_by, dispute_note, credited_at) ON charges TO app_worker;
