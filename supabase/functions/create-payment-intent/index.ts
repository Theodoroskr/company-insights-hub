import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { authorizeOrder } from '../_shared/order-auth.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const stripeKey = Deno.env.get('STRIPE_SECRET_KEY');
    if (!stripeKey) {
      return new Response(
        JSON.stringify({ error: 'Stripe not configured. Please add STRIPE_SECRET_KEY.' }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { order_id, access_token } = await req.json();
    if (typeof order_id !== 'string' || !/^[0-9a-f-]{36}$/i.test(order_id)) {
      return new Response(JSON.stringify({ error: 'order_id is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    // The caller must own the order: signed-in owner, staff, or a guest holding the order's private key.
    const auth = await authorizeOrder(req, supabase, order_id, { requirePending: true, section: 'orders', guestToken: access_token });
    if (!auth.ok) {
      return new Response(JSON.stringify({ error: auth.error }), {
        status: auth.status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: order, error } = await supabase
      .from('orders')
      .select('id, total, currency, display_currency, fx_rate_to_eur, user_id, guest_email')
      .eq('id', order_id)
      .single();

    if (error || !order) {
      return new Response(JSON.stringify({ error: 'Order not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Charge in the customer's selected currency.
    // order.total is canonical EUR; fx_rate_to_eur converts EUR -> display_currency.
    const displayCurrency = (order.display_currency ?? order.currency ?? 'EUR').toLowerCase();
    const fxRate = Number(order.fx_rate_to_eur ?? 1) || 1;
    const chargeAmount = Number(order.total) * fxRate;
    const amountCents = Math.round(chargeAmount * 100);

    const piRes = await fetch('https://api.stripe.com/v1/payment_intents', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${stripeKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        amount: String(amountCents),
        currency: displayCurrency,
        metadata: JSON.stringify({
          order_id,
          eur_total: String(order.total),
          fx_rate_to_eur: String(fxRate),
        }),
        description: `Order ${order_id}`,
      }).toString(),
    });

    if (!piRes.ok) {
      const errData = await piRes.json();
      return new Response(
        JSON.stringify({ error: 'Stripe PaymentIntent creation failed', details: errData }),
        { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const pi = await piRes.json();

    // Store payment intent id on order
    await supabase
      .from('orders')
      .update({ stripe_payment_intent_id: pi.id })
      .eq('id', order_id);

    return new Response(
      JSON.stringify({ client_secret: pi.client_secret, payment_intent_id: pi.id }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error('create-payment-intent error:', err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Internal error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
