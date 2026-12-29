ALTER TABLE public.fulfillment_tasks
  ADD COLUMN IF NOT EXISTS last_error text,
  ADD COLUMN IF NOT EXISTS next_attempt_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS fulfillment_tasks_submit_order_uniq
  ON public.fulfillment_tasks (order_item_id) WHERE type = 'submit_order';
CREATE INDEX IF NOT EXISTS fulfillment_tasks_submit_due_idx
  ON public.fulfillment_tasks (next_attempt_at) WHERE type = 'submit_order' AND status = 'pending';

CREATE OR REPLACE FUNCTION public.enqueue_order_submission()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.status = 'paid' AND OLD.status = 'pending' THEN
    INSERT INTO public.fulfillment_tasks(order_item_id, type, status, next_attempt_at)
    SELECT oi.id, 'submit_order', 'pending', now() + interval '2 minutes'
    FROM public.order_items oi
    JOIN public.products p ON p.id = oi.product_id
    LEFT JOIN public.companies c ON c.id = oi.company_id
    WHERE oi.order_id = NEW.id
      AND coalesce(p.api4all_product_code, '') <> ''
      AND oi.api4all_order_id IS NULL
      AND coalesce(c.icg_code, '') NOT LIKE 'INV:%'
    ON CONFLICT (order_item_id) WHERE type = 'submit_order' DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.enqueue_order_submission() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS orders_enqueue_submission ON public.orders;
CREATE TRIGGER orders_enqueue_submission
  AFTER UPDATE OF status ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.enqueue_order_submission();

CREATE OR REPLACE FUNCTION public.claim_order_submission(_order_id uuid)
RETURNS TABLE(item_id uuid, attempt_no integer, first_at timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;
  RETURN QUERY
  UPDATE public.fulfillment_tasks t
  SET attempts = t.attempts + 1, last_attempt_at = now(), next_attempt_at = now() + interval '15 minutes'
  FROM public.order_items oi
  WHERE oi.id = t.order_item_id
    AND oi.order_id = _order_id
    AND oi.api4all_order_id IS NULL
    AND t.type = 'submit_order'
    AND t.status = 'pending'
    AND (t.last_attempt_at IS NULL OR t.last_attempt_at < now() - interval '2 minutes')
  RETURNING t.order_item_id, t.attempts, t.created_at;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.claim_order_submission(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_order_submission(uuid) TO service_role;