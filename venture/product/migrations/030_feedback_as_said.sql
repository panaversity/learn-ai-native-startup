-- Step 31: feedback with the names in it, for us, as the founder decided on 2026-12-31. `body`, without them, is what a model gets.
-- The Worker can write it and can't read it, so nothing of ours can send it on by mistake. It goes with its row, after 90 days.
ALTER TABLE feedback ADD COLUMN said text CHECK (length(said) BETWEEN 1 AND 1000);
REVOKE SELECT ON feedback FROM app_worker;
GRANT SELECT (company_id, feedback_id, at, kind, role, correlation_id, body) ON feedback TO app_worker;
