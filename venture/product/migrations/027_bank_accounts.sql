-- Why: a shop can have more than one bank account. The statement of a month holds them all together, as the books do.
-- `parts` keeps each account's own balances, so that a forgotten account is noticed, and a mistake in one can't hide in another.
ALTER TABLE statements ADD COLUMN parts jsonb; -- [{name, opening, closing}], or null for one account from before
ALTER TABLE bank_lines ADD COLUMN account text CHECK (length(account) BETWEEN 1 AND 30);
