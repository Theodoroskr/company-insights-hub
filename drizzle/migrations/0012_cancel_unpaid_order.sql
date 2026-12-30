CREATE OR REPLACE FUNCTION public.cancel_unpaid_order(_order_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _uid uuid := auth.uid();
  _status text;
  _owner uuid;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  SELECT status, user_id INTO _status, _owner FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND OR _owner IS DISTINCT FROM _uid THEN RAISE EXCEPTION 'Order not found'; END IF;
  -- Only an unpaid order can be closed; anything already settled is left alone.
  IF _status IS DISTINCT FROM 'pending' THEN RETURN false; END IF;
  UPDATE public.orders SET status = 'cancelled', updated_at = now() WHERE id = _order_id;
  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.cancel_unpaid_order(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_unpaid_order(uuid) TO authenticated, service_role;