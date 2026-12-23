# Resources

The external documents this repository relies on. Other documents name these entries instead of linking outside the repository (ADR-0010). *Normative* entries bind the implementation; *informative* entries do not.

## Normative architecture and shared resources

| Source | Reviewed revision | Application |
|---|---|---|
| [Architecture instructions](https://github.com/nuxt-layers/architecture/blob/c557688acce978b5c5b74dfb3c8e9817e4cc8a79/AGENTS.md) | `c557688acce978b5c5b74dfb3c8e9817e4cc8a79` | Authority and agent scope |
| [Development protocol](https://github.com/nuxt-layers/architecture/blob/c557688acce978b5c5b74dfb3c8e9817e4cc8a79/CONTRIBUTING.md) | `c557688acce978b5c5b74dfb3c8e9817e4cc8a79` | Acceptance gates and contribution process |
| [Clock conceptual design](https://github.com/nuxt-layers/architecture/blob/7102166e543a0a5e93e49f32566355cb4daf63a7/docs/services/clock/services-record.md) | `7102166e543a0a5e93e49f32566355cb4daf63a7` | Approved ownership, interfaces, semantics and acceptance |
| [Clock descriptor](https://github.com/nuxt-layers/architecture/blob/7102166e543a0a5e93e49f32566355cb4daf63a7/docs/services/clock/artefact.json) | `7102166e543a0a5e93e49f32566355cb4daf63a7` | Interface IDs and relationships |
| [Capability standard](https://github.com/nuxt-layers/architecture/blob/c557688acce978b5c5b74dfb3c8e9817e4cc8a79/docs/standards/capability-standard.md) | `c557688acce978b5c5b74dfb3c8e9817e4cc8a79` | Public contract and dependencies |
| [Engineering standard](https://github.com/nuxt-layers/architecture/blob/c557688acce978b5c5b74dfb3c8e9817e4cc8a79/docs/standards/engineering-standard.md) | `c557688acce978b5c5b74dfb3c8e9817e4cc8a79` | Engineering and verification |
| [ADR-0010](https://github.com/nuxt-layers/architecture/blob/c557688acce978b5c5b74dfb3c8e9817e4cc8a79/docs/decisions/ADR-0010-documentation-style.md) | `c557688acce978b5c5b74dfb3c8e9817e4cc8a79` | Documentation responsibilities |
| [ADR-0012](https://github.com/nuxt-layers/architecture/blob/c557688acce978b5c5b74dfb3c8e9817e4cc8a79/docs/decisions/ADR-0012-trivial-composition.md) | `c557688acce978b5c5b74dfb3c8e9817e4cc8a79` | Composition and public contracts |
| [ADR-0013](https://github.com/nuxt-layers/architecture/blob/c557688acce978b5c5b74dfb3c8e9817e4cc8a79/docs/decisions/ADR-0013-development-toolchain-baseline.md) | `c557688acce978b5c5b74dfb3c8e9817e4cc8a79` | Actual toolchain and synchronisation |
| [ADR-0023](https://github.com/nuxt-layers/architecture/blob/c557688acce978b5c5b74dfb3c8e9817e4cc8a79/docs/decisions/ADR-0023-pre-implementation-contracts-and-repository-declarations.md) | `c557688acce978b5c5b74dfb3c8e9817e4cc8a79` | Declaration schemas and target status |
| [Declaration schemas](https://github.com/nuxt-layers/architecture/tree/c557688acce978b5c5b74dfb3c8e9817e4cc8a79/schemas) | `c557688acce978b5c5b74dfb3c8e9817e4cc8a79` | Capability, infrastructure and toolchain shape |
| [Infrastructure contract](https://github.com/nuxt-layers/infrastructure/blob/b1930758332ebd8cdfda102c0ce9ac4182496ffb/CONTRACT.md) | `b1930758332ebd8cdfda102c0ce9ac4182496ffb` | Desktop UTC assurance, host-owned evidence |
| [Shared repository resources](https://github.com/nuxt-layers-test/development-tools/tree/7c6d160bf069d82a63b19903e1a210ab32dafced49ee3bd29082014108c8cd69/docs) | `7c6d160bf069d82a63b19903e1a210ab32dafced49ee3bd29082014108c8cd69` | Contribution and agent instructions, Git, editor and Node configuration, provisioning and synchronisation |
| [Development Tools catalogue](https://github.com/nuxt-layers-test/development-tools/blob/7c6d160bf069d82a63b19903e1a210ab32dafced49ee3bd29082014108c8cd69/toolchain-catalogue.json) | `7c6d160bf069d82a63b19903e1a210ab32dafced49ee3bd29082014108c8cd69` | Toolchain catalogue; toolchain.json records the snapshot this repository uses |

## Provider contracts

Informative snapshots reviewed for the contract. Each provider's current published contract governs.

| Entry | Use | Reviewed reference |
|---|---|---|
| Error Normalisation | Error catalogue and public projection | [CONTRACT.md](https://github.com/nuxt-layers/error-normalisation/blob/0f9b3c3eb33f63113232e470ea3c896a07037191/CONTRACT.md) |
| Configuration | Optional governed settings | [CONTRACT.md](https://github.com/nuxt-layers/configuration/blob/501c3296bedc7a784b56e4677bb42b147a13d861/CONTRACT.md) |
| UI | Optional diagnostics components | [CONTRACT.md](https://github.com/nuxt-layers/ui/blob/026bf19005e86bcf1496d7839c16570713aee17c/CONTRACT.md) |
| Theme Manager | Optional diagnostics theme | [CONTRACT.md](https://github.com/nuxt-layers/theme-manager/blob/0decbacb1c8566ab4e1f9d0b784a27bf4c47115e/CONTRACT.md) |

## Technical standards

Normative.

The Clock conceptual design's governing standards and external references apply in full. Its normative reference set includes RFC 3339, RFC 9557, RFC 9110, RFC 5322, RFC 7519, RFC 5280, ISO 8601-1/-2, ECMA-262 Temporal, ECMA-402, IANA tzdb, BCP 47, Unicode CLDR, WHATWG HTML and WCAG 2.2. Use the authoritative links and editions in the pinned architecture resource register, not independent local copies.
