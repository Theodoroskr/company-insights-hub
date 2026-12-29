import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const invoke = vi.fn();
const orderRow = {
  id: 'o1', order_ref: 'ICG-2026-8400', status: 'paid', total: 110, subtotal: 110, vat_amount: 0, discount_amount: 0,
  currency: 'EUR', created_at: '2026-12-29T13:16:16Z', guest_email: null, notes: null, guest_details: null, stripe_payment_intent_id: 'pi_1',
  order_items: [{
    id: 'i1', unit_price: 65, vat_amount: 0, speed: 'Normal', fulfillment_status: 'pending', sla_deadline: null,
    api4all_order_id: null, api4all_item_code: null, assigned_to: null, verified_at: null, verified_by: null, verification_note: null,
    companies: { name: 'ICAP CRIF A.E.', icg_code: 'GR00000313078695' },
    products: { name: 'Global Structure Report', api4all_product_code: '2200' },
    fulfillment_tasks: [{ type: 'submit_order', status: 'pending', attempts: 1, last_error: 'A STR report is already in progress', next_attempt_at: '2026-12-29T13:30:00Z' }],
    generated_reports: [],
  }],
};

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: orderRow }) }) }) }),
    functions: { invoke: (...args: unknown[]) => invoke(...args) },
  },
}));
vi.mock('../../components/layout/AdminLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));

import AdminOrderDetailPage from './AdminOrderDetailPage';

describe('admin order: paid line not sent to supplier', () => {
  beforeEach(() => invoke.mockReset());

  it('shows the supplier reason and lets staff send it now', async () => {
    invoke.mockResolvedValue({ data: { success: true, submitted: 1, api4all_order_id: '1800' }, error: null });
    render(<MemoryRouter initialEntries={['/admin/orders/o1']}><Routes><Route path="/admin/orders/:id" element={<AdminOrderDetailPage />} /></Routes></MemoryRouter>);

    expect(await screen.findByText('Not sent to supplier')).toBeInTheDocument();
    expect(screen.getByText('A STR report is already in progress')).toBeInTheDocument();
    expect(screen.getByText(/Attempt 1 · next automatic retry/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Send to supplier now' }));
    await waitFor(() => expect(invoke).toHaveBeenCalledWith('create-api4all-order', { body: { order_id: 'o1', force: true } }));
  });
});
