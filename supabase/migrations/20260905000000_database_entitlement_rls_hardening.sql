-- Additional DB entitlement hardening (2026-09-05)
-- Narrow, idempotent migration adding triggers and policy adjustments
-- Do NOT apply in this environment; review then run in staging.

-- ============================================================
-- 1) Block Free users from INSERTing scheduled generated_content
-- ============================================================
CREATE OR REPLACE FUNCTION public.enforce_generated_content_scheduling_entitlement_on_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- allow server/service role bypass
  IF current_setting('role', true) = 'service_role' THEN
    RETURN NEW;
  END IF;

  -- only enforce for authenticated sessions
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  -- defensive ownership check: clients must not create content for others
  IF NEW.user_id IS NOT NULL AND NEW.user_id::text <> auth.uid()::text THEN
    RAISE EXCEPTION 'Cannot create content for another user';
  END IF;

  IF public.get_active_tier(auth.uid()) = 'free' THEN
    IF NEW.scheduled_for IS NOT NULL THEN
      RAISE EXCEPTION 'Scheduling is available on Pro and above';
    END IF;
    IF NEW.status IS NOT NULL AND NEW.status = 'scheduled' THEN
      RAISE EXCEPTION 'Scheduling is available on Pro and above';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_generated_content_scheduling_entitlement_insert ON public.generated_content;
CREATE TRIGGER trg_generated_content_scheduling_entitlement_insert
BEFORE INSERT ON public.generated_content
FOR EACH ROW
EXECUTE FUNCTION public.enforce_generated_content_scheduling_entitlement_on_insert();


-- ============================================================
-- 2) Remove self-insert from workspace_members INSERT policy
-- ============================================================
DROP POLICY IF EXISTS "Admins add members" ON public.workspace_members;
CREATE POLICY "Admins add members" ON public.workspace_members
  FOR INSERT TO authenticated
  WITH CHECK (
    public.get_active_tier(auth.uid()) = 'agency'
    AND public.workspace_has_admin_role(workspace_id, auth.uid())
  );


-- ============================================================
-- 3) Prevent workspace_members tampering via UPDATE
-- ============================================================
CREATE OR REPLACE FUNCTION public.enforce_workspace_members_immutability()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF current_setting('role', true) = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
      RAISE EXCEPTION 'Cannot change membership.user_id';
    END IF;
    IF NEW.workspace_id IS DISTINCT FROM OLD.workspace_id THEN
      RAISE EXCEPTION 'Cannot change membership.workspace_id';
    END IF;
    -- Prevent direct promotion to owner via UPDATE
    IF NEW.role = 'owner' AND OLD.role IS DISTINCT FROM 'owner' THEN
      RAISE EXCEPTION 'Cannot promote to owner via direct update';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_workspace_members_immutability ON public.workspace_members;
CREATE TRIGGER trg_workspace_members_immutability
BEFORE UPDATE ON public.workspace_members
FOR EACH ROW
EXECUTE FUNCTION public.enforce_workspace_members_immutability();


-- ============================================================
-- 4) Prevent sensitive workspace_invitations mutation via UPDATE
-- ============================================================
CREATE OR REPLACE FUNCTION public.enforce_workspace_invitations_immutability()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF current_setting('role', true) = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.token IS DISTINCT FROM OLD.token THEN
      RAISE EXCEPTION 'Cannot modify invitation token';
    END IF;
    IF NEW.invited_by IS DISTINCT FROM OLD.invited_by THEN
      RAISE EXCEPTION 'Cannot change invited_by';
    END IF;
    IF NEW.workspace_id IS DISTINCT FROM OLD.workspace_id THEN
      RAISE EXCEPTION 'Cannot move invitation between workspaces';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_workspace_invitations_immutability ON public.workspace_invitations;
CREATE TRIGGER trg_workspace_invitations_immutability
BEFORE UPDATE ON public.workspace_invitations
FOR EACH ROW
EXECUTE FUNCTION public.enforce_workspace_invitations_immutability();


-- ============================================================
-- 5) Revoke execute on trigger-only SECURITY DEFINER functions
--    and restrict to service_role where appropriate
-- ============================================================
REVOKE EXECUTE ON FUNCTION public.enforce_generated_content_scheduling_entitlement_on_insert() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enforce_generated_content_scheduling_entitlement_on_insert() TO service_role;

REVOKE EXECUTE ON FUNCTION public.enforce_workspace_members_immutability() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enforce_workspace_members_immutability() TO service_role;

REVOKE EXECUTE ON FUNCTION public.enforce_workspace_invitations_immutability() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enforce_workspace_invitations_immutability() TO service_role;

-- Note: do not revoke EXECUTE on RPCs used by the application (create_workspace_with_owner, accept_workspace_invitation, etc.)

-- ============================================================
-- 6) Final safety notes: idempotent drops/creates above
-- ============================================================

-- Also harden previously-created trigger helpers when present (safe no-op)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'enforce_brand_limit') THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.enforce_brand_limit() FROM PUBLIC, anon, authenticated';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.enforce_brand_limit() TO service_role';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'enforce_generated_content_scheduling_entitlement') THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.enforce_generated_content_scheduling_entitlement() FROM PUBLIC, anon, authenticated';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.enforce_generated_content_scheduling_entitlement() TO service_role';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'enforce_share_link_entitlement') THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.enforce_share_link_entitlement() FROM PUBLIC, anon, authenticated';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.enforce_share_link_entitlement() TO service_role';
  END IF;
END; $$;
