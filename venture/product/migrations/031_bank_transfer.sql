-- The founder's plan of 2027-01-01: no free time, a bill when a month is signed, paid by bank transfer.
ALTER TABLE subscriptions ADD COLUMN pay_by text NOT NULL DEFAULT 'stripe' CHECK (pay_by IN ('stripe', 'transfer'));
ALTER TABLE subscriptions DROP CONSTRAINT subscriptions_check;
ALTER TABLE subscriptions ADD CONSTRAINT paid_somehow CHECK (status IN ('trial', 'ended') OR pay_by = 'transfer' OR stripe_subscription IS NOT NULL);
-- The Worker may make a row for a new customer of the payment company, and nothing more: a plan by transfer, or free time, is a person's word.
REVOKE INSERT ON subscriptions FROM app_worker;
GRANT INSERT (company_id, stripe_customer) ON subscriptions TO app_worker;

-- A month is one bill (month), or two halves: one when a person decides that it can't be signed for want of bills (half),
-- and one if it is signed after all (rest).
ALTER TABLE charges ADD COLUMN billed_at timestamptz NOT NULL DEFAULT now(), -- the days to pay count from here
  ADD COLUMN paid_at timestamptz, -- by bank transfer: when a person here saw the money
  ADD COLUMN why text CHECK (length(why) <= 1000), -- of a half: what was missing, for the shop to read
  ALTER COLUMN proposal_id DROP NOT NULL;
ALTER TABLE charges DROP CONSTRAINT charges_pkey, ADD PRIMARY KEY (company_id, period, band);
ALTER TABLE charges ADD CONSTRAINT a_half_has_a_reason CHECK (band <> 'half' OR why IS NOT NULL), ADD CONSTRAINT signed_or_half CHECK (band = 'half' OR proposal_id IS NOT NULL);
CREATE UNIQUE INDEX one_bill_for_a_signed_month ON charges (company_id, period) WHERE band <> 'half';
