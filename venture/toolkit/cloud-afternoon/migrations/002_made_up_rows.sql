-- Two made-up companies. The policy applies to this script too, so each insert
-- names its company first.
BEGIN;
SELECT set_config('app.company_id', 'sample-bakery', true);
INSERT INTO notes VALUES ('sample-bakery', 'Flour bill still to match'),
                         ('sample-bakery', 'Till short by 2.00 on Friday');
SELECT set_config('app.company_id', 'sample-toyshop', true);
INSERT INTO notes VALUES ('sample-toyshop', 'Supplier credit note expected');
COMMIT;
