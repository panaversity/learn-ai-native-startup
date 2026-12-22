-- Run as the database owner. The Worker never signs in as the owner.
-- The app sets app.company_id in each transaction. With none set, no row is visible.

CREATE ROLE app_worker LOGIN NOSUPERUSER NOBYPASSRLS; -- its password is set by hand, outside Git

-- Our own records ------------------------------------------------------------

CREATE TABLE companies (
  company_id text PRIMARY KEY,
  name       text NOT NULL,
  currency   char(3) NOT NULL,
  adapter    text NOT NULL DEFAULT 'native-neon'
);

CREATE TABLE members (
  company_id text NOT NULL REFERENCES companies,
  member_id  text NOT NULL,
  role       text NOT NULL CHECK (role IN ('owner', 'reviewer', 'viewer')),
  active     boolean NOT NULL DEFAULT true,
  PRIMARY KEY (company_id, member_id)
);

-- What the worker was asked, and what each step did.
CREATE TABLE assignments (
  company_id      text NOT NULL REFERENCES companies,
  assignment_id   text NOT NULL,
  conversation_id text NOT NULL,
  member_id       text NOT NULL,
  request         text NOT NULL,
  outcome         text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, assignment_id)
);

CREATE TABLE steps (
  company_id      text NOT NULL REFERENCES companies,
  step_id         text NOT NULL, -- the tool call's own ID, so a rerun is one step
  conversation_id text NOT NULL,
  tool            text NOT NULL,
  result          text NOT NULL,
  at              timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, step_id)
);

CREATE TABLE questions (
  company_id      text NOT NULL REFERENCES companies,
  question_id     text NOT NULL,
  subject         text NOT NULL, -- a bank line, or a receipt
  conversation_id text NOT NULL,
  task_id         text,
  question        text NOT NULL,
  reminders       int NOT NULL DEFAULT 0,
  status          text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'answered', 'open')),
  answer          text,
  PRIMARY KEY (company_id, question_id),
  UNIQUE (company_id, subject) -- one question per subject
);

-- Messages for people, waiting to be sent. Step 20 sends them.
CREATE TABLE outbox (
  company_id text NOT NULL REFERENCES companies,
  message_id text NOT NULL,
  to_member  text NOT NULL,
  kind       text NOT NULL,
  ref        text NOT NULL,
  body       text NOT NULL,
  PRIMARY KEY (company_id, message_id)
);

-- The governed door ----------------------------------------------------------

CREATE TABLE proposals (
  company_id      text NOT NULL REFERENCES companies,
  proposal_id     text NOT NULL,
  idempotency_key text NOT NULL,
  operation       text NOT NULL,
  period          text NOT NULL,
  payload         jsonb NOT NULL,
  payload_hash    text NOT NULL,
  requested_by    text NOT NULL,
  reason          text NOT NULL,
  status          text NOT NULL CHECK (status IN
    ('PENDING', 'APPROVED', 'REJECTED', 'EXPIRED', 'EXECUTING', 'COMMITTED', 'FAILED', 'INVALIDATED', 'OUTCOME_UNKNOWN')),
  reviewer_id     text NOT NULL,
  expires_at      timestamptz NOT NULL,
  note            text,
  conversation_id text NOT NULL,
  task_id         text, -- the parked tool call to wake, if there is one
  PRIMARY KEY (company_id, proposal_id),
  UNIQUE (company_id, idempotency_key)
);
-- One close of a month in flight at a time.
CREATE UNIQUE INDEX one_close_in_flight ON proposals (company_id, period)
  WHERE operation = 'close_month' AND status IN ('PENDING', 'APPROVED', 'EXECUTING', 'OUTCOME_UNKNOWN');

-- Decisions, intents, outcomes and refusals. The app can add and read, and nothing else.
CREATE TABLE audit (
  company_id      text NOT NULL REFERENCES companies,
  audit_id        bigint GENERATED ALWAYS AS IDENTITY,
  at              timestamptz NOT NULL DEFAULT now(),
  kind            text NOT NULL CHECK (kind IN ('decision', 'intent', 'outcome', 'transition')),
  operation       text NOT NULL,
  outcome         text NOT NULL,
  member_id       text NOT NULL,
  via             text NOT NULL CHECK (via IN ('agent', 'direct')),
  proposal_id     text,
  idempotency_key text,
  payload_hash    text,
  reason          text,
  controls        jsonb NOT NULL DEFAULT '[]', -- each with its rule document and version
  PRIMARY KEY (company_id, audit_id)
);

-- The shop's books, behind the native-neon adapter ---------------------------

CREATE TABLE accounts (
  company_id text NOT NULL REFERENCES companies,
  code       text NOT NULL,
  name       text NOT NULL,
  kind       text NOT NULL CHECK (kind IN ('bank', 'cash', 'income', 'expense', 'owner', 'other')),
  PRIMARY KEY (company_id, code)
);

CREATE TABLE statements (
  company_id text NOT NULL REFERENCES companies,
  period     text NOT NULL,
  opening    numeric(14, 2) NOT NULL,
  closing    numeric(14, 2) NOT NULL,
  currency   char(3) NOT NULL,
  closed_at  timestamptz,
  PRIMARY KEY (company_id, period)
);

CREATE TABLE bank_lines (
  company_id  text NOT NULL REFERENCES companies,
  bank_id     text NOT NULL, -- the bank's own ID, so a line sent twice is kept once
  period      text NOT NULL,
  date        date NOT NULL,
  amount      numeric(14, 2) NOT NULL CHECK (amount > 0),
  currency    char(3) NOT NULL,
  direction   text NOT NULL CHECK (direction IN ('in', 'out')),
  reference   text NOT NULL,
  is_reversal boolean NOT NULL DEFAULT false,
  PRIMARY KEY (company_id, bank_id)
);

CREATE TABLE open_documents (
  company_id    text NOT NULL REFERENCES companies,
  document_id   text NOT NULL,
  number        text NOT NULL,
  kind          text NOT NULL CHECK (kind IN ('invoice', 'bill', 'customer_credit', 'supplier_credit')),
  open_amount   numeric(14, 2) NOT NULL,
  currency      char(3) NOT NULL,
  expected_date date NOT NULL,
  PRIMARY KEY (company_id, document_id)
);

CREATE TABLE postings (
  company_id      text NOT NULL REFERENCES companies,
  idempotency_key text NOT NULL,
  period          text NOT NULL,
  posted_at       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, idempotency_key)
);

CREATE TABLE entries (
  company_id      text NOT NULL,
  idempotency_key text NOT NULL,
  line_no         int NOT NULL,
  date            date NOT NULL,
  debit           text NOT NULL,
  credit          text NOT NULL,
  amount          numeric(14, 2) NOT NULL CHECK (amount > 0),
  currency        char(3) NOT NULL,
  description     text NOT NULL,
  bank_id         text,
  PRIMARY KEY (company_id, idempotency_key, line_no),
  FOREIGN KEY (company_id, idempotency_key) REFERENCES postings,
  FOREIGN KEY (company_id, debit) REFERENCES accounts,
  FOREIGN KEY (company_id, credit) REFERENCES accounts,
  UNIQUE (company_id, bank_id) -- a bank line is booked once
);

CREATE TABLE receipts (
  company_id      text NOT NULL REFERENCES companies,
  idempotency_key text NOT NULL,
  sha256          text NOT NULL,
  supplier        text NOT NULL,
  date            date NOT NULL,
  amount          numeric(14, 2) NOT NULL,
  tax             numeric(14, 2),
  currency        char(3) NOT NULL,
  PRIMARY KEY (company_id, idempotency_key)
);

-- Walls: every table, forced, so even the owner role is bound -----------------

DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY one_company ON %I
      USING (company_id = NULLIF(current_setting(''app.company_id'', true), ''''))
      WITH CHECK (company_id = NULLIF(current_setting(''app.company_id'', true), ''''))', t);
  END LOOP;
END $$;

GRANT SELECT ON ALL TABLES IN SCHEMA public TO app_worker;
GRANT INSERT ON assignments, steps, questions, outbox, proposals, audit, bank_lines, postings, entries, receipts TO app_worker;
GRANT UPDATE (outcome) ON assignments TO app_worker;
GRANT UPDATE (status, answer, reminders, task_id) ON questions TO app_worker;
GRANT UPDATE (status, note, task_id) ON proposals TO app_worker;
GRANT UPDATE (closed_at) ON statements TO app_worker;
