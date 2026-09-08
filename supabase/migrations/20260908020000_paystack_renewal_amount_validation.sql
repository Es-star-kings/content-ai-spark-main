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
  expected_amount integer;
  normalized_currency text;
  new_period_end timestamptz;
BEGIN
  SELECT *
    INTO sub
    FROM public.subscriptions
   WHERE (
     _subscription_code IS NOT NULL
     AND paystack_subscription_code = _subscription_code
   )
   OR (
     _customer_code IS NOT NULL
     AND paystack_customer_code = _customer_code
   )
   LIMIT 1
   FOR UPDATE;

  IF sub IS NULL THEN
    RETURN false;
  END IF;

  normalized_currency := upper(coalesce(_currency, 'NGN'));

  IF normalized_currency <> 'NGN' THEN
    RAISE EXCEPTION 'renewal_currency_mismatch';
  END IF;

  SELECT
    CASE
      WHEN sub.billing_cycle = 'monthly'
        THEN monthly_price_kobo
      ELSE yearly_price_kobo
    END
    INTO expected_amount
    FROM public.subscription_plans
   WHERE tier = sub.tier
   LIMIT 1;

  IF expected_amount IS NULL OR expected_amount <= 0 THEN
    RAISE EXCEPTION 'renewal_plan_price_missing';
  END IF;

  IF coalesce(_amount_kobo, 0) <> expected_amount THEN
    RAISE EXCEPTION 'renewal_amount_mismatch';
  END IF;

  IF _reference IS NOT NULL
     AND EXISTS (
       SELECT 1
       FROM public.payment_history
       WHERE paystack_reference = _reference
         AND status = 'success'
     )
  THEN
    RETURN true;
  END IF;

  new_period_end :=
    greatest(
      coalesce(sub.current_period_end, now()),
      now()
    )
    +
    CASE
      WHEN sub.billing_cycle = 'monthly'
        THEN interval '1 month'
      ELSE interval '1 year'
    END;

  UPDATE public.subscriptions
     SET status = 'active',
         current_period_end = new_period_end,
         paystack_subscription_code =
           coalesce(
             _subscription_code,
             paystack_subscription_code
           ),
         paystack_customer_code =
           coalesce(
             _customer_code,
             paystack_customer_code
           ),
         updated_at = now()
   WHERE user_id = sub.user_id;

  INSERT INTO public.payment_history(
    user_id,
    paystack_reference,
    amount_kobo,
    currency,
    status,
    tier,
    billing_cycle,
    channel,
    raw
  )
  VALUES (
    sub.user_id,
    _reference,
    _amount_kobo,
    normalized_currency,
    'success',
    sub.tier,
    sub.billing_cycle,
    _channel,
    _raw
  )
  ON CONFLICT (paystack_reference) DO UPDATE
    SET status = 'success',
        raw = EXCLUDED.raw,
        channel = EXCLUDED.channel;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.apply_subscription_renewal(
  text,
  text,
  text,
  integer,
  text,
  text,
  timestamptz,
  jsonb
) FROM public, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.apply_subscription_renewal(
  text,
  text,
  text,
  integer,
  text,
  text,
  timestamptz,
  jsonb
) TO service_role;