# Hide unnecessary same-day registry refreshes

## Change
The company profile currently always displays “Request fresh data →” beside the last registry refresh date.

Hide this button when the saved refresh date falls on today’s calendar date in the visitor’s local time. Keep “Last registry refresh” and its date visible.

Show the button for earlier dates, or when the saved date is missing or invalid. Leave the existing refresh action, automatic data updates, and paid reports unchanged.

## Technical details
- Add a small, testable same-calendar-day date check and use it to conditionally display the button on the company profile.
- Compare year, month, and day rather than using a rolling 24-hour interval.
- Do not change registry requests or saved-data expiry rules.

## Verification
- Test today, yesterday, a calendar-day boundary, and missing or invalid dates.
- Check the running company profile with a same-day date and an older date, confirming the date remains visible and the button appears only when appropriate.
- Confirm the latest build check passes.
