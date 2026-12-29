// Rules for sending paid report lines to the supplier (API4ALL) and retrying.
// Pure module: used by create-api4all-order (Deno) and by the app's tests.

export type SubmitFailureReason =
  | 'auth_failure' | 'in_progress' | 'rejected' | 'http_error' | 'invalid_response' | 'non_json_response';

export type SupplierResult =
  | { ok: true; order: { id: string | number; items: Array<{ id: string | number; reference: string; sla_deadline?: string | null }> } }
  | { ok: false; reason: SubmitFailureReason; message: string; retryNow: boolean };

/** Minutes to wait before retry 1, 2, 3, 4; every later retry waits LATER_GAP_MIN. */
export const RETRY_GAPS_MIN = [2, 10, 30, 60];
export const LATER_GAP_MIN = 180;
export const GIVE_UP_AFTER_MS = 24 * 60 * 60 * 1000;

/** Read the supplier's answer to an order request. */
export function classifySupplierResponse(status: number, rawBody: string): SupplierResult {
  const body = rawBody ?? '';
  if (status === 401 || /unauthor[iz]?ed|token expired/i.test(body)) {
    return { ok: false, reason: 'auth_failure', message: 'Supplier sign-in was rejected', retryNow: true };
  }
  if (status < 200 || status >= 300) {
    return { ok: false, reason: 'http_error', message: `Supplier error ${status}: ${body.slice(0, 300)}`, retryNow: true };
  }
  let parsed: any;
  try { parsed = JSON.parse(body); } catch {
    return { ok: false, reason: 'non_json_response', message: `Unreadable supplier answer: ${body.slice(0, 300)}`, retryNow: true };
  }
  const errors = (Array.isArray(parsed?.messages) ? parsed.messages : [])
    .map((m: any) => (typeof m?.error === 'string' ? m.error : '')).filter(Boolean);
  const items = Array.isArray(parsed?.items) ? parsed.items : [];
  // The supplier answers HTTP 200 with orderstatus "Failed" and no items when it refuses an order.
  if (/^failed$/i.test(String(parsed?.orderstatus ?? '')) || (errors.length > 0 && items.length === 0)) {
    const message = errors.join(' · ') || 'Supplier refused the order';
    const inProgress = /already in progress/i.test(message);
    return { ok: false, reason: inProgress ? 'in_progress' : 'rejected', message, retryNow: false };
  }
  if (!parsed?.id || items.length === 0) {
    return { ok: false, reason: 'invalid_response', message: `Supplier answer had no order: ${body.slice(0, 300)}`, retryNow: true };
  }
  return { ok: true, order: { id: parsed.id, items } };
}

/**
 * When to try again after a failed attempt, or null to give up.
 * @param attempts attempts made so far (1 after the first failure)
 * @param firstAt when the sending task was created (or reset by staff)
 */
export function nextAttemptAt(attempts: number, firstAt: Date, now: Date = new Date()): Date | null {
  const gapMin = RETRY_GAPS_MIN[Math.max(1, attempts) - 1] ?? LATER_GAP_MIN;
  const next = new Date(now.getTime() + gapMin * 60 * 1000);
  if (next.getTime() - firstAt.getTime() > GIVE_UP_AFTER_MS) return null;
  return next;
}
