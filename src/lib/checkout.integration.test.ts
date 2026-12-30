import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';

// Run against the connected backend with a temporary authenticated test session.
const token = process.env.CHECKOUT_TEST_TOKEN;
const url = process.env.CHECKOUT_TEST_URL;
const key = process.env.CHECKOUT_TEST_KEY;
const suite = url && key ? describe : describe.skip;

suite('orders can only be created by the pricing server', () => {
  const client = (auth?: string) => createClient(url ?? '', key ?? '', {
    auth: { persistSession: false, autoRefreshToken: false, storageKey: crypto.randomUUID() },
    global: auth ? { headers: { Authorization: `Bearer ${auth}` } } : undefined,
  });
  const order = () => ({ id: crypto.randomUUID(), order_ref: `RLS-CHECKOUT-TEST-${crypto.randomUUID()}`, subtotal: 1, total: 1, guest_email: 'checkout-test@example.invalid' });

  it('refuses a guest who sends their own amounts straight to the database', async () => {
    const result = await client().rpc('create_checkout_order', { _order: order(), _items: [{ unit_price: 1 }] });
    expect(result.error).not.toBeNull();
  }, 30000);

  (token ? it : it.skip)('refuses a signed-in customer who sends their own amounts', async () => {
    const result = await client(token).rpc('create_checkout_order', { _order: order(), _items: [{ unit_price: 1 }] });
    expect(result.error).not.toBeNull();
  }, 30000);
});
