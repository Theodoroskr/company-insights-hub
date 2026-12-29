import React, { type ReactNode } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StripeEmbeddedCheckout } from './StripeEmbeddedCheckout';

const mocks = vi.hoisted(() => ({ invoke: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: mocks.invoke } },
}));

vi.mock('@/lib/stripe', () => ({
  getStripe: () => Promise.resolve({}),
  getStripeEnvironment: () => 'sandbox',
}));

vi.mock('@stripe/react-stripe-js', () => ({
  EmbeddedCheckoutProvider: ({ children, options }: { children: ReactNode; options: { fetchClientSecret: () => Promise<string> } }) => {
    React.useEffect(() => {
      options.fetchClientSecret().catch(() => {});
    }, [options]);
    return <div>{children}</div>;
  },
  EmbeddedCheckout: () => <div>Card form</div>,
}));

describe('StripeEmbeddedCheckout', () => {
  beforeEach(() => {
    mocks.invoke.mockReset();
  });

  it('retries a failed setup for the same pending order', async () => {
    mocks.invoke
      .mockRejectedValueOnce(new Error('Setup failed'))
      .mockResolvedValueOnce({ data: { clientSecret: 'secret' }, error: null });

    render(<StripeEmbeddedCheckout orderId="order-1" returnUrl="https://example.com/checkout/success?session_id={CHECKOUT_SESSION_ID}" />);

    expect(await screen.findByText('Setup failed')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try card setup again' }));

    await waitFor(() => expect(mocks.invoke).toHaveBeenCalledTimes(2));
    expect(mocks.invoke).toHaveBeenNthCalledWith(2, 'create-checkout', {
      body: expect.objectContaining({ order_id: 'order-1' }),
    });
    expect(screen.queryByText('Setup failed')).not.toBeInTheDocument();
  });
});
