import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3.25.76';
import { createStripeClient } from '../_shared/stripe.ts';
import { authorizeOrder } from '../_shared/order-auth.ts';

const BodySchema = z.object({
  order_id: z.string().uuid(),
  return_url: z.string().min(10).max(2000),
  environment: z.enum(['sandbox', 'live']),
  /** Guest orders only: the private key returned when the order was placed. */
  access_token: z.string().uuid().optional(),
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// Only a signed-in account is ever matched to a saved payment customer, and only by
// its own account id. Guests are never linked to an existing customer by email.
async function customerForUser(
  stripe: ReturnType<typeof createStripeClient>,
  userId: string,
): Promise<string> {
  if (!/^[a-zA-Z0-9_-]+$/.test(userId)) throw new Error('Invalid userId');
  const found = await stripe.customers.search({ query: `metadata['userId']:'${userId}'`, limit: 1 });
  if (found.data.length) return found.data[0].id;
  const created = await stripe.customers.create({ metadata: { userId } });
  return created.id;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const parsed = BodySchema.safeParse(await req.json());
    if (!parsed.success) return json({ error: 'Invalid request', details: parsed.error.flatten() }, 400);
    const { order_id: orderId, return_url: returnUrl, environment, access_token: guestToken } = parsed.data;
    if (!/^https?:\/\//.test(returnUrl) || !returnUrl.includes('{CHECKOUT_SESSION_ID}')) {
      return json({ error: 'Invalid return URL' }, 400);
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );
    const { data: order, error } = await supabase
      .from('orders')
      .select('id, order_ref, total, currency, display_currency, fx_rate_to_eur, user_id, guest_email')
      .eq('id', orderId)
      .single();
    if (error || !order) return json({ error: 'Order not found' }, 404);

    const auth = await authorizeOrder(req, supabase, order.id, { requirePending: true, section: 'orders', guestToken });
    if (!auth.ok) return json({ error: auth.error }, auth.status);

    const displayCurrency = (order.display_currency ?? order.currency ?? 'EUR').toLowerCase();
    const fxRate = Number(order.fx_rate_to_eur ?? 1) || 1;
    const amountCents = Math.round(Number(order.total) * fxRate * 100);
    if (!Number.isFinite(amountCents) || amountCents < 50) {
      return json({ error: 'Order total is too small for card payment' }, 400);
    }

    const stripe = createStripeClient(environment);
    const customerId = order.user_id ? await customerForUser(stripe, order.user_id) : null;

    // Resolve the registered product, then use an inline price for this order's
    // server-stored total. The catalog has jurisdiction-specific dynamic pricing.
    const prices = await stripe.prices.list({ lookup_keys: ['company_intelligence_services_eur'], limit: 1 });
    if (!prices.data.length) return json({ error: 'Payment product is not configured' }, 503);
    const productId = typeof prices.data[0].product === 'string'
      ? prices.data[0].product
      : prices.data[0].product.id;

    const session = await stripe.checkout.sessions.create({
      line_items: [{
        price_data: {
          currency: displayCurrency,
          product: productId,
          unit_amount: amountCents,
        },
        quantity: 1,
      }],
      mode: 'payment',
      ui_mode: 'embedded_page',
      return_url: returnUrl,
      ...(customerId ? { customer: customerId } : order.guest_email ? { customer_email: order.guest_email } : {}),
      client_reference_id: order.id,
      metadata: {
        order_id: order.id,
        ...(order.user_id && { userId: order.user_id }),
      },
      payment_intent_data: {
        description: `Order ${order.order_ref ?? order.id}`,
        metadata: { order_id: order.id },
      },
    });

    return json({ clientSecret: session.client_secret });
  } catch (err) {
    console.error('create-checkout error:', err);
    return json({ error: err instanceof Error ? err.message : 'Could not create checkout' }, 500);
  }
});
