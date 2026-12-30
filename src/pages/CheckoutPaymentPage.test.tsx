import type { ReactNode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CheckoutPaymentPage from './CheckoutPaymentPage';

const mocks = vi.hoisted(() => ({
  clearCart: vi.fn(),
  getSession: vi.fn(),
  invoke: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: { getSession: mocks.getSession },
    functions: { invoke: mocks.invoke },
    rpc: mocks.rpc,
    from: vi.fn(),
  },
}));

vi.mock('../contexts/CartContext', () => ({
  SCREENING_ADDON_PRICE_EUR: 45,
  useCart: () => ({
    items: [{
      id: 'cart-item-1',
      product: { id: 'product-1', slug: 'cy-credit-report', name: 'Cyprus Credit Report', is_instant: false, delivery_sla_hours: 24 },
      company: { id: 'company-1', icg_code: 'HE1', name: 'Example Ltd', reg_no: 'HE1', slug: 'example-ltd', country_code: 'CY' },
      speedCode: 'Normal',
      price: 100,
      vatAmount: 0,
      screeningAddon: false,
      freshInvestigation: false,
    }],
    certificateOrders: [],
    bundleOrders: [],
    subtotal: 100,
    grandTotal: 100,
    clearCart: mocks.clearCart,
  }),
}));

vi.mock('../lib/tenant', () => ({
  useTenant: () => ({ tenant: { id: 'tenant-1', slug: 'cy', brand_name: 'Test' } }),
}));

vi.mock('../contexts/CurrencyContext', () => ({
  useCurrency: () => ({ currency: 'EUR', rate: 1, format: (value: number) => `€${value.toFixed(2)}` }),
}));

vi.mock('../lib/billing', () => ({
  useBilling: () => ({ userId: 'user-1', balance: 200, accountApproved: false, availableOnAccount: 0, account: null }),
}));

vi.mock('../components/layout/PageLayout', () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

vi.mock('../components/StripeEmbeddedCheckout', () => ({
  StripeEmbeddedCheckout: () => <div>Secure card form</div>,
}));

vi.mock('react-helmet-async', () => ({ Helmet: () => null }));

describe('CheckoutPaymentPage payment methods', () => {
  beforeEach(() => {
    sessionStorage.clear();
    sessionStorage.setItem('checkout_details', JSON.stringify({ email: 'customer@example.com', effectiveTotal: 100, effectiveVat: 0 }));
    mocks.clearCart.mockReset();
    mocks.invoke.mockReset();
    mocks.rpc.mockReset();
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: 'user-1' } } } });
    mocks.invoke.mockImplementation(async (name: string, opts: { body: { order_id?: string } }) => (
      name === 'place-order' ? { data: { order_id: opts.body.order_id, total: 100 }, error: null } : { data: {}, error: null }
    ));
    mocks.rpc.mockResolvedValue({ data: null, error: null });
  });

  it('lets a customer switch from a pending card order to account credit and finish', async () => {
    render(
      <MemoryRouter initialEntries={['/checkout/payment']}>
        <Routes>
          <Route path="/checkout/payment" element={<CheckoutPaymentPage />} />
          <Route path="/checkout/success" element={<div>Order confirmation</div>} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Continue to secure payment — €100.00' }));
    expect(await screen.findByText('Secure card form')).toBeInTheDocument();
    // The order is sent to the server as a list of what was ordered — never with prices.
    const placed = mocks.invoke.mock.calls.find(([name]) => name === 'place-order')?.[1].body;
    expect(placed.items[0]).toEqual({ id: expect.any(String), product_id: 'product-1', company_id: 'company-1', speed_code: 'Normal', screening_addon: false, fresh_investigation: false, is_upgrade: false });
    expect(JSON.stringify(placed)).not.toMatch(/unit_price|vat_amount|subtotal/);
    expect(mocks.rpc).not.toHaveBeenCalledWith('create_checkout_order', expect.anything());
    expect(screen.getByRole('button', { name: 'Complete payment above' })).toBeDisabled();

    fireEvent.click(screen.getByRole('radio', { name: /Pay with account credit/ }));
    const placeOrder = screen.getByRole('button', { name: 'Place Order — €100.00' });
    expect(placeOrder).toBeEnabled();

    fireEvent.click(placeOrder);
    expect(await screen.findByText('Order confirmation')).toBeInTheDocument();
    expect(mocks.rpc).toHaveBeenCalledWith('pay_order_with_wallet', { _order_id: expect.any(String) });
    expect(mocks.clearCart).toHaveBeenCalled();
  });
});
