import { useCallback, useMemo, useState } from 'react';
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from '@stripe/react-stripe-js';
import { supabase } from '@/integrations/supabase/client';
import { getStripe, getStripeEnvironment } from '@/lib/stripe';

interface StripeEmbeddedCheckoutProps {
  orderId: string;
  returnUrl: string;
}

export function StripeEmbeddedCheckout({ orderId, returnUrl }: StripeEmbeddedCheckoutProps) {
  const [errorMessage, setErrorMessage] = useState('');
  const stripePromise = useMemo(() => {
    try {
      return getStripe();
    } catch {
      return null;
    }
  }, []);

  const fetchClientSecret = useCallback(async (): Promise<string> => {
    setErrorMessage('');
    try {
      const { data, error } = await supabase.functions.invoke('create-checkout', {
        body: {
          order_id: orderId,
          return_url: returnUrl,
          environment: getStripeEnvironment(),
        },
      });
      if (error) throw error;
      if (!data?.clientSecret) throw new Error('Could not start the secure payment form.');
      return data.clientSecret;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not start the secure payment form.';
      setErrorMessage(message);
      throw error;
    }
  }, [orderId, returnUrl]);

  const options = useMemo(() => ({ fetchClientSecret }), [fetchClientSecret]);

  if (!stripePromise) {
    return (
      <div className="rounded-lg border p-5 text-sm" style={{ borderColor: 'var(--bg-border)', color: 'var(--status-dissolved)' }}>
        Card payments are not configured for this build.
      </div>
    );
  }

  return (
    <div className="rounded-lg border p-3 sm:p-5 bg-card" style={{ borderColor: 'var(--bg-border)' }}>
      <div id="checkout">
        <EmbeddedCheckoutProvider stripe={stripePromise} options={options}>
          <EmbeddedCheckout />
        </EmbeddedCheckoutProvider>
      </div>
      {errorMessage && (
        <p className="mt-3 text-sm" style={{ color: 'var(--status-dissolved)' }}>{errorMessage}</p>
      )}
    </div>
  );
}
