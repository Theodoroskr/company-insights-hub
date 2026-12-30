ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS access_token uuid NOT NULL DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX IF NOT EXISTS orders_access_token_key ON public.orders(access_token);
COMMENT ON COLUMN public.orders.access_token IS 'Private key of the order status link given to guest customers (no account). Read only by backend functions.';