# LegalAI audit report

**Date:** 2026-12-06
**Workspace:** LegalAI
**Branch:** `codex/legalai-audit-overhaul`
**Checkpoint:** `codex/gyro-audit-backup-2026-12-06`

## Scope and execution boundary

The request was applied to the LegalAI workspace selected by the user. The review covered the Next.js web app, FastAPI API, auth and tenant boundaries, document uploads, legal research and AI flows, dependency manifests, and the Android WebView and Electron wrapper sources. Tests used synthetic accounts and SQLite fixtures with AI keys disabled. No production account, service, database, external payment, deployment, release, or migration was used.

The context files in `audit-context/` preserve the pre-remediation source map. Their implementation notes describe the baseline and should be read alongside this report for current outcomes.

## Security findings and fixes

| Severity | Finding | Impact | Change |
| --- | --- | --- | --- |
| High | Public registration accepted the ADMIN role | A caller could self-provision an account with administrator permissions. | Registration now accepts LAWYER and CLIENT only. Administrator provisioning remains a trusted operation. |
| High | Production accepted weak/default JWT signing secrets | A known or guessable secret could let an attacker forge sessions. | Startup rejects development/default and under-length JWT secrets in production. |
| Medium | Login return paths were not constrained | A crafted login link could redirect a user to an external site. | Return paths are validated as same-origin application paths and authentication routes are excluded. |
| Medium | Upload and proxied request bodies could be read without an effective streaming cap | Large requests could consume excessive memory. | Upload reads and proxy forwarding are bounded; the proxy streams requests and ordinary responses. |
| Medium | Chat deletion lacked authentication and owner scoping | Anyone who knew a session UUID could delete another user's chat and messages. | Both delete aliases require an active user; database reads and deletes are scoped to that user's session. Unknown or locally stored client-only chats remain an idempotent no-op. |
| Hardening | Browser bearer tokens were stored in script-readable storage | An XSS could read a reusable session token; no XSS entry point was confirmed in this review. | The web client now relies on the HttpOnly session cookie through the same-origin API proxy and clears legacy script-readable token state. |
| Supply chain | Web dependency tree had 17 reported vulnerabilities | The original audit reported 2 critical, 6 high, and 9 moderate findings. | Next.js and its config were updated to 16.5.0; the lockfile was remediated without force-upgrading. Fresh npm audit reports 0 vulnerabilities. |
| Supply chain | Python test tooling included vulnerable versions | Initial environment audit identified vulnerable pip and pytest versions. | Test dependency ranges were updated; local pip/pytest tooling was upgraded. Fresh pip-audit reports no known vulnerabilities in the environment. |

Severity labels are source-based triage for this local review, not a CVSS assessment. The original dependency counts reflect the scanner's reported severities.

The chat-delete finding was reproduced before the fix: an unauthenticated DELETE returned 200 and deleted the persisted session and messages. The regression test now verifies unauthenticated denial, non-owner no-op behavior, and owner deletion. See `services/api/tests/test_chats.py`.

## Product and interface changes

- Login and registration use a responsive, navigation-free LegalAI access screen, with the legal review warning kept visible.
- Login renders the form without a transient loading placeholder; the production mobile trace measured CLS 0.00.
- Legal research copy identifies local references, links official portals, and marks citation checks for manual confirmation. It does not describe local summary data as a live court registry result.
- Removed stale Gyro support details and directs users to their workspace administrator.
- Replaced the framed logo with a bare serif “L” across the web auth and sidebar, browser icon, Android launcher icons, and Electron icon/titlebar.
- Updated README capability and administrator-provisioning descriptions.

Screenshots: [baseline login](baseline-login.png), [final desktop login](final-login-desktop.png), [final mobile login](final-login-mobile.png).

## Verification results

| Check | Result |
| --- | --- |
| API test suite (`pytest -q -o addopts=''`, AI keys blank) | 106 passed, 12 dependency/deprecation warnings |
| Web test suite (`vitest run`) | 173 passed across 20 files |
| TypeScript (`tsc --noEmit`) | Passed |
| ESLint | 0 errors, 55 warnings remain |
| npm audit | 0 vulnerabilities |
| pip-audit (`services/api/.venv/Lib/site-packages`) | No known vulnerabilities; local `legalai-api` is skipped because it is not published on PyPI |
| Next.js production build | Passed with Next.js 16.5.0; routes generated successfully |
| API proxy body-boundary check | On the production build, a 12 MiB POST reached a local dummy upstream intact; a 26 MiB POST returned 413. The Next.js `proxy.ts` matcher excludes `/api`, so its default Proxy buffering limit does not truncate this API route. |
| Browser login smoke check on the production build | No console errors; no `/api/auth/me` request; mobile document width matched the 390 px viewport |
| Lighthouse mobile | Accessibility 100, Best Practices 100, SEO 100, Agentic Browsing 100; 49 passed, 0 failed |
| Lighthouse desktop | Accessibility 100, Best Practices 100, SEO 100, Agentic Browsing 100; 51 passed, 0 failed |
| Mobile performance trace | LCP 864 ms and CLS 0.00 at 4× CPU slowdown and Fast 3G; previous same-condition trace was 1,557 ms and CLS 0.00. No CrUX field data was available. |
| Android APK / Windows installer | Not built; see environment limits below |

The 55 lint warnings are not presented as a clean lint run. Remaining warnings include unused values and React hook/purity rules in existing screens and components.

## Environment limits and remaining risks

- The Android directory contains Java WebView sources and assets but no Gradle project or wrapper. Java, Gradle, and adb are not available on PATH, so no APK path exists.
- The Electron desktop directory has no `node_modules` or `site.json`; it needs deployment-specific configuration before packaging. No Windows installer path exists.
- The connected tools did not expose a managed Codex Security scan MCP. Security findings were reviewed against source and validated with local tests; this report is not a hosted scanner result.
- Tests exercise SQLite and synthetic data. Production PostgreSQL, deployment headers/origins, secret rotation, storage, backups, and provider settings were not exercised.
- Legal research uses local reference data and external official portals; freshness and completeness are not guaranteed. Users must verify citations against the linked source documents.
- Uploaded legal text may be sent to the configured AI provider. Provider retention, region, and contractual settings depend on deployment configuration and were not verified here.
- File storage and database updates span separate systems. Cleanup after partial failures, malware scanning, OCR, and production object storage were not validated.
- Public legal-research endpoints have no user identity dependency in the current API. Their intended public access and deployment-level rate/cost limits should be confirmed by the deployment owner.

## Tools and methods used

- Repository mapping and source tracing for auth/RBAC, document ownership, uploads, chat deletion, AI, and legal research.
- Applicable UI/UX Pro Max and Superpowers workflows; Trail of Bits context-building and false-positive verification for the chat ownership finding.
- Chrome DevTools for Lighthouse, mobile performance traces, console/network inspection, and desktop/mobile visual review.
- Context7 for current Next.js Proxy documentation; the 16.5.0 page was not indexed, so the upload-boundary conclusion was confirmed against the built app with local runtime requests.
- Pytest, Vitest, TypeScript, ESLint, npm audit, pip-audit, and the Next.js production builder.
- Supabase, Expo, and shadcn were not used because this project uses SQLAlchemy/PostgreSQL, a Java WebView wrapper, and no shadcn dependency.

## Main changed areas

- API: `services/api/app/api/chats.py`, `documents.py`, `core/config.py`, `schemas/auth.py`, legal research services/connectors, `qa_service.py`, their tests, and `pyproject.toml`.
- Web: auth pages and shell, API proxy/client/auth context, route protection, legal research/help copy, analysis/chat interface, translations, styles, tests, and browser icon.
- Project files: `README.md`, `apps/web/package.json`, `apps/web/package-lock.json`, `audit-artifacts/`, and `audit-context/`.

## GitHub handoff and release boundary

- The audit and branding changes are committed and pushed to [`codex/legalai-audit-overhaul`](https://github.com/ravindrameena18/LegalAI/tree/codex/legalai-audit-overhaul). The local `main` branch was not pushed or changed.
- No production deployment, app release, or database migration was run. The repository's app release workflow runs from `main`; merging this branch will trigger the public Android/Windows release workflow, so that step remains subject to the user's earlier approval requirement.
