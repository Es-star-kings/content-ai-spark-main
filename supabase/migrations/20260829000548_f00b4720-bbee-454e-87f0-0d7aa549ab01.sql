CREATE INDEX IF NOT EXISTS idx_subscriptions_customer_code ON public.subscriptions(paystack_customer_code);
CREATE INDEX IF NOT EXISTS idx_subscriptions_subscription_code ON public.subscriptions(paystack_subscription_code);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_customer_code ON public.payment_transactions(paystack_customer_code);

-- Claim a webhook event exactly once. Returns true when this caller owns processing.
CREATE OR REPLACE FUNCTION public.claim_webhook_event(
  _event_key text,
  _event_type text,
  _payload_hash text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  claimed BOOLEAN := false;
BEGIN
  IF _event_key IS NULL OR length(btrim(_event_key)) = 0 THEN
    RAISE EXCEPTION 'event_key_required';
  END IF;

  INSERT INTO public.payment_webhook_events(event_key, event_type, payload_hash, status)
  VALUES (_event_key, COALESCE(_event_type, 'unknown'), _payload_hash, 'processing')
  ON CONFLICT (event_key) DO NOTHING;

  GET DIAGNOSTICS claimed = ROW_COUNT;
  RETURN claimed;
END; $$;

CREATE OR REPLACE FUNCTION public.complete_webhook_event(_event_key text, _status text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  UPDATE public.payment_webhook_events
     SET status = _status,
         processed_at = now()
   WHERE event_key = _event_key;
END; $$;

-- Subscription lifecycle. Tier/cycle always come from local state, never from provider metadata.
CREATE OR REPLACE FUNCTION public.handle_paystack_subscription_event(
  _event_type text,
  _customer_code text,
  _subscription_code text,
  _email_token text,
  _period_end timestamptz
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  target UUID;
BEGIN
  SELECT user_id INTO target FROM public.subscriptions
   WHERE (_subscription_code IS NOT NULL AND paystack_subscription_code = _subscription_code)
      OR (_customer_code IS NOT NULL AND paystack_customer_code = _customer_code)
   LIMIT 1;

  IF target IS NULL AND _customer_code IS NOT NULL THEN
    SELECT user_id INTO target FROM public.payment_transactions
     WHERE paystack_customer_code = _customer_code AND status = 'success'
     ORDER BY created_at DESC LIMIT 1;
  END IF;

  IF target IS NULL THEN
    RETURN false;
  END IF;

  IF _event_type = 'subscription.create' THEN
    UPDATE public.subscriptions
       SET paystack_subscription_code = COALESCE(_subscription_code, paystack_subscription_code),
           paystack_customer_code = COALESCE(_customer_code, paystack_customer_code),
           paystack_email_token = COALESCE(_email_token, paystack_email_token),
           current_period_end = COALESCE(_period_end, current_period_end),
           status = 'active',
           cancel_at_period_end = false,
           updated_at = now()
     WHERE user_id = target;

  ELSIF _event_type = 'subscription.not_renew' THEN
    UPDATE public.subscriptions
       SET cancel_at_period_end = true, updated_at = now()
     WHERE user_id = target;

  ELSIF _event_type = 'subscription.disable' THEN
    UPDATE public.subscriptions
       SET status = CASE
             WHEN current_period_end IS NULL OR current_period_end <= now() THEN 'expired'::public.subscription_status
             ELSE 'cancelled'::public.subscription_status
           END,
           cancel_at_period_end = true,
           updated_at = now()
     WHERE user_id = target;

  ELSIF _event_type IN ('invoice.payment_failed', 'charge.failed') THEN
    UPDATE public.subscriptions
       SET status = 'past_due', updated_at = now()
     WHERE user_id = target;

  ELSE
    RETURN false;
  END IF;

  RETURN true;
END; $$;

-- Recurring charge for an existing subscription: extend using the LOCAL billing cycle.
CREATE OR REPLACE FUNCTION public.apply_subscription_renewal(
  _customer_code text,
  _subscription_code text,
  _reference text,
  _amount_kobo integer,
  _currency text,
  _channel text,
  _paid_at timestamptz,
  _raw jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  sub public.subscriptions;
  new_period_end TIMESTAMPTZ;
BEGIN
  SELECT * INTO sub FROM public.subscriptions
   WHERE (_subscription_code IS NOT NULL AND paystack_subscription_code = _subscription_code)
      OR (_customer_code IS NOT NULL AND paystack_customer_code = _customer_code)
   LIMIT 1
   FOR UPDATE;

  IF sub IS NULL THEN
    RETURN false;
  END IF;

  IF _reference IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.payment_history WHERE paystack_reference = _reference AND status = 'success'
  ) THEN
    RETURN true;
  END IF;

  new_period_end := GREATEST(COALESCE(sub.current_period_end, now()), now())
    + CASE WHEN sub.billing_cycle = 'monthly' THEN interval '1 month' ELSE interval '1 year' END;

  UPDATE public.subscriptions
     SET status = 'active',
         current_period_end = new_period_end,
         paystack_subscription_code = COALESCE(_subscription_code, paystack_subscription_code),
         paystack_customer_code = COALESCE(_customer_code, paystack_customer_code),
         updated_at = now()
   WHERE user_id = sub.user_id;

  INSERT INTO public.payment_history(user_id, paystack_reference, amount_kobo, currency, status, tier, billing_cycle, channel, raw)
  VALUES (sub.user_id, _reference, COALESCE(_amount_kobo, 0), COALESCE(_currency, 'NGN'), 'success', sub.tier, sub.billing_cycle, _channel, _raw)
  ON CONFLICT (paystack_reference) DO UPDATE
    SET status = 'success', raw = EXCLUDED.raw, channel = EXCLUDED.channel;

  RETURN true;
END; $$;

REVOKE ALL ON FUNCTION public.claim_webhook_event(text, text, text) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.complete_webhook_event(text, text) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_paystack_subscription_event(text, text, text, text, timestamptz) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.apply_subscription_renewal(text, text, text, integer, text, text, timestamptz, jsonb) FROM public, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.claim_webhook_event(text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.complete_webhook_event(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.handle_paystack_subscription_event(text, text, text, text, timestamptz) TO service_role;
GRANT EXECUTE ON FUNCTION public.apply_subscription_renewal(text, text, text, integer, text, text, timestamptz, jsonb) TO service_role;