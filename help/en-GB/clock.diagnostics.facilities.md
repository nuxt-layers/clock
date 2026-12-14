---
topic: clock.diagnostics.facilities
contexts: [clock.diagnostics.facilities]
audience: developers and operators with access to the Clock diagnostic workspace
access: protected
locale: en-GB
contract: "1.2"
---

# Verification facilities

These tools run entirely in your browser and change nothing.

- **Daylight-saving transitions.** When clocks go back, a local time can happen twice; when they go forward, it can be skipped. Clock refuses both by default. Choose *earlier* or *later* to pick an occurrence, or *compatible* to take the earlier occurrence and move a skipped time forward.
- **Calendar and elapsed arithmetic.** Calendar units (days, weeks, months, years) follow the calendar, so one month after 31 January is the end of February. Elapsed units count exact time, so a day across a clock change can be 23 or 25 hours.
- **Protocol interchange.** Reads and writes the timestamp formats used by web, email, token and certificate standards. Some formats cannot hold fractions of a second, so those are dropped.
- **Provider failure and recovery.** Simulates a time source that stops working. Reading the current time then fails with an error instead of falling back to another clock, while conversions that do not need the current time keep working.
