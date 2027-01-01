-- Step 24: how long we keep what isn't part of the books, as the founder decided on 2026-12-31. A shop's entries, bills,
-- approvals and case files never go by date. Change a period with `npm run retention`, not here.
UPDATE retention SET decided_at = now(), keep_days = CASE data_class
  WHEN 'conversations' THEN 90 WHEN 'messages' THEN 90 WHEN 'feedback' THEN 90 WHEN 'access_log' THEN 365 WHEN 'sign_ins' THEN 30 END
WHERE keep_days IS NULL AND data_class IN ('conversations', 'messages', 'feedback', 'access_log', 'sign_ins');
