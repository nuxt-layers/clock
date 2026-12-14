---
topic: clock.diagnostics.overview
contexts: [clock.diagnostics.overview]
audience: developers and operators with access to the Clock diagnostic workspace
access: protected
locale: en-GB
contract: "1.3"
---

# Overview

**Server UTC** is the server's current reading in Coordinated Universal Time. Its badge shows whether the reading is current, stale or unavailable. A stale reading is an old value kept only for reference: it is never presented as the current time.

If the server cannot be read, the badge shows **unavailable** and no time is shown. If you do not have access, the workspace says so and shows no server values.

**Selected time zone** converts that same reading into the time zone chosen under Preferences.

**Browser comparison** shows your device's own clock and the difference from the server. The difference includes the time the request took, so it is not a measure of synchronisation, and your device's clock is never used in place of the server's.
