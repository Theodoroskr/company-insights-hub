-- 1. Credit is only granted after a verified card payment (settle_card_order).
REVOKE EXECUTE ON FUNCTION public.purchase_credit_bundle(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purchase_credit_bundle(text) TO service_role;

-- 2. Staff cannot adjust their own wallet (super admins excepted).
CREATE OR REPLACE FUNCTION public.admin_adjust_user_wallet(_user_id uuid, _amount numeric, _reason text)
 RETURNS numeric
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE _bal numeric;
BEGIN
  IF NOT public.has_permission(auth.uid(),'customers',true) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF _user_id = auth.uid() AND NOT public.has_role(auth.uid(),'super_admin') THEN
    RAISE EXCEPTION 'You cannot adjust your own credit balance';
  END IF;
  IF _amount IS NULL OR _amount = 0 THEN RAISE EXCEPTION 'Amount must be non-zero'; END IF;
  IF length(trim(coalesce(_reason,''))) < 3 THEN RAISE EXCEPTION 'A reason is required'; END IF;
  INSERT INTO user_wallets(user_id, balance_eur) VALUES (_user_id, 0) ON CONFLICT (user_id) DO NOTHING;
  SELECT balance_eur INTO _bal FROM user_wallets WHERE user_id = _user_id FOR UPDATE;
  IF _bal + _amount < 0 THEN RAISE EXCEPTION 'Balance cannot go below zero'; END IF;
  UPDATE user_wallets SET balance_eur = balance_eur + _amount, updated_at = now() WHERE user_id = _user_id RETURNING balance_eur INTO _bal;
  INSERT INTO wallet_transactions(user_id, type, amount_eur, balance_after, note)
  VALUES (_user_id, 'adjustment', _amount, _bal, left(trim(_reason),500));
  INSERT INTO audit_logs(user_id, action, entity_type, entity_id, payload)
  VALUES (auth.uid(), 'wallet_adjust', 'user_wallet', _user_id::text, jsonb_build_object('amount',_amount,'reason',_reason,'balance_after',_bal));
  RETURN _bal;
END $function$;

-- 3. Staff cannot edit their own billing account or invoices (super admins excepted).
DROP POLICY "staff edit billing account" ON public.billing_accounts;
CREATE POLICY "staff edit billing account" ON public.billing_accounts FOR UPDATE TO authenticated
  USING (public.has_permission(auth.uid(), 'customers', true)
         AND (user_id <> auth.uid() OR public.has_role(auth.uid(), 'super_admin')))
  WITH CHECK (public.has_permission(auth.uid(), 'customers', true)
         AND (user_id <> auth.uid() OR public.has_role(auth.uid(), 'super_admin')));

DROP POLICY "staff update monthly invoices" ON public.monthly_invoices;
CREATE POLICY "staff update monthly invoices" ON public.monthly_invoices FOR UPDATE TO authenticated
  USING (public.has_permission(auth.uid(), 'customers', true)
         AND (user_id <> auth.uid() OR public.has_role(auth.uid(), 'super_admin')))
  WITH CHECK (public.has_permission(auth.uid(), 'customers', true)
         AND (user_id <> auth.uid() OR public.has_role(auth.uid(), 'super_admin')));

-- 4. Bundle terms and add-on price: super admins only.
DROP POLICY "Product editors can update pricing" ON public.pricing_settings;
CREATE POLICY "Super admins can update pricing" ON public.pricing_settings FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'super_admin'));

-- 5. Staff cannot edit their own orders or order lines (super admins excepted).
DROP POLICY "Staff can update orders" ON public.orders;
CREATE POLICY "Staff can update orders" ON public.orders FOR UPDATE TO authenticated
  USING (public.has_permission(auth.uid(), 'orders', true)
         AND (user_id IS DISTINCT FROM auth.uid() OR public.has_role(auth.uid(), 'super_admin')))
  WITH CHECK (public.has_permission(auth.uid(), 'orders', true)
         AND (user_id IS DISTINCT FROM auth.uid() OR public.has_role(auth.uid(), 'super_admin')));

DROP POLICY "Staff can update order items" ON public.order_items;
CREATE POLICY "Staff can update order items" ON public.order_items FOR UPDATE TO authenticated
  USING ((public.has_permission(auth.uid(), 'orders', true) OR public.has_permission(auth.uid(), 'fulfillment', true))
         AND (public.has_role(auth.uid(), 'super_admin') OR NOT EXISTS (
           SELECT 1 FROM public.orders o WHERE o.id = order_items.order_id AND o.user_id = auth.uid())))
  WITH CHECK ((public.has_permission(auth.uid(), 'orders', true) OR public.has_permission(auth.uid(), 'fulfillment', true))
         AND (public.has_role(auth.uid(), 'super_admin') OR NOT EXISTS (
           SELECT 1 FROM public.orders o WHERE o.id = order_items.order_id AND o.user_id = auth.uid())));

-- 6. Screening results are written only by the screening service.
DROP POLICY "Staff can insert screening results" ON public.screening_results;