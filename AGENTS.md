# Machine-assisted development instructions

Retrieve and apply the current accepted architecture instructions, development protocol and applicable accepted decisions and standards (entries *Architecture instructions*, *Development protocol* and the decision rows in [RESOURCES.md](RESOURCES.md)). Use the approved conceptual design and this repository's [CONTRACT.md](CONTRACT.md) to establish ownership, scope and interfaces. Consume other artefacts only through their published public contracts.

Work within the authorised scope; preserve unrelated work and report evidence, limitations and material decisions in the owning pull request. Do not execute tests or builds, merge protected branches, or change accepted architecture without explicit authorisation. Do not invent missing contracts or claim unverified functionality. Keep repository-specific instructions limited to genuine local requirements.

## Repository-specific requirements

### Purpose and boundaries

`@nuxt-layers/clock` is a Foundation capability. It owns temporal semantics, not time synchronisation, assurance, scheduling, persistence, IAM or business deadlines. Its conceptual design is the *Clock conceptual design* entry in [RESOURCES.md](RESOURCES.md).

### Contract obligations

- [CONTRACT.md](CONTRACT.md) is the single source of the public surface. Change it in the same pull request as any public change, with [capability.json](capability.json), [infrastructure-requirements.json](infrastructure-requirements.json), [README.md](README.md), [RESOURCES.md](RESOURCES.md) and [CHANGELOG.md](CHANGELOG.md) where affected.
- The conceptual design and the contract are canonical: build from them, never from existing source code. Keep the source resources they name (`i18n/`, `help/`, `settings/declarations.json`).
- Do not describe unimplemented behaviour as implemented or released. Remove the contract's and manifest's target status only on accepted implementation.
- A change to ownership, permissions, semantics or dependencies beyond the conceptual design is made in the design first.

### Implementation rules

- The TypeScript core has no Nuxt, Vue, HTTP or runtime dependency; keep server, error, resource and presentation integration separate from it.
- Preserve strict canonical values, explicit zone and disambiguation rules, bounded synchronous operations and per-instance providers. Never substitute unverified time for a required provider.
- Do not add a provider dependency to resolve a host composition gap.

### Conventions and verification

Use British English and follow ADR-0010 for documents. Toolchain versions come from [toolchain.json](toolchain.json); change them only through authorised toolchain synchronisation, together with the lockfiles. Verification follows *Contract conformance and substitutes* in the contract and [docs/test-specification.md](docs/test-specification.md): public signatures, deterministic semantics, failure handling, tenant isolation, protected diagnostics and independent core and Nuxt consumption. CI or the owner executes tests and builds.
