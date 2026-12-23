# Clock

*Developed with AI assistance under the Nuxt Layers development protocol (the *Development protocol* entry in [RESOURCES.md](RESOURCES.md)).*

Clock gives dates, times, instants, durations, intervals and time zones one explicit, deterministic meaning across server and browser code. It is a framework-independent TypeScript core with optional Nuxt integration.

## Capabilities

- Canonical temporal values with strict parsing and validation.
- Protocol interchange formats, calendar arithmetic and calendar periods.
- Time-zone and daylight-saving resolution, locale-aware formatting and rule provenance.
- An injectable clock for deterministic use and testing.
- Optional Nuxt composables, setting declarations, help, interface messages and a protected diagnostics workspace.

Clock does not synchronise or certify time, schedule work, apply business deadlines, store preferences or make access decisions.

## Status

A development implementation of the portable core, the Nuxt layer and the diagnostics workspace exists. It has not been independently accepted or released, and it differs from the contract in the ways listed at the top of [CONTRACT.md](CONTRACT.md).

## Requirements and integration

The portable core (`@nuxt-layers/clock/core`) needs a supported runtime and nothing else. Nuxt hosts extend `@nuxt-layers/clock`; Error Normalisation, UI and Theme Manager are needed only for the features that use them, and Configuration only for governed settings. The host supplies preferences and, for authoritative time, a trusted provider and separate assurance.

[CONTRACT.md](CONTRACT.md) is the integration reference: installation, settings, ports, operations, permissions, screens, errors and how to build against substitutes. Declarations are in [capability.json](capability.json) and [infrastructure-requirements.json](infrastructure-requirements.json); toolchain versions are in [toolchain.json](toolchain.json).

## More

[CONTRIBUTING.md](CONTRIBUTING.md) · [AGENTS.md](AGENTS.md) · [RESOURCES.md](RESOURCES.md) · [CHANGELOG.md](CHANGELOG.md) · [LICENSE](LICENSE)
