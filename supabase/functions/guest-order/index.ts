// Order status for customers who bought without an account. The caller proves
// itself with the order's private access key (from the confirmation page link);
// orders that belong to an account are never returned here.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3.25.76';

const Body = z.object({ token: z.string().uuid() });
const PAID = ['paid', 'processing', 'completed', 'fulfilled', 'partial'];
const DONE = ['completed', 'fulfilled'];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  let raw: unknown;
  try { raw = await req.json(); } catch { return json({ error: 'Invalid request' }, 400); }
  const parsed = Body.safeParse(raw);
  if (!parsed.success) return json({ error: 'Invalid request' }, 400);

  try {
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: order, error } = await db
      .from('orders')
      .select(`
        id, order_ref, status, created_at, user_id,
        order_items (
          id, fulfillment_status, sla_deadline, created_at,
          products:product_id ( name, type, is_instant ),
          companies:company_id ( name ),
          generated_reports ( download_token, download_expires_at, generated_at )
        )
      `)
      .eq('access_token', parsed.data.token)
      .maybeSingle();
    if (error) throw error;
    // Same answer for an unknown key and for an account order: nothing to learn from it
    if (!order || order.user_id) return json({ error: 'Order not found' }, 404);

    const paid = PAID.includes(order.status ?? '');
    const items = ((order.order_items ?? []) as any[])
      .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))
      .map((item) => {
        const reports = ((item.generated_reports ?? []) as any[])
          .filter((r) => r.download_token)
          .sort((a, b) => String(b.generated_at ?? '').localeCompare(String(a.generated_at ?? '')));
        const report = paid ? reports[0] : undefined;
        const expired = !!report?.download_expires_at && new Date(report.download_expires_at).getTime() < Date.now();
        return {
          id: item.id,
          product: item.products?.name ?? 'Report',
          type: item.products?.type ?? null,
          company: item.companies?.name ?? null,
          ready: DONE.includes(item.fulfillment_status ?? '') && !!report,
          done: DONE.includes(item.fulfillment_status ?? ''),
          dueAt: item.sla_deadline ?? null,
          downloadToken: report && !expired ? report.download_token : null,
          expiresAt: report?.download_expires_at ?? null,
          expired,
        };
      });

    return json({ orderRef: order.order_ref, status: order.status, paid, createdAt: order.created_at, items });
  } catch (err) {
    console.error('guest-order failed:', err instanceof Error ? err.message : err);
    return json({ error: 'We could not load your order. Please try again.' }, 500);
  }
});
