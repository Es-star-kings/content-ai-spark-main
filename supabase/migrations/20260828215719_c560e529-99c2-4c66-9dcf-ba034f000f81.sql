-- profiles
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  full_name TEXT,
  business_name TEXT,
  industry TEXT,
  tone TEXT,
  target_audience TEXT,
  preferred_platform TEXT,
  language TEXT DEFAULT 'English',
  brand_color TEXT DEFAULT '#10B981',
  onboarding_complete BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own profile" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "Users insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- generated_content
CREATE TABLE public.generated_content (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  generator_type TEXT NOT NULL,
  inputs JSONB NOT NULL DEFAULT '{}'::jsonb,
  output JSONB NOT NULL DEFAULT '{}'::jsonb,
  favorited BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_generated_content_user_created ON public.generated_content(user_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.generated_content TO authenticated;
GRANT ALL ON public.generated_content TO service_role;
ALTER TABLE public.generated_content ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own content" ON public.generated_content FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- updated_at trigger
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;
CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name'))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END; $$;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_updated_at_column() FROM PUBLIC, anon, authenticated;

-- Brands
CREATE TABLE public.brands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  business_name text,
  industry text,
  tone text,
  target_audience text,
  brand_color text DEFAULT '#10B981',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.brands TO authenticated;
GRANT ALL ON public.brands TO service_role;
ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;

-- Roles
CREATE TYPE public.app_role AS ENUM ('admin', 'user');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE POLICY "Users manage own brands" ON public.brands FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins view all brands" ON public.brands FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users view own roles" ON public.user_roles FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "Admins view all roles" ON public.user_roles FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins view all content" ON public.generated_content FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

ALTER TABLE public.profiles ADD COLUMN active_brand_id uuid REFERENCES public.brands(id) ON DELETE SET NULL;
ALTER TABLE public.generated_content ADD COLUMN brand_id uuid REFERENCES public.brands(id) ON DELETE SET NULL;

CREATE TRIGGER brands_updated_at BEFORE UPDATE ON public.brands
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

-- share links
CREATE TABLE public.share_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content_id uuid NOT NULL REFERENCES public.generated_content(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE,
  expires_at timestamptz,
  view_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX share_links_token_idx ON public.share_links(token);
CREATE INDEX share_links_user_idx ON public.share_links(user_id);

GRANT SELECT ON public.share_links TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.share_links TO authenticated;
GRANT ALL ON public.share_links TO service_role;

ALTER TABLE public.share_links ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners manage own share links"
ON public.share_links FOR ALL TO authenticated
USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Public can read by token"
ON public.share_links FOR SELECT TO anon
USING (expires_at IS NULL OR expires_at > now());

ALTER TABLE public.generated_content
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'published',
  ADD COLUMN IF NOT EXISTS scheduled_for timestamptz;

CREATE INDEX IF NOT EXISTS idx_generated_content_user_scheduled
  ON public.generated_content (user_id, scheduled_for)
  WHERE scheduled_for IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_generated_content_user_status
  ON public.generated_content (user_id, status);

-- Workspaces
CREATE TYPE public.workspace_role AS ENUM ('owner', 'admin', 'member');

CREATE TABLE public.workspaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workspaces TO authenticated;
GRANT ALL ON public.workspaces TO service_role;
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.workspace_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.workspace_role NOT NULL DEFAULT 'member',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(workspace_id, user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workspace_members TO authenticated;
GRANT ALL ON public.workspace_members TO service_role;
ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_workspace_member(_workspace_id UUID, _user_id UUID)
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS(SELECT 1 FROM public.workspace_members WHERE workspace_id = _workspace_id AND user_id = _user_id)
$$;

CREATE OR REPLACE FUNCTION public.workspace_role_of(_workspace_id UUID, _user_id UUID)
RETURNS public.workspace_role LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT role FROM public.workspace_members WHERE workspace_id = _workspace_id AND user_id = _user_id
$$;

CREATE POLICY "Members view workspace" ON public.workspaces
  FOR SELECT TO authenticated USING (public.is_workspace_member(id, auth.uid()));
CREATE POLICY "Owner creates workspace" ON public.workspaces
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "Admins update workspace" ON public.workspaces
  FOR UPDATE TO authenticated
  USING (public.workspace_role_of(id, auth.uid()) IN ('owner','admin'))
  WITH CHECK (public.workspace_role_of(id, auth.uid()) IN ('owner','admin'));
CREATE POLICY "Owner deletes workspace" ON public.workspaces
  FOR DELETE TO authenticated USING (auth.uid() = owner_id);

CREATE POLICY "Members view roster" ON public.workspace_members
  FOR SELECT TO authenticated USING (public.is_workspace_member(workspace_id, auth.uid()));
CREATE POLICY "Admins add members" ON public.workspace_members
  FOR INSERT TO authenticated
  WITH CHECK (public.workspace_role_of(workspace_id, auth.uid()) IN ('owner','admin') OR auth.uid() = user_id);
CREATE POLICY "Admins update members" ON public.workspace_members
  FOR UPDATE TO authenticated
  USING (public.workspace_role_of(workspace_id, auth.uid()) IN ('owner','admin'))
  WITH CHECK (public.workspace_role_of(workspace_id, auth.uid()) IN ('owner','admin'));
CREATE POLICY "Admins remove members" ON public.workspace_members
  FOR DELETE TO authenticated
  USING (public.workspace_role_of(workspace_id, auth.uid()) IN ('owner','admin') OR auth.uid() = user_id);

CREATE TABLE public.workspace_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role public.workspace_role NOT NULL DEFAULT 'member',
  token TEXT NOT NULL UNIQUE,
  invited_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '14 days'),
  accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workspace_invitations TO authenticated;
GRANT SELECT ON public.workspace_invitations TO anon;
GRANT ALL ON public.workspace_invitations TO service_role;
ALTER TABLE public.workspace_invitations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage invitations" ON public.workspace_invitations
  FOR ALL TO authenticated
  USING (public.workspace_role_of(workspace_id, auth.uid()) IN ('owner','admin'))
  WITH CHECK (public.workspace_role_of(workspace_id, auth.uid()) IN ('owner','admin'));
CREATE POLICY "Public can read invitation by token" ON public.workspace_invitations
  FOR SELECT TO anon USING (accepted_at IS NULL AND expires_at > now());
CREATE POLICY "Authenticated can read pending invitations" ON public.workspace_invitations
  FOR SELECT TO authenticated USING (accepted_at IS NULL AND expires_at > now());

ALTER TABLE public.brands ADD COLUMN workspace_id UUID REFERENCES public.workspaces(id) ON DELETE SET NULL;

CREATE POLICY "Workspace members view brands" ON public.brands
  FOR SELECT TO authenticated USING (workspace_id IS NOT NULL AND public.is_workspace_member(workspace_id, auth.uid()));
CREATE POLICY "Workspace members insert brands" ON public.brands
  FOR INSERT TO authenticated WITH CHECK (workspace_id IS NOT NULL AND public.is_workspace_member(workspace_id, auth.uid()) AND auth.uid() = user_id);
CREATE POLICY "Workspace admins update brands" ON public.brands
  FOR UPDATE TO authenticated
  USING (workspace_id IS NOT NULL AND public.workspace_role_of(workspace_id, auth.uid()) IN ('owner','admin'))
  WITH CHECK (workspace_id IS NOT NULL AND public.workspace_role_of(workspace_id, auth.uid()) IN ('owner','admin'));
CREATE POLICY "Workspace admins delete brands" ON public.brands
  FOR DELETE TO authenticated
  USING (workspace_id IS NOT NULL AND public.workspace_role_of(workspace_id, auth.uid()) IN ('owner','admin'));

ALTER TABLE public.profiles ADD COLUMN active_workspace_id UUID REFERENCES public.workspaces(id) ON DELETE SET NULL;

CREATE TRIGGER update_workspaces_updated_at BEFORE UPDATE ON public.workspaces
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.add_owner_as_member()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.workspace_members (workspace_id, user_id, role)
  VALUES (NEW.id, NEW.owner_id, 'owner')
  ON CONFLICT (workspace_id, user_id) DO NOTHING;
  RETURN NEW;
END; $$;
CREATE TRIGGER on_workspace_created_add_owner
  AFTER INSERT ON public.workspaces
  FOR EACH ROW EXECUTE FUNCTION public.add_owner_as_member();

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

GRANT EXECUTE ON FUNCTION public.accept_workspace_invitation(TEXT) TO authenticated;

CREATE TABLE public.feature_waitlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  feature_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, feature_name)
);

GRANT SELECT, INSERT ON public.feature_waitlist TO authenticated;
GRANT ALL ON public.feature_waitlist TO service_role;

ALTER TABLE public.feature_waitlist ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users insert their own waitlist entries"
  ON public.feature_waitlist FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users view their own waitlist entries"
  ON public.feature_waitlist FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- ============ Subscriptions, Credits, Paystack ============

DO $$ BEGIN
  CREATE TYPE public.plan_tier AS ENUM ('free', 'pro', 'agency');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.subscription_status AS ENUM ('active', 'cancelled', 'past_due', 'trialing', 'expired');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.subscription_plans (
  tier public.plan_tier PRIMARY KEY,
  name TEXT NOT NULL,
  monthly_price_kobo INTEGER NOT NULL DEFAULT 0,
  yearly_price_kobo INTEGER NOT NULL DEFAULT 0,
  monthly_generation_quota INTEGER NOT NULL,
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.subscription_plans TO anon, authenticated;
GRANT ALL ON public.subscription_plans TO service_role;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  CREATE POLICY "Plans are public" ON public.subscription_plans FOR SELECT USING (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

INSERT INTO public.subscription_plans(tier, name, monthly_price_kobo, yearly_price_kobo, monthly_generation_quota, features) VALUES
  ('free',   'Free',   0,        0,         20, '["Basic generators","Community support","History"]'::jsonb),
  ('pro',    'Pro',    990000,   9900000,   500, '["Premium generators","Unlimited history","Brand memory","Priority AI","Export PDF"]'::jsonb),
  ('agency', 'Agency', 2990000,  29900000, -1,  '["Everything in Pro","Unlimited generations","Unlimited brands","Team workspace","Advanced analytics","Priority support"]'::jsonb)
ON CONFLICT (tier) DO UPDATE
  SET name = EXCLUDED.name,
      monthly_price_kobo = EXCLUDED.monthly_price_kobo,
      yearly_price_kobo = EXCLUDED.yearly_price_kobo,
      monthly_generation_quota = EXCLUDED.monthly_generation_quota,
      features = EXCLUDED.features;

CREATE TABLE IF NOT EXISTS public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  tier public.plan_tier NOT NULL DEFAULT 'free',
  status public.subscription_status NOT NULL DEFAULT 'active',
  billing_cycle TEXT NOT NULL DEFAULT 'monthly',
  paystack_customer_code TEXT,
  paystack_subscription_code TEXT,
  paystack_email_token TEXT,
  current_period_end TIMESTAMPTZ,
  cancel_at_period_end BOOLEAN NOT NULL DEFAULT false,
  granted_by_admin BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.subscriptions TO authenticated;
GRANT ALL ON public.subscriptions TO service_role;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  CREATE POLICY "Users read own subscription" ON public.subscriptions FOR SELECT TO authenticated USING (user_id = auth.uid());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TRIGGER trg_subscriptions_updated_at BEFORE UPDATE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE IF NOT EXISTS public.usage_credits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  period_month DATE NOT NULL,
  tier public.plan_tier NOT NULL,
  generations_used INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, period_month)
);
GRANT SELECT ON public.usage_credits TO authenticated;
GRANT ALL ON public.usage_credits TO service_role;
ALTER TABLE public.usage_credits ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  CREATE POLICY "Users read own usage" ON public.usage_credits FOR SELECT TO authenticated USING (user_id = auth.uid());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TRIGGER trg_usage_credits_updated_at BEFORE UPDATE ON public.usage_credits
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE IF NOT EXISTS public.payment_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  paystack_reference TEXT UNIQUE,
  amount_kobo INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'NGN',
  status TEXT NOT NULL,
  tier public.plan_tier,
  billing_cycle TEXT,
  channel TEXT,
  raw JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.payment_history TO authenticated;
GRANT ALL ON public.payment_history TO service_role;
ALTER TABLE public.payment_history ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  CREATE POLICY "Users read own payments" ON public.payment_history FOR SELECT TO authenticated USING (user_id = auth.uid());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE OR REPLACE FUNCTION public.current_period_month()
RETURNS DATE
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $$ SELECT date_trunc('month', timezone('utc', now()))::date $$;

CREATE OR REPLACE FUNCTION public.get_active_tier(_user_id UUID)
RETURNS public.plan_tier
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT tier FROM public.subscriptions
      WHERE user_id = _user_id
        AND status = 'active'
        AND (current_period_end IS NULL OR current_period_end > now())
      LIMIT 1),
    'free'::public.plan_tier
  );
$$;

GRANT EXECUTE ON FUNCTION public.get_active_tier(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.current_period_month() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.create_default_subscription()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.subscriptions(user_id, tier, status)
  VALUES (NEW.id, 'free', 'active')
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS on_auth_user_created_subscription ON auth.users;
CREATE TRIGGER on_auth_user_created_subscription
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.create_default_subscription();

INSERT INTO public.subscriptions(user_id, tier, status)
SELECT id, 'free', 'active' FROM auth.users
ON CONFLICT (user_id) DO NOTHING;

-- payment_transactions
CREATE TABLE public.payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reference TEXT NOT NULL UNIQUE,
  tier public.plan_tier NOT NULL,
  billing_cycle TEXT NOT NULL CHECK (billing_cycle IN ('monthly','yearly')),
  amount_kobo INTEGER NOT NULL CHECK (amount_kobo > 0),
  currency TEXT NOT NULL DEFAULT 'NGN',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','success','failed','cancelled')),
  paystack_transaction_id TEXT,
  paystack_customer_code TEXT,
  paystack_subscription_code TEXT,
  authorization_url TEXT,
  access_code TEXT,
  paid_at TIMESTAMPTZ,
  processed_at TIMESTAMPTZ,
  failure_reason TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_payment_transactions_user ON public.payment_transactions(user_id, created_at DESC);

GRANT SELECT ON public.payment_transactions TO authenticated;
GRANT ALL ON public.payment_transactions TO service_role;

ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own payment transactions"
  ON public.payment_transactions FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE TRIGGER trg_payment_transactions_updated_at
  BEFORE UPDATE ON public.payment_transactions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.payment_webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_key TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  payload_hash TEXT,
  status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received','processing','processed','failed','ignored')),
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT ALL ON public.payment_webhook_events TO service_role;
ALTER TABLE public.payment_webhook_events ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.generation_credit_refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  operation_key TEXT NOT NULL UNIQUE,
  period_month DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.generation_credit_refunds TO authenticated;
GRANT ALL ON public.generation_credit_refunds TO service_role;

ALTER TABLE public.generation_credit_refunds ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own refunds"
  ON public.generation_credit_refunds FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.refund_generation_credit(_user_id uuid, _operation_key text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  month_d DATE := public.current_period_month();
  inserted BOOLEAN := false;
BEGIN
  IF _user_id IS NULL OR auth.uid() IS NULL OR auth.uid() <> _user_id THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;
  IF _operation_key IS NULL OR length(btrim(_operation_key)) = 0 THEN
    RAISE EXCEPTION 'operation_key_required';
  END IF;

  INSERT INTO public.generation_credit_refunds(user_id, operation_key, period_month)
  VALUES (_user_id, _operation_key, month_d)
  ON CONFLICT (operation_key) DO NOTHING;

  GET DIAGNOSTICS inserted = ROW_COUNT;
  IF NOT inserted THEN
    RETURN false;
  END IF;

  UPDATE public.usage_credits
     SET generations_used = GREATEST(0, generations_used - 1),
         updated_at = now()
   WHERE user_id = _user_id AND period_month = month_d;

  RETURN true;
END; $$;

REVOKE ALL ON FUNCTION public.refund_generation_credit(uuid, text) FROM public;
GRANT EXECUTE ON FUNCTION public.refund_generation_credit(uuid, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.consume_generation_credit(_user_id uuid)
RETURNS TABLE(tier plan_tier, used integer, quota integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  active_tier public.plan_tier;
  quota_val INTEGER;
  new_used INTEGER;
  month_d DATE := public.current_period_month();
BEGIN
  IF _user_id IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  IF auth.uid() IS NOT NULL AND auth.uid() <> _user_id THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;
  active_tier := public.get_active_tier(_user_id);
  SELECT monthly_generation_quota INTO quota_val FROM public.subscription_plans WHERE subscription_plans.tier = active_tier;

  INSERT INTO public.usage_credits(user_id, period_month, tier, generations_used)
  VALUES (_user_id, month_d, active_tier, 1)
  ON CONFLICT (user_id, period_month) DO UPDATE
    SET generations_used = public.usage_credits.generations_used + 1,
        tier = active_tier,
        updated_at = now()
  RETURNING generations_used INTO new_used;

  IF quota_val >= 0 AND new_used > quota_val THEN
    UPDATE public.usage_credits SET generations_used = generations_used - 1
      WHERE user_id = _user_id AND period_month = month_d;
    RAISE EXCEPTION 'quota_exceeded' USING ERRCODE = 'P0001';
  END IF;
  RETURN QUERY SELECT active_tier, new_used, quota_val;
END; $$;

REVOKE ALL ON FUNCTION public.consume_generation_credit(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.consume_generation_credit(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.apply_successful_payment(
  _reference text,
  _paystack_transaction_id text,
  _paystack_customer_code text,
  _channel text,
  _paid_at timestamptz,
  _raw jsonb
)
RETURNS TABLE(already_processed boolean, tier plan_tier, billing_cycle text, amount_kobo integer, period_end timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  tx public.payment_transactions;
  new_period_end TIMESTAMPTZ;
BEGIN
  SELECT * INTO tx FROM public.payment_transactions
   WHERE reference = _reference FOR UPDATE;

  IF tx IS NULL THEN
    RAISE EXCEPTION 'unknown_reference';
  END IF;

  IF tx.status = 'success' THEN
    RETURN QUERY SELECT true, tx.tier, tx.billing_cycle, tx.amount_kobo,
      (SELECT s.current_period_end FROM public.subscriptions s WHERE s.user_id = tx.user_id);
    RETURN;
  END IF;

  new_period_end := CASE WHEN tx.billing_cycle = 'monthly'
    THEN now() + interval '1 month' ELSE now() + interval '1 year' END;

  INSERT INTO public.subscriptions(user_id, tier, status, billing_cycle, current_period_end, cancel_at_period_end)
  VALUES (tx.user_id, tx.tier, 'active', tx.billing_cycle, new_period_end, false)
  ON CONFLICT (user_id) DO UPDATE
    SET tier = EXCLUDED.tier,
        status = 'active',
        billing_cycle = EXCLUDED.billing_cycle,
        current_period_end = EXCLUDED.current_period_end,
        cancel_at_period_end = false,
        updated_at = now();

  INSERT INTO public.payment_history(user_id, paystack_reference, amount_kobo, currency, status, tier, billing_cycle, channel, raw)
  VALUES (tx.user_id, tx.reference, tx.amount_kobo, tx.currency, 'success', tx.tier, tx.billing_cycle, _channel, _raw)
  ON CONFLICT (paystack_reference) DO UPDATE
    SET status = 'success', raw = EXCLUDED.raw, channel = EXCLUDED.channel;

  UPDATE public.payment_transactions
     SET status = 'success',
         paystack_transaction_id = COALESCE(_paystack_transaction_id, paystack_transaction_id),
         paystack_customer_code = COALESCE(_paystack_customer_code, paystack_customer_code),
         paid_at = COALESCE(_paid_at, now()),
         processed_at = now()
   WHERE id = tx.id;

  RETURN QUERY SELECT false, tx.tier, tx.billing_cycle, tx.amount_kobo, new_period_end;
END; $$;

REVOKE ALL ON FUNCTION public.apply_successful_payment(text, text, text, text, timestamptz, jsonb) FROM public;
GRANT EXECUTE ON FUNCTION public.apply_successful_payment(text, text, text, text, timestamptz, jsonb) TO service_role;