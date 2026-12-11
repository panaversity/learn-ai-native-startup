-- Two MADE-UP shops. No real shop, person or customer data, ever.
-- Inserted as the owner. Each insert sets its own company first, because
-- FORCE + WITH CHECK means even the owner can only write its own company's rows.
BEGIN;
SELECT set_config('app.company_id', 'demo-kiryana-a', true);
INSERT INTO notes (company_id, body) VALUES
  ('demo-kiryana-a', 'Demo Kiryana A: flour bag bought, Rs 4,250 (made-up)'),
  ('demo-kiryana-a', 'Demo Kiryana A: electricity bill due on the 15th (made-up)');
COMMIT;
BEGIN;
SELECT set_config('app.company_id', 'demo-kiryana-b', true);
INSERT INTO notes (company_id, body) VALUES
  ('demo-kiryana-b', 'Demo Kiryana B: udhaar from a regular customer, Rs 1,200 (made-up)');
COMMIT;
