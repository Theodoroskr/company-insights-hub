import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3.25.76';
import { createStripeClient } from '../_shared/stripe.ts';
import { getCallerUser, isServiceCall, isStaffFor } from '../_shared/order-auth.ts';

const BodySchema = z.object({
  session_id: z.string().regex(/^cs_(test|live)_/),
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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const parsed = BodySchema.safeParse(await req.json());
    if (!parsed.success) return json({ error: 'Invalid request', details: parsed.error.flatten() }, 400);
    const { session_id: sessionId, environment, access_token: guestToken } = parsed.data;
    const stripe = createStripeClient(environment);
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const orderId = session.metadata?.order_id;
    if (!orderId) return json({ error: 'Order not found for this checkout' }, 404);

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );
    const { data: order, error } = await supabase
      .from('orders')
      .select('id, order_ref, status, user_id, access_token')
      .eq('id', orderId)
      .maybeSingle();
    if (error || !order) return json({ error: 'Order not found' }, 404);

    // A checkout reference alone proves nothing: the caller must be the account
    // that owns the order, staff, or hold the guest order's private key.
    let allowed = isServiceCall(req);
    if (!allowed) {
      const uid = await getCallerUser(req, supabase);
      if (order.user_id) allowed = !!uid && (uid === order.user_id || (await isStaffFor(supabase, uid, 'orders')));
      else allowed = !!guestToken && guestToken.toLowerCase() === String(order.access_token).toLowerCase();
    }
    if (!allowed) return json({ error: 'Order not found' }, 404);

    return json({
      orderRef: order.order_ref,
      orderStatus: order.status,
      paymentStatus: session.payment_status,
      sessionStatus: session.status,
      // Guests have no account: confirmed above that this browser already holds the key
      trackToken: order.user_id ? null : order.access_token,
    });
  } catch (err) {
    console.error('checkout-status error:', err);
    return json({ error: err instanceof Error ? err.message : 'Could not read checkout status' }, 500);
  }
});
