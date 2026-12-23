-- On Neon, the tables' owner stands above row-level security, and this function runs as the owner.
-- So it names the shop itself. Without that, somebody removed from one shop was out of all of them.
CREATE OR REPLACE FUNCTION auth.copy_member() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    PERFORM set_config('app.company_id', OLD."organizationId", true);
    UPDATE members SET active = false WHERE company_id = OLD."organizationId" AND member_id = OLD."userId";
  END IF;
  IF TG_OP <> 'DELETE' THEN
    PERFORM set_config('app.company_id', NEW."organizationId", true);
    INSERT INTO members (company_id, member_id, role, email) SELECT NEW."organizationId", u.id, NEW.role, u.email FROM auth."user" u WHERE u.id = NEW."userId"
      ON CONFLICT (company_id, member_id) DO UPDATE SET role = EXCLUDED.role, email = EXCLUDED.email, active = true;
  END IF;
  RETURN NULL;
END $$;
