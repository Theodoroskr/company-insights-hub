-- Role helpers answer only about the caller (or for backend/internal callers).
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT (_user_id = auth.uid() OR coalesce(auth.role(), '') NOT IN ('anon', 'authenticated'))
    AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$function$;

CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT (_user_id = auth.uid() OR coalesce(auth.role(), '') NOT IN ('anon', 'authenticated'))
    AND EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = _user_id AND role IN ('super_admin','admin','support')
    )
$function$;

CREATE OR REPLACE FUNCTION public.has_permission(_user_id uuid, _section text, _need_edit boolean DEFAULT false)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT (_user_id = auth.uid() OR coalesce(auth.role(), '') NOT IN ('anon', 'authenticated'))
    AND CASE
      WHEN public.has_role(_user_id, 'super_admin') THEN true
      ELSE EXISTS (
        SELECT 1
        FROM public.user_roles ur
        JOIN public.role_permissions rp ON rp.role = ur.role
        WHERE ur.user_id = _user_id
          AND rp.section = _section
          AND rp.can_view
          AND (NOT _need_edit OR rp.can_edit)
      )
    END
$function$;

-- Monthly invoices: identity and amounts are fixed, and a paid invoice is closed.
CREATE OR REPLACE FUNCTION public.guard_monthly_invoice_update()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
BEGIN
  IF coalesce(auth.role(), '') NOT IN ('anon', 'authenticated') THEN RETURN NEW; END IF;
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.invoice_ref IS DISTINCT FROM OLD.invoice_ref
     OR NEW.period_start IS DISTINCT FROM OLD.period_start OR NEW.period_end IS DISTINCT FROM OLD.period_end
     OR NEW.order_count IS DISTINCT FROM OLD.order_count OR NEW.subtotal IS DISTINCT FROM OLD.subtotal
     OR NEW.vat_amount IS DISTINCT FROM OLD.vat_amount OR NEW.total IS DISTINCT FROM OLD.total THEN
    RAISE EXCEPTION 'Invoice customer, reference, period and amounts cannot be changed';
  END IF;
  IF OLD.status = 'paid' THEN RAISE EXCEPTION 'This invoice is already paid'; END IF;
  RETURN NEW;
END $function$;
REVOKE EXECUTE ON FUNCTION public.guard_monthly_invoice_update() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS guard_monthly_invoice_update ON public.monthly_invoices;
CREATE TRIGGER guard_monthly_invoice_update BEFORE UPDATE ON public.monthly_invoices
  FOR EACH ROW EXECUTE FUNCTION public.guard_monthly_invoice_update();

-- Orders: only an undelivered, not-yet-invoiced order can be cancelled.
CREATE OR REPLACE FUNCTION public.guard_order_cancellation()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF coalesce(auth.role(), '') NOT IN ('anon', 'authenticated') THEN RETURN NEW; END IF;
  IF NEW.status = 'cancelled' AND OLD.status IS DISTINCT FROM 'cancelled' THEN
    IF coalesce(OLD.status, '') NOT IN ('pending', 'paid', 'processing', 'failed') THEN
      RAISE EXCEPTION 'A % order cannot be cancelled', coalesce(OLD.status, 'closed');
    END IF;
    IF OLD.monthly_invoice_id IS NOT NULL THEN
      RAISE EXCEPTION 'This order is already on a monthly invoice and cannot be cancelled';
    END IF;
    IF EXISTS (SELECT 1 FROM public.order_items oi WHERE oi.order_id = OLD.id
               AND oi.fulfillment_status IN ('completed', 'fulfilled', 'delivered')) THEN
      RAISE EXCEPTION 'An order with delivered items cannot be cancelled';
    END IF;
  END IF;
  RETURN NEW;
END $function$;
REVOKE EXECUTE ON FUNCTION public.guard_order_cancellation() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS guard_order_cancellation ON public.orders;
CREATE TRIGGER guard_order_cancellation BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.guard_order_cancellation();

-- Activity history: staff entries always carry the writer's own identity.
DROP POLICY IF EXISTS "Staff can insert audit logs" ON public.audit_logs;
CREATE POLICY "Staff can insert audit logs" ON public.audit_logs FOR INSERT TO authenticated
  WITH CHECK (public.is_staff(auth.uid()) AND user_id = auth.uid());

-- Products: visitors see active products only.
DROP POLICY IF EXISTS "Products are publicly readable" ON public.products;
CREATE POLICY "Active products are publicly readable" ON public.products FOR SELECT TO public
  USING (is_active = true);
CREATE POLICY "Staff and buyers can read retired products" ON public.products FOR SELECT TO authenticated
  USING (public.is_staff(auth.uid()) OR EXISTS (
    SELECT 1 FROM public.order_items oi JOIN public.orders o ON o.id = oi.order_id
    WHERE oi.product_id = products.id AND o.user_id = auth.uid()));

-- Country sites: visitors see only sites that are switched on.
DROP POLICY IF EXISTS "Tenants are publicly readable" ON public.tenants;
CREATE POLICY "Active tenants are publicly readable" ON public.tenants FOR SELECT TO public
  USING (is_active = true);
CREATE POLICY "Staff can read all tenants" ON public.tenants FOR SELECT TO authenticated
  USING (public.is_staff(auth.uid()));