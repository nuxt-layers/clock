# Machine-assisted development instructions

Retrieve and apply the current accepted architecture instructions, development protocol and applicable accepted decisions and standards (entries *Architecture instructions*, *Development protocol* and the decision rows in [RESOURCES.md](RESOURCES.md)). Use the approved conceptual design and this repository's [CONTRACT.md](CONTRACT.md) to establish ownership, scope and interfaces. Consume other artefacts only through their published public contracts.

Work within the authorised scope; preserve unrelated work and report evidence, limitations and material decisions in the owning pull request. Do not execute tests or builds, merge protected branches, or change accepted architecture without explicit authorisation. Do not invent missing contracts or claim unverified functionality. Keep repository-specific instructions limited to genuine local requirements.

## Repository-specific requirements

Clock owns temporal semantics, not time synchronisation, assurance, scheduling, persistence, IAM or business deadlines. Keep the TypeScript core independent of Nuxt and runtime dependencies; isolate optional server, error, resource and presentation integration. Preserve strict canonical values, explicit zone and disambiguation rules, bounded synchronous operations and per-instance providers. Never substitute unverified time for a required provider.

Use the Clock conceptual design entry in RESOURCES.md. Keep CONTRACT.md and declarations consistent; distinguish existing revision 1.3 from approved behaviour still requiring implementation. Verify public signatures, deterministic semantics, failure handling, tenant isolation, protected diagnostics and independent core and Nuxt consumption against the contract. Do not add a provider dependency to resolve a host composition gap.
