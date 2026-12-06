# LegalAI API Context Dossier

This dossier records the pre-remediation API/data-flow baseline used for vulnerability triage. Current behavior may differ; see [the audit report](../audit-artifacts/AUDIT-REPORT.md) for verified changes and remaining questions. It records trust boundaries and dependencies; it does not classify or rate findings.

## System map

```text
Web / desktop shell / Android WebView
            |
            v
       FastAPI app
   CORS + request middleware
            |
    auth dependencies + RBAC
            |
  API routers and domain services
       /      |       \
      v       v        v
PostgreSQL  local file  AI provider / legal-source
            storage     connectors (configured or local)
```

The app is assembled in `services/api/app/main.py`: logging is configured, a FastAPI instance is created, credentialed CORS is configured from `Settings.allowed_origins`, request/security-header middleware is installed, and routers are mounted at `/api` plus the auth alias `/auth` (`main.py:L21-L23`, `L38-L45`, `L48-L70`, `L73-L83`). The app-level database startup hook attempts `Base.metadata.create_all()` and logs a warning if that step raises (`main.py:L26-L35`). Alembic has a separate environment and a four-revision chain (`services/api/alembic/env.py:L9-L33`; `versions/0001_initial_schema.py` through `0004_comparisons_table.py`). The repository code does not show which mechanism is used by each deployment.

`get_db` creates one request session and closes it in `finally` (`services/api/app/database/dependencies.py:L8-L13`). The SQLAlchemy engine and session factory are module-level and use the cached settings URL (`services/api/app/database/session.py:L1-L7`). Route and service functions perform their own commits and rollbacks; see the flow records below.

## Identity and authorization path

Protected route dependencies choose a bearer token or `legalai_session` cookie, decode the JWT, resolve the subject to a database `User`, reject inactive users, then apply either role or permission checks using the loaded database role (`services/api/app/security/dependencies.py:L13-L27`, `L30-L75`, `L78-L105`). Cookie and bearer token issuance and registration/login flows are mapped in [auth and RBAC context](functions/auth-rbac.md). That record notes the concrete `RegisterRequest` role validation and tracks callers and tests.

Authentication and permission checks are distinct from resource ownership checks. Document endpoints use permission dependencies and then call `verify_document_ownership` or `get_user_documents` in the data path (`services/api/app/api/documents.py:L183-L220`; `services/api/app/services/document_access.py:L10-L56`). The full resource relationships and endpoint-specific identity dependencies are recorded in [data-flow context](functions/data-flows.md).

## Data model and persistence relationships

The primary records in `services/api/app/database/models.py` connect `User` to `Role` and owned `Document` rows (`L16-L47`). Documents own versions, pages, chunks, and analyses; analyses own clauses, risks, findings, and reports (`L48-L111`). Chat sessions reference a user and optional document version, messages reference a session (`L144-L160`). Comparisons reference a user and two document rows (`L191-L205`). Audit logs record actor/resource identifiers and JSON metadata (`L181-L188`). Notifications reference a user (`L172-L179`).

The document-ingestion path reads the upload bytes, validates type/size/signatures, extracts text, writes a storage object, then persists document/version/page/chunk rows (`services/api/app/api/documents.py:L47-L180`). Unlock, retrieval, download, deletion, Q&A, analysis, comparison, report, chat deletion, and legal-research paths are followed in [data-flow context](functions/data-flows.md). The audit log service and metadata sanitation details are in [auth and RBAC context](functions/auth-rbac.md).

## External boundaries

- **Browser/session:** API identity can arrive as an HTTP header or cookie. The web/API integration and its proxy behavior are not fully described by the API scope here; see the open questions.
- **Uploaded content:** request-controlled file bytes and metadata pass through validation/extraction and are stored with extracted page text/chunks. The upload and unlock function records trace their concrete steps.
- **AI provider:** analysis, Q&A, and some comparisons send extracted text and/or user questions to the configured `AIProvider` abstraction. Provider implementation, configuration state, and fallback behavior are described in the data-flow record.
- **Legal research:** route signatures accept queries without a current-user or database dependency (`services/api/app/api/legal_research.py:L18-L88`); connector paths and local registry behavior are only partly traced in this pass.
- **Persistence and operations:** source defines PostgreSQL/Redis settings, local storage selection, and Alembic migration files. Deployment values, remote storage, backup/restore behavior, and provider-side retention are not established by the inspected code.

## Invariants established in the source

- Authenticated identity is resolved from a JWT subject to a current database row; role/permission checks use that row's role relationship (`security/dependencies.py:L30-L105`).
- Document ownership is represented by `Document.owner_id`; the access service applies owner/admin filtering (`database/models.py:L34-L47`; `services/document_access.py:L10-L56`).
- Extracted pages and chunks attach to a document version; analyses also reference a version, and derived clause/risk/finding/report rows attach to an analysis (`database/models.py:L56-L141`, `L162-L169`).
- The upload route associates the new document and storage key with the authenticated user's ID, then commits extracted page/chunk rows (`api/documents.py:L75-L152`).
- The tests use SQLite fixtures and override `get_db`; the auth/RBAC dossier details what those tests exercise and what database/runtime paths remain outside that test boundary (`services/api/tests/conftest.py:L14-L56`; `functions/auth-rbac.md`).

## Open questions carried into triage

1. Which schema lifecycle does each deployment use: lifespan `create_all`, Alembic migrations, or a separate release step? Both code paths exist, but the deployment contract is not in the examined API source (`main.py:L26-L35`; `alembic/env.py:L16-L33`).
2. What web route forwards browser requests to FastAPI, and how are cookies, forwarded headers, CSRF expectations, and request size limits handled end-to-end? The API receives credentialed CORS requests, while the frontend client/proxy contract was not fully traced in this API context pass.
3. Which storage and AI provider implementations are used in deployment, and what retention/region guarantees apply to uploaded files and submitted document text? Source adapters/config boundaries do not establish those operational settings.
4. Are public legal-research endpoints intended to be unauthenticated, and what are their rate/cost limits? The current route signatures have no identity dependency (`api/legal_research.py:L18-L88`).
5. How are local-storage artifacts reconciled when database work fails or deletion partially succeeds? Storage writes and SQL commits are separate operations in the document routes; the flow record identifies the relevant paths.
6. Full per-function context remains to be built for legal-source connectors, provider internals, every helper branch, and the migration constraint history; these are explicitly listed in `functions/data-flows.md`.

## Supporting records

- [Authentication, RBAC, and rate limiting](functions/auth-rbac.md)
- [Document, analysis, Q&A, comparison, report, chat, and research flows](functions/data-flows.md)
