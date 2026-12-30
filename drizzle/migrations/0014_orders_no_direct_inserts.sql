DROP POLICY IF EXISTS "Users can insert own orders" ON public.orders;
DROP POLICY IF EXISTS "Users can create order items for own orders" ON public.order_items;
REVOKE INSERT ON public.orders, public.order_items FROM PUBLIC, anon, authenticated;