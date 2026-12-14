---
topic: clock.diagnostics.preferences
contexts: [clock.diagnostics.preferences]
audience: developers and operators with access to the Clock diagnostic workspace
access: protected
locale: en-GB
contract: "1.3"
---

# Preferences

These fields start with the presentation values your host supplies, or Clock's defaults if it supplies none. Changing them previews the effect only; they are not saved. Use **Reset to server values** to return to the host's values.

- **Locale** is a language tag such as `en-GB`. If the runtime cannot present that locale, Clock uses the nearest one it supports, then `en-GB`.
- **Time zone** must be an exact IANA name such as `Europe/London`. Search narrows the list.
- **Hour cycle** chooses 12- or 24-hour display.
- **First day of the week** sets where weeks start for periods. It does not change ISO week numbers, which always start on Monday.
- **Calendar** chooses the calendar used for display only, such as Buddhist or Japanese. Values are always stored and exchanged in the ISO calendar.
- **Zone description** shows the zone's current offset and names, and **next transition** shows when its offset next changes. A zone with no further changes shows none.
- **Patterns** use Clock's fixed tokens, for example `dd/MM/yyyy` or `h:mm a`. A pattern that leaves out fields is for display only and cannot be read back exactly.

To change saved preferences, use your application's settings, not this workspace.
