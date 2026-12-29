import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { authorizeOrder } from '../_shared/order-auth.ts';
import { classifySupplierResponse, nextAttemptAt } from '../_shared/submit-retry.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const API4ALL_BASE = 'https://v3.api4all.io/a4a/3.0/api';

async function getApi4AllToken(
  supabase: any,
  forceRefresh = false,
): Promise<string> {
  if (!forceRefresh) {
    // Try to get a valid cached token
    const { data: existingToken } = await supabase
      .from('api4all_tokens')
      .select('access_token, expires_at')
      .gt('expires_at', new Date(Date.now() + 5 * 60 * 1000).toISOString())
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (existingToken?.access_token) {
      return existingToken.access_token;
    }
  } else {
    // Evict any cached tokens — they were rejected by the upstream
    const serviceClient = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );
    await serviceClient.from('api4all_tokens').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  }

  // Fetch a new token
  const username = Deno.env.get('API4ALL_USERNAME');
  const password = Deno.env.get('API4ALL_PASSWORD');
  const projectCode = Deno.env.get('API4ALL_PROJECT_CODE');

  if (!username || !password) {
    throw new Error('API4ALL credentials not configured');
  }

  const clientId = projectCode || 'F25Y0RU2M5';
  const credentials = btoa(`${username}:${password}`);
  const tokenRes = await fetch(`${API4ALL_BASE}/token/${clientId}`, {
    method: 'GET',
    headers: { Authorization: `Basic ${credentials}` },
  });

  if (!tokenRes.ok) {
    throw new Error(`API4All auth failed: ${tokenRes.status}`);
  }

  const tokenData = await tokenRes.json();
  const accessToken = tokenData.access_token;
  const expiresAt = new Date(Date.now() + 55 * 60 * 1000).toISOString();

  // Store new token (use service role to bypass RLS)
  const serviceClient = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );
  await serviceClient.from('api4all_tokens').insert({
    access_token: accessToken,
    expires_at: expiresAt,
    project_code: projectCode ?? null,
  });

  return accessToken;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SENDABLE = ['paid', 'processing', 'partial', 'completed', 'fulfilled'];
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
const ymd = (d: Date) =>
  `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;

type Linked = { orderId: string; itemCode: string; sla: string | null };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const order_id = typeof body?.order_id === 'string' && UUID.test(body.order_id) ? body.order_id : null;
    const force = body?.force === true;
    if (!order_id) return json({ error: 'order_id is required' }, 400);

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const { data: order, error: orderErr } = await supabase
      .from('orders')
      .select('id, order_ref, status, created_at')
      .eq('id', order_id)
      .single();
    if (orderErr || !order) return json({ error: 'Order not found' }, 404);

    const auth = await authorizeOrder(req, supabase, order.id, { requirePaid: true });
    if (!auth.ok) return json({ error: auth.error }, auth.status);
    // Nothing is ever sent to the supplier for an unpaid order, whoever asks.
    if (!SENDABLE.includes(order.status ?? '')) return json({ error: 'Order is not paid' }, 402);
    if (force && !auth.service && !auth.staff) return json({ error: 'Forbidden' }, 403);

    // Staff "Send to supplier now": (re)open the sending task for every unsent line.
    if (force) {
      const { data: unsent } = await supabase
        .from('order_items')
        .select('id, fulfillment_status, products:product_id(api4all_product_code), companies:company_id(icg_code)')
        .eq('order_id', order.id)
        .is('api4all_order_id', null)
        .in('fulfillment_status', ['pending', 'failed']);
      const eligible = (unsent ?? []).filter((it: any) =>
        it.products?.api4all_product_code && !String(it.companies?.icg_code ?? '').startsWith('INV:'));
      if (!eligible.length) return json({ success: true, submitted: 0, message: 'No unsent supplier items on this order' });
      const ids = eligible.map((it: any) => it.id);
      const { data: tasks } = await supabase
        .from('fulfillment_tasks').select('id, order_item_id, status, last_attempt_at')
        .eq('type', 'submit_order').in('order_item_id', ids);
      const nowIso = new Date().toISOString();
      for (const it of eligible as any[]) {
        const task = (tasks ?? []).find((t: any) => t.order_item_id === it.id);
        const running = task?.status === 'pending' && task.last_attempt_at &&
          Date.now() - new Date(task.last_attempt_at).getTime() < 2 * 60 * 1000;
        if (running) continue; // an attempt is in flight — never start a second one
        const fresh = { status: 'pending', attempts: 0, last_attempt_at: null, last_error: null, next_attempt_at: nowIso, created_at: nowIso };
        if (task) await supabase.from('fulfillment_tasks').update(fresh).eq('id', task.id);
        else await supabase.from('fulfillment_tasks').insert({ order_item_id: it.id, type: 'submit_order', ...fresh });
        if (it.fulfillment_status === 'failed') {
          await supabase.from('order_items').update({ fulfillment_status: 'pending' }).eq('id', it.id);
        }
      }
      await supabase.from('audit_logs').insert({
        user_id: auth.userId, action: 'supplier_submit_requested', entity_type: 'order', entity_id: order.id,
        payload: { order_ref: order.order_ref, items: ids },
      });
    }

    // Claim the lines that are due. A line is claimed by one run at a time, so two
    // callers (browser, payment webhook, background check) can never both order it.
    const { data: claimedRows, error: claimErr } = await supabase.rpc('claim_order_submission', { _order_id: order.id });
    if (claimErr) {
      console.error('claim_order_submission failed:', claimErr);
      return json({ error: 'Could not start supplier submission' }, 500);
    }
    const claimed = (claimedRows ?? []) as Array<{ item_id: string; attempt_no: number; first_at: string }>;
    if (!claimed.length) return json({ success: true, submitted: 0, message: 'Nothing due to send' });
    const claimedIds = claimed.map((c) => c.item_id);
    const mustCheckFirst = force || claimed.some((c) => c.attempt_no > 1);

    const { data: orderItems, error: itemsErr } = await supabase
      .from('order_items')
      .select('id, speed, fresh_investigation, products:product_id(api4all_product_code, type), companies:company_id(icg_code, name)')
      .in('id', claimedIds);

    const linked = new Map<string, Linked>();
    let failure: { reason: string; message: string } | null = null;

    if (itemsErr || !orderItems?.length) {
      failure = { reason: 'internal', message: `Could not load order lines: ${itemsErr?.message ?? 'none found'}` };
    } else try {
      let token = await getApi4AllToken(supabase);

      // Look at the supplier for an order carrying our order number (order day → today),
      // so a retry links it instead of ordering twice. Returns false when the check itself failed.
      const linkExisting = async (): Promise<boolean> => {
        const period = `${ymd(new Date(order.created_at ?? Date.now()))}-${ymd(new Date())}`;
        for (let i = 0; i < 2; i++) {
          try {
            const res = await fetch(`${API4ALL_BASE}/orders/period/${period}`, { headers: { Authorization: `Bearer ${token}` } });
            const raw = await res.text();
            if (res.status === 401 || /unauthor[iz]?ed|token expired/i.test(raw)) {
              token = await getApi4AllToken(supabase, true);
              continue;
            }
            if (!res.ok) return false;
            const list = JSON.parse(raw);
            const orders: any[] = Array.isArray(list?.orders) ? list.orders : [];
            for (const o of orders.filter((x) => x?.reference === order.order_ref)) {
              for (const d of (Array.isArray(o.details) ? o.details : [])) {
                if (claimedIds.includes(d?.reference) && !linked.has(d.reference)) {
                  linked.set(d.reference, { orderId: String(o.id), itemCode: String(d.id), sla: d.sla_deadline ?? null });
                  console.log(`Linked existing API4ALL order ${o.id} to item ${d.reference}`);
                }
              }
            }
            return true;
          } catch (e) {
            console.error('supplier order lookup failed:', e);
            return false;
          }
        }
        return false;
      };

      const remaining = () => orderItems.filter((it) => !linked.has(it.id));
      const checked = await linkExisting();
      if (!checked && mustCheckFirst) {
        failure = { reason: 'check_failed', message: 'Could not check the supplier for an existing order, so nothing was sent to avoid a duplicate' };
      }

      const delays = [0, 5000, 15000];
      for (let attempt = 0; !failure && remaining().length > 0 && attempt < delays.length; attempt++) {
        if (delays[attempt] > 0) {
          await new Promise((r) => setTimeout(r, delays[attempt]));
          // The supplier sometimes times out but still creates the order.
          await linkExisting();
          if (!remaining().length) break;
        }
        const payload = {
          reference: order.order_ref,
          items: remaining().map((item) => {
            const product = item.products as unknown as { api4all_product_code: string };
            const company = item.companies as unknown as { icg_code: string };
            return {
              code: company.icg_code,
              reference: item.id,
              language: 'EN',
              product: product.api4all_product_code,
              format: 'JSON',
              speed: (item.speed as string) === 'Urgent' ? 'Urgent' : 'Normal',
              freshinvestigation: item.fresh_investigation ? 1 : 0,
              comments: '',
            };
          }),
        };
        console.log(`API4ALL submit attempt ${attempt + 1}/${delays.length} for ${order.order_ref}`);
        let result;
        try {
          const res = await fetch(`${API4ALL_BASE}/orders/create/`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json',
              'Cache-Control': 'no-cache, no-store, must-revalidate',
              'Expires': '0',
            },
            body: JSON.stringify(payload),
          });
          result = classifySupplierResponse(res.status, await res.text());
        } catch (e) {
          result = { ok: false as const, reason: 'http_error' as const, message: `Supplier unreachable: ${e instanceof Error ? e.message : e}`, retryNow: true };
        }
        if (result.ok) {
          for (const it of result.order.items) {
            if (claimedIds.includes(it.reference)) {
              linked.set(it.reference, { orderId: String(result.order.id), itemCode: String(it.id), sla: it.sla_deadline ?? null });
            }
          }
          console.log(`API4ALL order ${result.order.id} created for ${order.order_ref}`);
          if (remaining().length) failure = { reason: 'partial', message: 'Supplier accepted the order but did not return this line' };
          break;
        }
        console.error(`API4ALL attempt ${attempt + 1} for ${order.order_ref}: ${result.reason} — ${result.message}`);
        if (result.reason === 'auth_failure') token = await getApi4AllToken(supabase, true);
        if (!result.retryNow || attempt === delays.length - 1) {
          failure = { reason: result.reason, message: result.message };
        }
      }
      // Last look in case the final attempt was created silently upstream.
      if (failure && remaining().length && !['rejected', 'in_progress', 'check_failed'].includes(failure.reason)) await linkExisting();
    } catch (e) {
      console.error('supplier submission error:', e);
      failure = { reason: 'internal', message: e instanceof Error ? e.message : 'Unexpected error' };
    }

    // Record what happened to every claimed line.
    const now = new Date();
    const sent = claimed.filter((c) => linked.has(c.item_id));
    const unsent = claimed.filter((c) => !linked.has(c.item_id));
    const reason = failure?.reason ?? 'unknown';
    const message = (failure?.message ?? 'Supplier did not confirm the order').slice(0, 500);

    for (const c of sent) {
      const l = linked.get(c.item_id)!;
      await supabase.from('order_items').update({
        api4all_order_id: l.orderId, api4all_item_code: l.itemCode, fulfillment_status: 'submitted', sla_deadline: l.sla,
      }).eq('id', c.item_id);
      await supabase.from('fulfillment_tasks')
        .update({ status: 'completed', last_error: null, next_attempt_at: null })
        .eq('order_item_id', c.item_id).eq('type', 'submit_order');
      await supabase.from('fulfillment_tasks').insert({ order_item_id: c.item_id, type: 'poll_status', status: 'pending' });
      // Fast follow-up checks (first at ~30s); the chain stops once the report lands.
      const p = new Promise((r) => setTimeout(r, 30000)).then(() =>
        fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/poll-order-status`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ order_item_id: c.item_id, attempt: 1 }),
        }).then((r) => r.body?.cancel()).catch((e) => console.error('fast poll kick failed', e))
      );
      // @ts-ignore EdgeRuntime is provided by the Supabase runtime
      if (typeof EdgeRuntime !== 'undefined') EdgeRuntime.waitUntil(p);
    }

    let gaveUp = false;
    let nextRetry: Date | null = null;
    for (const c of unsent) {
      const next = nextAttemptAt(c.attempt_no, new Date(c.first_at), now);
      if (next) {
        nextRetry = nextRetry && nextRetry < next ? nextRetry : next;
        await supabase.from('fulfillment_tasks')
          .update({ last_error: message, next_attempt_at: next.toISOString() })
          .eq('order_item_id', c.item_id).eq('type', 'submit_order');
      } else {
        gaveUp = true;
        await supabase.from('fulfillment_tasks')
          .update({ status: 'failed', last_error: message, next_attempt_at: null })
          .eq('order_item_id', c.item_id).eq('type', 'submit_order');
        await supabase.from('order_items').update({ fulfillment_status: 'failed' }).eq('id', c.item_id);
      }
    }

    if (unsent.length) {
      await supabase.from('audit_logs').insert({
        action: gaveUp ? 'supplier_submit_gave_up' : 'supplier_submit_failed', entity_type: 'order', entity_id: order.id,
        payload: { order_ref: order.order_ref, reason, message, items: unsent.map((c) => ({ id: c.item_id, attempt: c.attempt_no })) },
      });
      // Alert super admins on the first failure and when retries stop.
      if (gaveUp || unsent.some((c) => c.attempt_no === 1)) {
        const { data: admins } = await supabase.from('user_roles').select('user_id').eq('role', 'super_admin');
        const rows = [...new Set((admins ?? []).map((a: any) => a.user_id))].map((user_id) => ({
          user_id, order_id: order.id, kind: 'order_not_sent',
          title: gaveUp ? `Order ${order.order_ref}: supplier sending stopped` : `Order ${order.order_ref} not sent to supplier`,
          body: gaveUp ? `Gave up after 24 hours. Last answer: ${message}` : `${message} It will be retried automatically.`,
          link: `/admin/orders/${order.id}`,
        }));
        if (rows.length) await supabase.from('notifications').insert(rows);
      }
    }

    if (!sent.length) {
      return json({
        error: 'The supplier did not accept the order yet. Payment is safe and no duplicate order will be created.',
        reason, details: message, will_retry: !gaveUp, next_attempt_at: nextRetry?.toISOString() ?? null,
      }, 503);
    }
    return json({
      success: true,
      api4all_order_id: linked.get(sent[0].item_id)!.orderId,
      submitted: sent.length,
      not_sent: unsent.length,
    });
  } catch (err) {
    console.error('create-api4all-order error:', err);
    return json({ error: err instanceof Error ? err.message : 'Internal error' }, 500);
  }
});
