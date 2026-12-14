---
topic: clock.diagnostics
contexts: [clock.diagnostics]
audience: developers and operators with access to the Clock diagnostic workspace
access: protected
locale: en-GB
contract: "1.3"
---

# Clock diagnostics

The Clock diagnostic workspace shows what the server's clock reports, lets you preview how dates and times will be presented, including calendars and week starts, and lets you check Clock's date and time rules. Nothing you do here changes a setting or a time source.

- **Overview** compares the server's current reading with your browser's.
- **Preferences** previews locale, time zone, hour cycle and patterns.
- **Assurance** explains where the reading came from and why it is not verified.
- **Verification facilities** demonstrate daylight saving, arithmetic, durations, intervals and periods, protocol formats and time-source failure.

Opening this workspace needs the `clock.diagnostics.read` permission, which your host's authorisation decides. Without it the workspace shows that you have no access and no server values. Values refresh every few seconds; use **Refresh server sample** to read the server clock again at once.
