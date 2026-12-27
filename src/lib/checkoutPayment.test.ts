import { describe, expect, it } from 'vitest';
import { isOrderPaymentFailed, isOrderPaymentSettled } from './checkoutPayment';

describe('checkout payment state', () => {
  it('does not treat a pending card order as paid', () => {
    expect(isOrderPaymentSettled('pending')).toBe(false);
  });

  it('treats server-settled orders as paid', () => {
    expect(isOrderPaymentSettled('paid')).toBe(true);
    expect(isOrderPaymentSettled('processing')).toBe(true);
  });

  it('recognises failed and cancelled payments', () => {
    expect(isOrderPaymentFailed('failed')).toBe(true);
    expect(isOrderPaymentFailed('cancelled')).toBe(true);
    expect(isOrderPaymentFailed('pending')).toBe(false);
  });
});
