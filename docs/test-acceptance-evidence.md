# Clock executable acceptance evidence

Companion to [test-specification.md](test-specification.md). This is an execution checklist and evidence inventory, not an alternative requirements source or a claim of passed tests.

## Execution

Use the accepted toolchain and genuine locks. Run from the repository root after authorised dependency installation. Existing quality workflow runs the normal Vitest, typecheck, minimal host and browser checks. Dedicated commands: `pnpm test:unit`, `pnpm test:contract`, `pnpm test:types`, `pnpm test:architecture`, `pnpm test:security`, `pnpm test:nuxt`, `pnpm test:browser`, `pnpm test:consumer`, `pnpm test:performance`, `pnpm test:traceability`. Install compatible Playwright browser binaries before browser execution. `pnpm test:all` sequences applicable automated commands, stopping on failure. Consumer verification performs package-manager operations in a disposable outside-workspace directory. Performance runs separately on the specified reference runner, not in the ordinary test suite.

Record revision, actual runtime and dependency versions, genuine lockfile, per-case outputs and environment. `test:traceability` creates a planned evidence inventory only; it cannot establish passed cases. Preserve raw Vitest/Playwright/benchmark outputs. Record failed, blocked and unassessed cases explicitly. Coverage collection requires a compatible approved coverage provider; the current repository does not declare one. Do not install unapproved dependencies or infer statement/branch/function coverage from passing tests. Until source-mapped TS/Vue coverage and thresholds are demonstrated, coverage acceptance remains outstanding.

## Required manual and additional evidence

| IDs | Evidence to record | Status |
|---|---|---|
| CLK-045/054 | Verify protected help delivery, public client bundle exclusion, no private data and applicable ASVS controls in supported composition | Not assessed |
| CLK-060 | Desktop/tablet/mobile, light/dark, zoom/reflow, visible focus, keyboard traversal, accessible names, screen-reader announcements, contrast, touch, error association, locale and owner visual review; record actual tools, findings and fixes | Not assessed |
| CLK-061/062 | Compiled package and type consumption, genuine frozen lock, compatible Nuxt modes and rule/locale parity; independent consumer command provides initial runtime checks | Not assessed |
| CLK-064/065/066 | Reference-runner metrics, complete max-length input class inventory, diagnostic timing per status excluding port time, formatter LRU eviction and cache key review; benchmark and existing cache test provide partial automated evidence | Not assessed |
| CLK-067 | Dependency/schema/lockfile review, approved toolchain alignment, fixture-only exposure, no external business responsibilities | Not assessed |
| CLK-068 | Later integrated host with real Infrastructure UTC assurance, IAM and Configuration/Profile. External G4, not a Clock-local test | Deferred |

## Known scope limitations

The tests are prepared against the approved target; current code may fail. The development structural protected binding is not proof of reusable application-composition authority. The current package does not publish compiled core exports. The suite must not mask either discrepancy. Additional subcases and evidence remain necessary for independently overlapping HTTP requests with distinct providers, invalid-startup failure, cross-context late response, remaining presentation interactions, source-mapped coverage and complete benchmark input classes. The structural concurrency fixture runs inside one Nitro request and is not a substitute for independent HTTP request isolation. Set CLOCK_REFERENCE_BENCHMARK=1 when executing the real-request suite on the reference runner to enforce the diagnostic status-path timing assertions. No test results are asserted by this change.

No operational host deployment, real UTC provisioning, IAM decision implementation or external domain business rules are included.
