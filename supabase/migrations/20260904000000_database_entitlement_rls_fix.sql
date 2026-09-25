-- Database entitlement boundary fixes for premium feature bypasses.
-- This migration adds narrow, defense-in-depth checks at the DB layer so the
-- existing server-side feature checks cannot be bypassed by direct authenticated
-- Supabase writes.

-- ============================================================
-- 1) Brand limits: enforce per-tier cap at the DB layer
-- ============================================================
CREATE OR REPLACE FUNCTION public.enforce_brand_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tier public.plan_tier;
  v_limit integer;
  v_count integer;
BEGIN
  IF current_setting('role', true) = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.user_id IS NULL THEN
    RAISE EXCEPTION 'Brand user_id is required';
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'Brand ownership cannot be reassigned';
  END IF;

  -- Serialize per-user brand creation to avoid race conditions between concurrent inserts.
  PERFORM pg_advisory_xact_lock(hashtextextended('brand_limit:' || NEW.user_id::text, 0));

  v_tier := public.get_active_tier(NEW.user_id);
  IF v_tier = 'agency' THEN
    RETURN NEW;
  END IF;

  v_limit := CASE v_tier
    WHEN 'free' THEN 1
    WHEN 'pro' THEN 3
    ELSE 1
  END;

  SELECT COUNT(*)::int INTO v_count
  FROM public.brands
  WHERE user_id = NEW.user_id
    AND id IS DISTINCT FROM CASE WHEN TG_OP = 'UPDATE' THEN OLD.id ELSE NULL::uuid END;

  IF v_count >= v_limit THEN
    RAISE EXCEPTION 'Brand limit reached for the current plan';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_brands_limit ON public.brands;
CREATE TRIGGER trg_brands_limit
BEFORE INSERT OR UPDATE OF user_id ON public.brands
FOR EACH ROW
EXECUTE FUNCTION public.enforce_brand_limit();

-- ============================================================
-- 2) Scheduling: Free users may not set scheduled_for or transition to
--    the scheduling state; they may still make ordinary non-scheduling
--    status changes that the app already permits.
-- ============================================================
CREATE OR REPLACE FUNCTION public.enforce_generated_content_scheduling_entitlement()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF current_setting('role', true) = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'Cannot reassign content ownership';
  END IF;

  IF public.get_active_tier(auth.uid()) = 'free' THEN
    IF NEW.scheduled_for IS DISTINCT FROM OLD.scheduled_for THEN
      RAISE EXCEPTION 'Scheduling is available on Pro and above';
    END IF;

    IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status = 'scheduled' THEN
      RAISE EXCEPTION 'Scheduling is available on Pro and above';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_generated_content_scheduling_entitlement ON public.generated_content;
CREATE TRIGGER trg_generated_content_scheduling_entitlement
BEFORE UPDATE OF scheduled_for, status ON public.generated_content
FOR EACH ROW
EXECUTE FUNCTION public.enforce_generated_content_scheduling_entitlement();

-- ============================================================
-- 3) Share links: prevent free users from creating or modifying them
-- ============================================================
CREATE OR REPLACE FUNCTION public.enforce_share_link_entitlement()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF current_setting('role', true) = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF public.get_active_tier(auth.uid()) = 'free' THEN
    RAISE EXCEPTION 'Share links are available on Pro and above';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_share_links_entitlement ON public.share_links;
CREATE TRIGGER trg_share_links_entitlement
BEFORE INSERT OR UPDATE OF user_id, content_id, token, expires_at, view_count ON public.share_links
FOR EACH ROW
EXECUTE FUNCTION public.enforce_share_link_entitlement();

-- ============================================================
-- 4) Team workspaces: Agency-only creation/management boundary
-- ============================================================
CREATE OR REPLACE FUNCTION public.workspace_has_admin_role(_workspace_id UUID, _user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members
    WHERE workspace_id = _workspace_id
      AND user_id = _user_id
      AND role IN ('owner', 'admin')
  );
$$;

REVOKE EXECUTE ON FUNCTION public.workspace_has_admin_role(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.workspace_has_admin_role(uuid, uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.create_workspace_with_owner(_name TEXT)
RETURNS public.workspaces
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_ws public.workspaces;
  uid UUID := auth.uid();
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF public.get_active_tier(uid) <> 'agency' THEN
    RAISE EXCEPTION 'Team workspaces require an Agency subscription';
  END IF;

  IF _name IS NULL OR length(btrim(_name)) = 0 THEN
    RAISE EXCEPTION 'Workspace name required';
  END IF;

  INSERT INTO public.workspaces (name, owner_id)
  VALUES (btrim(_name), uid)
  RETURNING * INTO new_ws;

  INSERT INTO public.workspace_members (workspace_id, user_id, role)
  VALUES (new_ws.id, uid, 'owner')
  ON CONFLICT (workspace_id, user_id) DO NOTHING;

  RETURN new_ws;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_workspace_with_owner(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_workspace_with_owner(TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.accept_workspace_invitation(_token TEXT)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  inv RECORD;
  uid UUID := auth.uid();
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF public.get_active_tier(uid) <> 'agency' THEN
    RAISE EXCEPTION 'Team workspaces require an Agency subscription';
  END IF;

  SELECT * INTO inv FROM public.workspace_invitations
   WHERE token = _token AND accepted_at IS NULL AND expires_at > now()
   LIMIT 1;

  IF inv IS NULL THEN
    RAISE EXCEPTION 'Invitation invalid or expired';
  END IF;

  INSERT INTO public.workspace_members (workspace_id, user_id, role)
  VALUES (inv.workspace_id, uid, inv.role)
  ON CONFLICT (workspace_id, user_id) DO UPDATE SET role = EXCLUDED.role;

  UPDATE public.workspace_invitations SET accepted_at = now() WHERE id = inv.id;
  RETURN inv.workspace_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.accept_workspace_invitation(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_workspace_invitation(TEXT) TO authenticated;

-- ============================================================
-- 5) RLS policy tightening for team workspaces and invitations
-- ============================================================
DROP POLICY IF EXISTS "Owner creates workspace" ON public.workspaces;
CREATE POLICY "Owner creates workspace" ON public.workspaces
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = owner_id
    AND public.get_active_tier(auth.uid()) = 'agency'
  );

DROP POLICY IF EXISTS "Admins update workspace" ON public.workspaces;
CREATE POLICY "Admins update workspace" ON public.workspaces
  FOR UPDATE TO authenticated
  USING (
    public.get_active_tier(auth.uid()) = 'agency'
    AND public.workspace_has_admin_role(id, auth.uid())
  )
  WITH CHECK (
    public.get_active_tier(auth.uid()) = 'agency'
    AND public.workspace_has_admin_role(id, auth.uid())
  );

DROP POLICY IF EXISTS "Owner deletes workspace" ON public.workspaces;
CREATE POLICY "Owner deletes workspace" ON public.workspaces
  FOR DELETE TO authenticated
  USING (
    auth.uid() = owner_id
    AND public.get_active_tier(auth.uid()) = 'agency'
  );

DROP POLICY IF EXISTS "Admins add members" ON public.workspace_members;
CREATE POLICY "Admins add members" ON public.workspace_members
  FOR INSERT TO authenticated
  WITH CHECK (
    public.get_active_tier(auth.uid()) = 'agency'
    AND (
      public.workspace_has_admin_role(workspace_id, auth.uid())
      OR auth.uid() = user_id
    )
  );

DROP POLICY IF EXISTS "Admins update members" ON public.workspace_members;
CREATE POLICY "Admins update members" ON public.workspace_members
  FOR UPDATE TO authenticated
  USING (
    public.get_active_tier(auth.uid()) = 'agency'
    AND public.workspace_has_admin_role(workspace_id, auth.uid())
  )
  WITH CHECK (
    public.get_active_tier(auth.uid()) = 'agency'
    AND public.workspace_has_admin_role(workspace_id, auth.uid())
  );

DROP POLICY IF EXISTS "Admins remove members" ON public.workspace_members;
CREATE POLICY "Admins remove members" ON public.workspace_members
  FOR DELETE TO authenticated
  USING (
    public.get_active_tier(auth.uid()) = 'agency'
    AND (
      public.workspace_has_admin_role(workspace_id, auth.uid())
      OR auth.uid() = user_id
    )
  );

DROP POLICY IF EXISTS "Admins manage invitations" ON public.workspace_invitations;
CREATE POLICY "Admins insert invitations" ON public.workspace_invitations
  FOR INSERT TO authenticated
  WITH CHECK (
    public.get_active_tier(auth.uid()) = 'agency'
    AND public.workspace_has_admin_role(workspace_id, auth.uid())
  );

CREATE POLICY "Admins update invitations" ON public.workspace_invitations
  FOR UPDATE TO authenticated
  USING (
    public.get_active_tier(auth.uid()) = 'agency'
    AND public.workspace_has_admin_role(workspace_id, auth.uid())
  )
  WITH CHECK (
    public.get_active_tier(auth.uid()) = 'agency'
    AND public.workspace_has_admin_role(workspace_id, auth.uid())
  );

CREATE POLICY "Admins delete invitations" ON public.workspace_invitations
  FOR DELETE TO authenticated
  USING (
    public.get_active_tier(auth.uid()) = 'agency'
    AND public.workspace_has_admin_role(workspace_id, auth.uid())
  );

-- Existing public invitation read policies remain unchanged; they are not a premium write path.
