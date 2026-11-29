# Sort My Orders by date, newest first

## Cause
On the My Orders page, the list is re-sorted by order number as text after loading, which overrides the newest-first order from the server. Order numbers don't follow date order, so dates appear mixed.

## Change
- Sort orders by order date (newest first by default).
- Make the Date column header the clickable sort toggle (newest ↔ oldest) with the arrow icon; Order number header becomes plain text.
- Orders with equal dates fall back to order number.

## Technical details
- `src/pages/account/AccountOrdersPage.tsx`: in `sorted` useMemo compare `new Date(created_at).getTime()`, tie-break on `order_ref`; move the sort button from `key === 'ref'` to the date column key.
- Check in the browser at /account/orders that the first row has the latest date.
