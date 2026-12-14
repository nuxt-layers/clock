---
topic: clock.diagnostics.preferences
contexts: [clock.diagnostics.preferences]
audience: developers and operators with access to the Clock diagnostic workspace
access: protected
locale: en-GB
contract: "1.2"
---

# Preferences

These fields start with the presentation values your host supplies, or Clock's defaults if it supplies none. Changing them previews the effect only; they are not saved. Use **Reset to server values** to return to the host's values.

- **Locale** is a language tag such as `en-GB`.
- **Time zone** must be an exact IANA name such as `Europe/London`. Search narrows the list.
- **Hour cycle** chooses 12- or 24-hour display.
- **Patterns** use Clock's fixed tokens, for example `dd/MM/yyyy` or `h:mm a`. A pattern that leaves out fields is for display only and cannot be read back exactly.

To change saved preferences, use your application's settings, not this workspace.
