-- Step 33: who got in, who changed what they may do, and what we did ourselves. The door's own audit already holds
-- every action on the books, so it isn't copied here. The database writes most of this, so no page can forget it.

CREATE TABLE access_log (
  company_id text NOT NULL, -- 'all' for what we did to every shop. No reference: that isn't a company
  log_id     bigint GENERATED ALWAYS AS IDENTITY,
  at         timestamptz NOT NULL DEFAULT now(),
  actor      text NOT NULL, -- a member's ID, 'us', or '' when the database can't tell
  action     text NOT NULL,
  about      text NOT NULL DEFAULT '', -- an ID. Never an email, a number or a name of a person
  detail     text NOT NULL DEFAULT '' CHECK (length(detail) <= 200),
  PRIMARY KEY (company_id, log_id)
);
CREATE INDEX access_log_by_time ON access_log (company_id, at);

-- Once a month an owner is asked whether the people and apps are still right.
CREATE TABLE access_reviews (
  company_id   text NOT NULL REFERENCES companies,
  month        text NOT NULL CHECK (month ~ '^\d{4}-\d{2}$'),
  asked_at     timestamptz NOT NULL DEFAULT now(),
  confirmed_at timestamptz,
  confirmed_by text,
  seen         jsonb, -- exactly what they confirmed: IDs and roles
  PRIMARY KEY (company_id, month)
);

-- How long we keep each kind of data. Null means that the founder hasn't decided, and then nothing is deleted.
CREATE TABLE retention (
  data_class text PRIMARY KEY,
  keep_days  int CHECK (keep_days >= 30),
  decided_at timestamptz
);
INSERT INTO retention (data_class) VALUES ('access_log'), ('conversations'), ('feedback'), ('messages'), ('sign_ins');

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['access_log', 'access_reviews', 'retention'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;
CREATE POLICY one_company ON access_log
  USING (company_id = NULLIF(current_setting('app.company_id', true), '')) WITH CHECK (company_id = NULLIF(current_setting('app.company_id', true), ''));
-- Every signed-in shop may read what we did to all of them. Without a shop, nothing is shown.
CREATE POLICY for_all ON access_log FOR SELECT USING (company_id = 'all' AND NULLIF(current_setting('app.company_id', true), '') IS NOT NULL);
CREATE POLICY one_company ON access_reviews
  USING (company_id = NULLIF(current_setting('app.company_id', true), '')) WITH CHECK (company_id = NULLIF(current_setting('app.company_id', true), ''));
CREATE POLICY everyone_reads ON retention FOR SELECT USING (true);
CREATE POLICY owner_decides ON retention FOR UPDATE USING (true);

-- The Worker adds and reads. It can't change a line, take one away, or choose its time.
GRANT SELECT, INSERT (company_id, actor, action, about, detail) ON access_log TO app_worker;
GRANT SELECT, INSERT (company_id, month), UPDATE (confirmed_at, confirmed_by, seen) ON access_reviews TO app_worker;
GRANT SELECT ON retention TO app_worker;

-- These run as the tables' owner, who on Neon stands above the walls. So each statement names the company.
CREATE FUNCTION note_access(company text, who text, what text, about text, detail text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE before text := current_setting('app.company_id', true);
BEGIN
  PERFORM set_config('app.company_id', company, true);
  INSERT INTO access_log (company_id, actor, action, about, detail)
    VALUES (company, COALESCE(NULLIF(who, ''), current_setting('app.member_id', true), ''), what, COALESCE(about, ''), left(COALESCE(detail, ''), 200));
  PERFORM set_config('app.company_id', COALESCE(before, ''), true);
END $$;
REVOKE EXECUTE ON FUNCTION note_access FROM PUBLIC;

CREATE FUNCTION log_access() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  n jsonb := CASE WHEN TG_OP = 'DELETE' THEN NULL ELSE to_jsonb(NEW) END;
  o jsonb := CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE to_jsonb(OLD) END;
  r jsonb := COALESCE(n, o);
  c text := r->>'company_id';
  gone boolean := TG_OP = 'DELETE';
BEGIN
  CASE TG_TABLE_NAME
    WHEN 'members' THEN
      IF TG_OP = 'INSERT' OR (NOT (o->>'active')::boolean AND (n->>'active')::boolean) THEN PERFORM note_access(c, '', 'member_joined', r->>'member_id', r->>'role');
      ELSIF (o->>'active')::boolean AND NOT (n->>'active')::boolean THEN PERFORM note_access(c, '', 'member_left', r->>'member_id', o->>'role');
      ELSIF o->>'role' <> n->>'role' THEN PERFORM note_access(c, '', 'role_changed', r->>'member_id', (o->>'role') || ' to ' || (n->>'role'));
      END IF;
    WHEN 'app_rights' THEN PERFORM note_access(c, r->>'member_id', CASE WHEN gone THEN 'app_may_not_sign' ELSE 'app_may_sign' END, r->>'client_id', '');
    WHEN 'whatsapp_links' THEN PERFORM note_access(c, r->>'member_id', CASE WHEN gone THEN 'number_unlinked' ELSE 'number_linked' END, r->>'member_id', '');
    WHEN 'connections' THEN PERFORM note_access(c, CASE WHEN gone THEN '' ELSE r->>'made_by' END, CASE WHEN gone THEN 'connection_ended' ELSE 'connection_made' END, r->>'kind', '');
    WHEN 'documents' THEN PERFORM note_access(c, '', 'document_deleted', r->>'document_id', '');
    WHEN 'api_keys' THEN
      IF TG_OP = 'INSERT' THEN PERFORM note_access(c, r->>'made_by', 'key_made', r->>'key_id', (SELECT string_agg(s, ', ') FROM jsonb_array_elements_text(r->'scopes') s));
      ELSIF o->>'revoked_at' IS NULL AND n->>'revoked_at' IS NOT NULL THEN PERFORM note_access(c, '', 'key_ended', r->>'key_id', '');
      END IF;
    WHEN 'webhooks' THEN
      IF TG_OP = 'INSERT' THEN PERFORM note_access(c, r->>'made_by', 'address_added', r->>'webhook_id', '');
      ELSIF o->>'ended_at' IS NULL AND n->>'ended_at' IS NOT NULL THEN PERFORM note_access(c, '', 'address_ended', r->>'webhook_id', '');
      END IF;
    WHEN 'workers' THEN
      IF o->>'status' <> n->>'status' THEN PERFORM note_access(c, r->>'changed_by', 'worker_' || (n->>'status'), r->>'worker', ''); END IF;
    WHEN 'erasures' THEN
      IF r->>'scope' = 'conversation' THEN PERFORM note_access(c, 'us', 'conversation_deleted', r->>'conversation_id', 'asked by ' || (r->>'asked_by')); END IF;
  END CASE;
  RETURN NULL;
END $$;
CREATE TRIGGER log_access AFTER INSERT OR UPDATE ON members FOR EACH ROW EXECUTE FUNCTION log_access();
CREATE TRIGGER log_access AFTER INSERT OR DELETE ON app_rights FOR EACH ROW EXECUTE FUNCTION log_access();
CREATE TRIGGER log_access AFTER INSERT OR DELETE ON whatsapp_links FOR EACH ROW EXECUTE FUNCTION log_access();
CREATE TRIGGER log_access AFTER INSERT OR DELETE ON connections FOR EACH ROW EXECUTE FUNCTION log_access();
CREATE TRIGGER log_access AFTER DELETE ON documents FOR EACH ROW EXECUTE FUNCTION log_access();
CREATE TRIGGER log_access AFTER INSERT OR UPDATE ON api_keys FOR EACH ROW EXECUTE FUNCTION log_access();
CREATE TRIGGER log_access AFTER INSERT OR UPDATE ON webhooks FOR EACH ROW EXECUTE FUNCTION log_access();
CREATE TRIGGER log_access AFTER UPDATE ON workers FOR EACH ROW EXECUTE FUNCTION log_access();
CREATE TRIGGER log_access AFTER INSERT ON erasures FOR EACH ROW EXECUTE FUNCTION log_access();

-- A sign-in is told only to the shop it opened. The person's other shops learn nothing of it.
CREATE FUNCTION auth.log_sign_in() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF TG_TABLE_NAME = 'session' THEN
    IF NEW."activeOrganizationId" IS NOT NULL AND (TG_OP = 'INSERT' OR NEW."activeOrganizationId" IS DISTINCT FROM OLD."activeOrganizationId") THEN
      PERFORM note_access(NEW."activeOrganizationId", NEW."userId", CASE TG_OP WHEN 'INSERT' THEN 'signed_in' ELSE 'opened_shop' END, NEW."userId", '');
    END IF;
  ELSIF TG_OP = 'INSERT' THEN
    IF NEW."referenceId" IS NOT NULL THEN PERFORM note_access(NEW."referenceId", NEW."userId", 'app_connected', NEW."clientId", ''); END IF;
  ELSIF OLD."referenceId" IS NOT NULL THEN PERFORM note_access(OLD."referenceId", OLD."userId", 'app_disconnected', OLD."clientId", '');
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER log_sign_in AFTER INSERT OR UPDATE ON auth."session" FOR EACH ROW EXECUTE FUNCTION auth.log_sign_in();
CREATE TRIGGER log_sign_in AFTER INSERT OR DELETE ON auth."oauthConsent" FOR EACH ROW EXECUTE FUNCTION auth.log_sign_in();

-- The Worker's schedule calls these two. It can't choose what is old: the table above says it.
CREATE FUNCTION expire_rows() RETURNS TABLE (data_class text, n bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE
  c text := NULLIF(current_setting('app.company_id', true), '');
  days int;
BEGIN
  IF c IS NULL THEN RETURN; END IF;
  SELECT keep_days INTO days FROM retention r WHERE r.data_class = 'feedback';
  IF days IS NOT NULL THEN
    RETURN QUERY WITH gone AS (DELETE FROM feedback WHERE company_id = c AND at < now() - make_interval(days => days) RETURNING 1) SELECT 'feedback', count(*) FROM gone;
  END IF;
  -- Only the words go. The row stays, so that nothing is sent a second time.
  SELECT keep_days INTO days FROM retention r WHERE r.data_class = 'messages';
  IF days IS NOT NULL THEN
    RETURN QUERY WITH gone AS (UPDATE outbox SET body = '[expired]' WHERE company_id = c AND sent_at < now() - make_interval(days => days) AND body NOT IN ('[expired]', '[erased]') RETURNING 1),
      told AS (UPDATE webhook_messages SET body = '[expired]' WHERE company_id = c AND sent_at < now() - make_interval(days => days) AND body <> '[expired]' RETURNING 1)
      SELECT 'messages', (SELECT count(*) FROM gone) + (SELECT count(*) FROM told);
  END IF;
  SELECT keep_days INTO days FROM retention r WHERE r.data_class = 'access_log';
  IF days IS NOT NULL THEN
    RETURN QUERY WITH gone AS (DELETE FROM access_log WHERE company_id = c AND at < now() - make_interval(days => days) RETURNING 1) SELECT 'access_log', count(*) FROM gone;
  END IF;
END $$;
-- Sign-ins that ended, with the addresses they came from, and codes nobody used. They belong to no single shop.
CREATE FUNCTION expire_sign_ins() RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE days int; n bigint;
BEGIN
  SELECT keep_days INTO days FROM retention WHERE data_class = 'sign_ins';
  IF days IS NULL THEN RETURN 0; END IF;
  WITH s AS (DELETE FROM auth."session" WHERE "expiresAt" < now() - make_interval(days => days) RETURNING 1),
    v AS (DELETE FROM auth."verification" WHERE "expiresAt" < now() - make_interval(days => days) RETURNING 1)
    SELECT (SELECT count(*) FROM s) + (SELECT count(*) FROM v) INTO n;
  RETURN n;
END $$;
REVOKE EXECUTE ON FUNCTION expire_rows, expire_sign_ins FROM PUBLIC;
GRANT EXECUTE ON FUNCTION expire_rows, expire_sign_ins TO app_worker;
