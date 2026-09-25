-- Allow failed webhook events to be retried.
-- Successfully processed/ignored events remain idempotent.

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
  existing_status text;
BEGIN
  IF _event_key IS NULL OR length(btrim(_event_key)) = 0 THEN
    RAISE EXCEPTION 'event_key_required';
  END IF;

  SELECT status
    INTO existing_status
    FROM public.payment_webhook_events
   WHERE event_key = _event_key
   FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.payment_webhook_events(
      event_key,
      event_type,
      payload_hash,
      status
    )
    VALUES (
      _event_key,
      COALESCE(_event_type, 'unknown'),
      _payload_hash,
      'processing'
    );

    RETURN true;
  END IF;

  -- Successfully completed events are idempotent.
  IF existing_status IN ('processed', 'ignored') THEN
    RETURN false;
  END IF;

  -- A previously failed event can be retried.
  IF existing_status = 'failed' THEN
    UPDATE public.payment_webhook_events
       SET status = 'processing',
           payload_hash = COALESCE(_payload_hash, payload_hash),
           processed_at = NULL
     WHERE event_key = _event_key;

    RETURN true;
  END IF;

  -- Another request is currently processing this event.
  RETURN false;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_webhook_event(
  text,
  text,
  text
) FROM public, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.claim_webhook_event(
  text,
  text,
  text
) TO service_role;