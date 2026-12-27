const SETTLED_ORDER_STATUSES = new Set(['paid', 'processing', 'completed', 'fulfilled', 'partial']);
const FAILED_ORDER_STATUSES = new Set(['failed', 'cancelled', 'canceled', 'refunded']);

export function isOrderPaymentSettled(status?: string | null): boolean {
  return SETTLED_ORDER_STATUSES.has((status ?? '').toLowerCase());
}

export function isOrderPaymentFailed(status?: string | null): boolean {
  return FAILED_ORDER_STATUSES.has((status ?? '').toLowerCase());
}
