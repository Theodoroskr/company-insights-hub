# Fix card orders so payment and delivery are connected

## Confirmed problem
- The checkout card form only checks the typed card fields in the browser. It does not call Stripe or `create-payment-intent`.
- Every new order is saved as `pending`, and card orders deliberately skip UK report fulfilment, API4ALL submission and AML screening.
- The signed Stripe webhook can fulfil an order after `payment_intent.succeeded`, but no card order reaches it because no payment intent is created.
- Customers are still sent to a success page promising delivery, and credit bundles can be granted before card payment is confirmed.

## Implementation
1. **Enable real card payments in test mode**
   - Use Lovable Payments with Stripe; enabling it requires your approval.
   - Keep the existing wallet and approved monthly-invoice payment paths unchanged.
2. **Replace the simulated card form**
   - Remove the raw card-number, expiry and CVC fields from the app.
   - Create the pending order first, then start a Stripe-hosted/Payment Element checkout for that exact order and server-calculated total.
   - Store the Stripe payment reference on the order and never treat a browser redirect alone as proof of payment.
3. **Make the webhook the only card-payment settlement point**
   - Verify Stripe signatures and handle successful, failed and cancelled payments idempotently.
   - On confirmed payment, mark the order paid once, then start UK fulfilment, API4ALL submission and AML screening.
   - Move credit-bundle grants into the confirmed-payment path so credit is never issued before payment.
   - Record failures for staff review without promising delivery.
4. **Correct the customer-facing result**
   - Show “Payment confirmed” and delivery estimates only after confirmed payment.
   - If confirmation is still pending, say the order is awaiting payment confirmation and do not claim a report is coming or credit was added.
   - If payment fails, keep the order unpaid and offer a safe retry.
5. **Handle existing affected orders safely**
   - Do not auto-deliver old pending card orders: no payment was verified.
   - List them for staff review so they can be cancelled or given a new real payment link.

## Verification
- Test a successful card payment in Stripe test mode and confirm the webhook pays the order and starts each purchased fulfilment type.
- Test failed/cancelled payment, duplicate webhook delivery and page refresh; none may release reports or credit incorrectly.
- Test credit bundles separately to confirm credit appears only after payment.
- Recheck wallet and approved-invoice checkout to ensure they still work.
- Check the confirmation, admin order and customer order pages in the browser.

## Technical notes
- Reuse `orders.stripe_payment_intent_id` and the existing `create-payment-intent` / `stripe-webhook` functions where compatible with Lovable Payments; no schema change is expected.
- Keep all payment secrets server-side and keep fulfilment authorization server-side.
- Do not weaken migration 0004’s server-enforced pending status or restore client-supplied paid status.
