# Make sure every paid report order reaches the supplier

## What is wrong today

- After payment, the order is sent to API4ALL once. If that attempt fails or is rejected, nothing sends it again: the 15-minute background check only looks at orders that already have a supplier order number.
- The failure reason is not saved anywhere and staff are not told. The order just stays "paid / pending".
- For credit and pay-on-account orders the sending is started from the customer's browser, and the checkout ignores the error that comes back.
- Five paid report lines are currently stuck this way: ICG-2026-8400, ICG-2026-2160, ICG-2026-7816, ICG-2026-9603 and ICG-2026-7575.

## What will change

1. **A sending task is recorded the moment payment is confirmed** (card, credit or pay-on-account), inside the payment step itself, so it no longer depends on the customer's browser staying open.
2. **Automatic retries.** The existing 15-minute background check also picks up paid lines that were never sent and tries again, with growing gaps (about 2 min, 10 min, 30 min, 1 h, then every 3 h) for up to 24 hours.
3. **No duplicate supplier orders.** Before each retry the system first looks at API4ALL for an order carrying our order number, from the day the order was placed until today, and links it instead of ordering again.
4. **"Already in progress" is handled as a wait, not a failure.** When API4ALL says a report for that company is still in progress (the ICG-2026-8400 case), the order is kept waiting and retried later.
5. **The reason is saved and shown.** Each attempt stores the time, the attempt number and the supplier's message. The admin Order status page and the order detail page show "Not sent to supplier", the reason, the number of attempts and the next retry time.
6. **Staff are alerted.** Super admins get a bell notification on the first failed attempt and again if the order is given up after 24 hours, when the line is marked Failed.
7. **"Send to supplier now" button** on the admin order detail page for any paid line that has not been sent. It runs the same duplicate check first.
8. **Checkout stops hiding the error.** The credit / pay-on-account checkout reads the result of the sending step; the customer still lands on the confirmation page, and the background retry takes over.

## The five orders already stuck

They will not be sent automatically, because that would place real supplier orders (and ICG-2026-2160 is for the same company as ICG-2026-3793). They will appear in the admin as "Not sent to supplier" with the new button, so you decide each one.

## How it will be checked

- A test for the retry rules: which supplier answers mean "wait and retry", the retry gaps, and giving up after 24 hours.
- A simulated supplier failure on a test order, confirming the task is recorded, the reason shows in the admin, and the next run sends it once.
- A simulated "order already exists at the supplier" case, confirming it is linked and not ordered twice.
- The admin Order status and order detail pages checked in the running app.

## Technical details

- Migration: add `last_error text`, `next_attempt_at timestamptz` to `fulfillment_tasks`; unique partial index on `(order_item_id) WHERE type = 'submit_order'`. Update `pay_order_with_wallet`, `pay_order_on_account` and `settle_card_order` to insert a `submit_order` task (status `pending`) for each line whose product has an `api4all_product_code`. No backfill, so old orders are not enrolled.
- `supabase/functions/_shared/submit-retry.ts` (pure, shared by Deno and vitest): classify the supplier response (`auth_failure`, `in_progress`, `http_error`, `invalid_response`), compute `next_attempt_at`, decide give-up.
- `create-api4all-order`: on every outcome update the `submit_order` task (`attempts`, `last_attempt_at`, `last_error`, `next_attempt_at`, `status` → `completed` / `pending` / `failed`); treat a `messages[].error` body with `orderstatus: "Failed"` as a rejection with its text; widen `findExistingApi4AllOrder` from today only to order date → today; on first failure and on give-up insert `notifications` for super admins and write `audit_logs`; on give-up set `order_items.fulfillment_status = 'failed'`.
- `poll-order-status` (full scan only): select due `submit_order` tasks (`status = 'pending'`, `next_attempt_at <= now()`, order `paid`, item without `api4all_order_id`), group by order and call `create-api4all-order` with `{ order_id, only_pending: true }` using the service-role key. The existing schedule (job 1, every 15 min) is unchanged.
- `payments-webhook`: unchanged call, now backed by the task.
- `CheckoutPaymentPage.tsx`: check `{ error }` from `functions.invoke` instead of relying on `catch`; fix the misleading comment.
- `AdminOrderStatusPage.tsx`, `AdminOrderDetailPage.tsx`: load the `submit_order` task per line; show reason, attempts, next retry; add the "Send to supplier now" action (creates the task if missing, then invokes `create-api4all-order`). Staff read access comes from the existing `fulfillment_tasks` staff policies.
- Update AGENTS.md (report submission rule) and the fulfillment-workflow memory once built.

## Optional ideas

- Show customers "Waiting for supplier" instead of plain "Paid" on their order page while a line is unsent.
- Email staff as well as the bell alert, once the email domain is set up.
