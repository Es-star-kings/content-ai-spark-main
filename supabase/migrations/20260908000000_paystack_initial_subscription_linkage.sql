-- Link the Paystack subscription code to the local subscription
-- at the moment the initial payment is successfully applied.
--
-- We intentionally replace the old function signature rather than
-- creating an overloaded function with the same name.

DROP FUNCTION IF EXISTS public.apply_successful_payment(
  text,
  text,
  text,
  text,
  timestamptz,
  jsonb
);

CREATE OR REPLACE FUNCTION public.apply_successful_payment(
  _reference text,
  _paystack_transaction_id text,
  _paystack_customer_code text,
  _paystack_subscription_code text,
  _channel text,
  _paid_at timestamptz,
  _raw jsonb
)
RETURNS TABLE(
  already_processed boolean,
  tier plan_tier,
  billing_cycle text,
  amount_kobo integer,
  period_end timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  tx public.payment_transactions;
  new_period_end TIMESTAMPTZ;
BEGIN
  SELECT *
    INTO tx
    FROM public.payment_transactions
   WHERE reference = _reference
   FOR UPDATE;

  IF tx IS NULL THEN
    RAISE EXCEPTION 'unknown_reference';
  END IF;

  IF tx.status = 'success' THEN
    RETURN QUERY
    SELECT
      true,
      tx.tier,
      tx.billing_cycle,
      tx.amount_kobo,
      (
        SELECT s.current_period_end
        FROM public.subscriptions s
        WHERE s.user_id = tx.user_id
      );
    RETURN;
  END IF;

  new_period_end :=
    CASE
      WHEN tx.billing_cycle = 'monthly'
        THEN now() + interval '1 month'
      ELSE
        now() + interval '1 year'
    END;

  INSERT INTO public.subscriptions(
    user_id,
    tier,
    status,
    billing_cycle,
    current_period_end,
    cancel_at_period_end,
    paystack_customer_code,
    paystack_subscription_code
  )
  VALUES (
    tx.user_id,
    tx.tier,
    'active',
    tx.billing_cycle,
    new_period_end,
    false,
    _paystack_customer_code,
    _paystack_subscription_code
  )
  ON CONFLICT (user_id) DO UPDATE
    SET tier = EXCLUDED.tier,
        status = 'active',
        billing_cycle = EXCLUDED.billing_cycle,
        current_period_end = EXCLUDED.current_period_end,
        cancel_at_period_end = false,
        paystack_customer_code =
          COALESCE(
            EXCLUDED.paystack_customer_code,
            public.subscriptions.paystack_customer_code
          ),
        paystack_subscription_code =
          COALESCE(
            EXCLUDED.paystack_subscription_code,
            public.subscriptions.paystack_subscription_code
          ),
        updated_at = now();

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
    tx.user_id,
    tx.reference,
    tx.amount_kobo,
    tx.currency,
    'success',
    tx.tier,
    tx.billing_cycle,
    _channel,
    _raw
  )
  ON CONFLICT (paystack_reference) DO UPDATE
    SET status = 'success',
        raw = EXCLUDED.raw,
        channel = EXCLUDED.channel;

  UPDATE public.payment_transactions
     SET status = 'success',
         paystack_transaction_id =
           COALESCE(
             _paystack_transaction_id,
             paystack_transaction_id
           ),
         paystack_customer_code =
           COALESCE(
             _paystack_customer_code,
             paystack_customer_code
           ),
         paystack_subscription_code =
           COALESCE(
             _paystack_subscription_code,
             paystack_subscription_code
           ),
         paid_at =
           COALESCE(
             _paid_at,
             now()
           ),
         processed_at = now()
   WHERE id = tx.id;

  RETURN QUERY
  SELECT
    false,
    tx.tier,
    tx.billing_cycle,
    tx.amount_kobo,
    new_period_end;
END;
$$;

REVOKE ALL ON FUNCTION public.apply_successful_payment(
  text,
  text,
  text,
  text,
  text,
  timestamptz,
  jsonb
) FROM public, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.apply_successful_payment(
  text,
  text,
  text,
  text,
  text,
  timestamptz,
  jsonb
) TO service_role;