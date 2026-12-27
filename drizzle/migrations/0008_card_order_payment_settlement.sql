ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS bundle_tiers text[] NOT NULL DEFAULT '{}';

CREATE OR REPLACE FUNCTION public.create_checkout_order(_order jsonb, _items jsonb)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  _uid uuid := auth.uid();
  _id uuid := coalesce(nullif(_order->>'id','')::uuid, gen_random_uuid());
  _item jsonb;
  _bundle_tiers text[];
BEGIN
  IF jsonb_typeof(_order) IS DISTINCT FROM 'object' OR jsonb_typeof(_items) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Invalid checkout data';
  END IF;
  IF _uid IS NULL AND length(trim(coalesce(_order->>'guest_email',''))) = 0 THEN
    RAISE EXCEPTION 'A delivery email is required for guest checkout';
  END IF;
  IF jsonb_array_length(_items) > 100 THEN RAISE EXCEPTION 'Too many order items'; END IF;
  SELECT coalesce(array_agg(value), '{}') INTO _bundle_tiers
    FROM jsonb_array_elements_text(coalesce(_order->'bundle_tiers', '[]'::jsonb));
  IF cardinality(_bundle_tiers) > 20 THEN RAISE EXCEPTION 'Too many credit bundles'; END IF;
  -- Payment status is never taken from the caller: every new order starts pending
  -- and only becomes paid through a verified server-side payment path.
  INSERT INTO public.orders(id, tenant_id, user_id, order_ref, status, subtotal, vat_amount, total, currency, display_currency, fx_rate_to_eur, guest_email, guest_details, bundle_tiers)
  VALUES (_id, nullif(_order->>'tenant_id','')::uuid, _uid, _order->>'order_ref',
    'pending', (_order->>'subtotal')::numeric,
    coalesce((_order->>'vat_amount')::numeric,0), (_order->>'total')::numeric,
    'EUR', coalesce(_order->>'display_currency','EUR'), coalesce((_order->>'fx_rate_to_eur')::numeric,1),
    CASE WHEN _uid IS NULL THEN trim(_order->>'guest_email') ELSE NULL END,
    CASE WHEN _uid IS NULL THEN _order->'guest_details' ELSE NULL END,
    _bundle_tiers);
  FOR _item IN SELECT value FROM jsonb_array_elements(_items) LOOP
    INSERT INTO public.order_items(id, order_id, product_id, company_id, speed, fresh_investigation, unit_price, vat_amount, fulfillment_status, screening_addon, screening_price_eur)
    VALUES (coalesce(nullif(_item->>'id','')::uuid, gen_random_uuid()), _id,
      nullif(_item->>'product_id','')::uuid, nullif(_item->>'company_id','')::uuid,
      coalesce(_item->>'speed','Normal'), coalesce((_item->>'fresh_investigation')::boolean,true),
      (_item->>'unit_price')::numeric, coalesce((_item->>'vat_amount')::numeric,0), 'pending',
      coalesce((_item->>'screening_addon')::boolean,false), coalesce((_item->>'screening_price_eur')::numeric,0));
  END LOOP;
  RETURN _id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.settle_card_order(_order_id uuid, _payment_intent_id text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  _o record;
  _tier text;
  _t jsonb;
  _pay numeric;
  _bonus numeric;
  _bal numeric;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;
  SELECT * INTO _o FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF _o IS NULL THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF _o.status IN ('paid','processing','completed','fulfilled','partial') THEN
    RETURN false;
  END IF;
  IF _o.status <> 'pending' THEN
    RAISE EXCEPTION 'Order cannot be paid from status %', _o.status;
  END IF;

  UPDATE public.orders
  SET status = 'paid', payment_method = 'card',
      stripe_payment_intent_id = nullif(_payment_intent_id, ''), updated_at = now()
  WHERE id = _order_id;

  FOREACH _tier IN ARRAY _o.bundle_tiers LOOP
    IF _o.user_id IS NULL THEN RAISE EXCEPTION 'Credit bundles require a signed-in customer'; END IF;
    SELECT t INTO _t
    FROM public.pricing_settings p, jsonb_array_elements(p.bundle_tiers) t
    WHERE p.id = 'global' AND t->>'tier' = _tier;
    IF _t IS NULL THEN RAISE EXCEPTION 'Unknown bundle'; END IF;
    _pay := (_t->>'pay')::numeric;
    _bonus := round(_pay * (_t->>'bonus_pct')::numeric / 100, 2);
    INSERT INTO public.user_wallets(user_id, balance_eur, expires_at)
    VALUES (_o.user_id, _pay + _bonus, NULL)
    ON CONFLICT (user_id) DO UPDATE
    SET balance_eur = public.user_wallets.balance_eur + _pay + _bonus,
        expires_at = NULL, updated_at = now()
    RETURNING balance_eur INTO _bal;
    INSERT INTO public.wallet_transactions(user_id, type, amount_eur, bonus_eur, bundle, order_id, balance_after, note)
    VALUES (_o.user_id, 'topup', _pay + _bonus, _bonus, _tier, _order_id, _bal,
            'Card order ' || coalesce(_o.order_ref, _order_id::text));
  END LOOP;

  INSERT INTO public.audit_logs(action, entity_type, entity_id, payload)
  VALUES ('card_payment_settled', 'order', _order_id::text,
          jsonb_build_object('payment_intent_id', _payment_intent_id, 'bundle_tiers', _o.bundle_tiers));
  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.settle_card_order(uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.settle_card_order(uuid,text) TO service_role;
COMMENT ON FUNCTION public.settle_card_order(uuid,text) IS 'Server-only card settlement after a verified payment webhook. Marks a pending order paid and grants its prepaid bundles exactly once.';