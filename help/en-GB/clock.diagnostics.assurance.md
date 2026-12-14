---
topic: clock.diagnostics.assurance
contexts: [clock.diagnostics.assurance]
audience: developers and operators with access to the Clock diagnostic workspace
access: protected
locale: en-GB
contract: "1.3"
---

# Assurance

Clock reports the time it is given; it does not check that the time is correct. The reading here is therefore always marked **not verified**, even when the server's clock is synchronised. Its source is either the **system clock** of the server or a **host provider** your host supplies.

Whether the server's time can be trusted is decided by your infrastructure, which approves and monitors the time source. If your host shows an infrastructure panel here, that panel is the evidence. Operations that need trusted time check that evidence themselves and refuse to proceed without it.

**Runtime provenance** lists the versions the server runtime reports for its engine, ICU and time-zone rules. A newer rules release can change how future local times convert, so record these versions with any calculation you may need to explain later.
