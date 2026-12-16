# Clock

A framework-independent TypeScript temporal semantics service with optional Nuxt integration. Clock provides canonical dates, times, instants, durations and intervals; strict parsing, protocol interchange, calendar arithmetic, time-zone resolution and locale-aware formatting. An injectable clock supports deterministic use and testing.

Clock does not own UTC synchronisation or assurance, business deadlines, scheduling, preferences, persistence or IAM. The host supplies effective preferences and, where required, trusted time and independent assurance. An optional protected diagnostic workspace uses UI and Theme Manager.

Start with the [public contract](CONTRACT.md) for installation, portable and Nuxt entry points, dependencies, supported operations and implementation status. The [capability declaration](capability.json), [infrastructure requirements](infrastructure-requirements.json) and [toolchain](toolchain.json) describe the repository's integration requirements.

See [Contributing](CONTRIBUTING.md), [agent instructions](AGENTS.md), [changelog](CHANGELOG.md) and [resources](RESOURCES.md) for development and governing references.
