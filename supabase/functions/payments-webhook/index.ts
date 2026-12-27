import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { type StripeEnv, verifyWebhook } from '../_shared/stripe.ts';

let _supabase: ReturnType<typeof createClient> | null = null;
function getSupabase() {
  if (!_supabase) {
    _supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );
  }
  return _supabase;
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function callOrderFunction(name: string, body: Record<string, unknown>) {
  const response = await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/${name}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    console.error(`${name} failed:`, await response.text());
    return false;
  }
  return true;
}

async function fulfilOrder(orderId: string) {
  const { data: items, error } = await getSupabase()
    .from('order_items')
    .select('id, products:product_id(slug)')
    .eq('order_id', orderId)
    .in('fulfillment_status', ['pending', 'failed']);
  if (error) throw error;

  const ukItemIds = (items ?? [])
    .filter((it) => ['uk-company-report', 'enhanced-uk-kyb-report'].includes(
      (it.products as unknown as { slug?: string } | null)?.slug ?? '',
    ))
    .map((it) => it.id);
  await Promise.all(ukItemIds.map((id) => callOrderFunction('fulfill-uk-report', { order_item_id: id })));

  const screeningIds = (items ?? [])
    .filter((it) => ['company-aml-screening', 'aml-screening-with-directors'].includes(
      (it.products as unknown as { slug?: string } | null)?.slug ?? '',
    ))
    .map((it) => it.id);
  await Promise.all(screeningIds.map((id) => callOrderFunction('complyadvantage-screen', { order_item_id: id })));

  await callOrderFunction('create-api4all-order', { order_id: orderId, only_pending: true });
}

async function settleSession(session: any) {
  const orderId = session.metadata?.order_id as string | undefined;
  if (!orderId) {
    console.error('Checkout session has no order_id metadata');
    return;
  }
  const paymentIntentId = typeof session.payment_intent === 'string'
    ? session.payment_intent
    : session.payment_intent?.id ?? null;
  const { error } = await getSupabase().rpc('settle_card_order', {
    _order_id: orderId,
    _payment_intent_id: paymentIntentId,
  });
  if (error) throw error;
  // Also run on webhook retries: only pending/failed items are selected, so
  // a delivery failure after settlement cannot leave a paid order stranded.
  await fulfilOrder(orderId);
}

async function markPendingOrder(orderId: string | undefined, status: 'failed' | 'cancelled') {
  if (!orderId) return;
  await getSupabase()
    .from('orders')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', orderId)
    .eq('status', 'pending');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const rawEnv = new URL(req.url).searchParams.get('env');
  if (rawEnv !== 'sandbox' && rawEnv !== 'live') {
    return json({ received: true, ignored: 'invalid env' });
  }
  const env: StripeEnv = rawEnv;

  try {
    const event = await verifyWebhook(req, env);
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object;
        if (session.payment_status !== 'unpaid') await settleSession(session);
        break;
      }
      case 'checkout.session.async_payment_succeeded':
        await settleSession(event.data.object);
        break;
      case 'checkout.session.async_payment_failed':
        await markPendingOrder(event.data.object.metadata?.order_id, 'failed');
        break;
      case 'checkout.session.expired':
        await markPendingOrder(event.data.object.metadata?.order_id, 'cancelled');
        break;
      default:
        console.log('Unhandled payment event:', event.type);
    }
    return json({ received: true });
  } catch (err) {
    console.error('payments-webhook error:', err);
    return json({ error: 'Webhook error' }, 400);
  }
});
