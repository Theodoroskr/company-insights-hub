import { describe, expect, it } from 'vitest';
import { classifySupplierResponse, nextAttemptAt } from '../../supabase/functions/_shared/submit-retry';

describe('supplier order answers', () => {
  it('treats "already in progress" as a wait, not as a created order', () => {
    const body = JSON.stringify({
      messages: [{ error: "A STR report is already in progress for company code 'GR00000313078695' - please wait for it to complete before ordering it again" }],
      orderdate: '2026-12-29 15:17:49.710', orderstatus: 'Failed', orderitems: 1, items: [],
    });
    const result = classifySupplierResponse(200, body);
    expect(result).toMatchObject({ ok: false, reason: 'in_progress', retryNow: false });
    expect((result as { message?: string }).message).toContain('already in progress');
  });

  it('accepts an answer that carries an order number and items', () => {
    const result = classifySupplierResponse(200, JSON.stringify({ id: '1772', items: [{ id: '3671', reference: 'abc', status: 'Received', sla_deadline: null }] }));
    expect(result).toMatchObject({ ok: true, order: { id: '1772' } });
  });

  it('flags a rejected sign-in even when the supplier answers 200', () => {
    expect(classifySupplierResponse(200, '{"message":"Unauthorized or token expired"}')).toMatchObject({ ok: false, reason: 'auth_failure', retryNow: true });
  });

  it('does not accept an answer without an order number', () => {
    expect(classifySupplierResponse(200, JSON.stringify({ messages: [], searchtype: 'id', orders: [{ id: '1772' }] }))).toMatchObject({ ok: false, reason: 'invalid_response' });
    expect(classifySupplierResponse(500, 'PHP Fatal error')).toMatchObject({ ok: false, reason: 'http_error' });
  });
});

describe('retry timing', () => {
  const first = new Date('2026-12-29T13:00:00Z');
  const minutesAfter = (attempts: number, now: Date) => (nextAttemptAt(attempts, first, now)!.getTime() - now.getTime()) / 60000;

  it('waits 2 min, 10 min, 30 min, 1 h, then every 3 h', () => {
    expect([1, 2, 3, 4, 5, 9].map(n => minutesAfter(n, first))).toEqual([2, 10, 30, 60, 180, 180]);
  });

  it('gives up once the next retry would fall after 24 hours', () => {
    expect(nextAttemptAt(8, first, new Date('2026-12-30T09:59:00Z'))).not.toBeNull();
    expect(nextAttemptAt(8, first, new Date('2026-12-30T10:01:00Z'))).toBeNull();
  });
});

import { supplierSubmission } from './orderStatus';

describe('admin "not sent to supplier" flag', () => {
  const line = { fulfillment_status: 'pending', api4all_order_id: null, products: { api4all_product_code: '2200' }, companies: { icg_code: 'GR00000313078695' } };
  const task = { type: 'submit_order', status: 'pending', attempts: 2, last_error: 'already in progress', next_attempt_at: '2026-12-29T14:00:00Z' };

  it('shows the reason, attempts and next retry for a paid unsent line', () => {
    expect(supplierSubmission('paid', { ...line, fulfillment_tasks: [task] })).toMatchObject({ state: 'retrying', reason: 'already in progress', attempts: 2, nextAt: '2026-12-29T14:00:00Z' });
  });

  it('marks older orders without a sending task as manual only', () => {
    expect(supplierSubmission('paid', { ...line, fulfillment_tasks: [] })).toMatchObject({ state: 'manual' });
  });

  it('does not flag unpaid orders, sent lines or products that do not go to the supplier', () => {
    expect(supplierSubmission('pending', { ...line, fulfillment_tasks: [task] })).toBeNull();
    expect(supplierSubmission('paid', { ...line, api4all_order_id: '1772', fulfillment_tasks: [task] })).toBeNull();
    expect(supplierSubmission('paid', { ...line, products: { api4all_product_code: null }, fulfillment_tasks: [] })).toBeNull();
  });
});
