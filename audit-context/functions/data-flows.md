# LegalAI API Data Flow Context

Scope: document ingestion and storage, ownership checks, analysis and document Q&A, comparison, reports, chat deletion, and legal research. This is the pre-remediation behavior map; lines refer to the baseline checkout and may have shifted. Current outcomes are recorded in [the audit report](../../audit-artifacts/AUDIT-REPORT.md). It does not rate or classify security findings.

## System boundary and persistence

- `services/api/app/main.py` constructs the FastAPI app, attempts `Base.metadata.create_all()` in lifespan, configures CORS and response headers, and mounts the API routers (`L27-L34`, `L38-L52`, `L73-L83`). The core routers are mounted under `/api`; auth is also mounted at `/auth` (`L75-L83`).
- `services/api/app/database/dependencies.py:get_db` yields one `SessionLocal()` for a request and closes it in `finally` (`L8-L15`). Models in `services/api/app/database/models.py` connect users to owned documents, versions, pages/chunks, analyses/findings, reports, chat sessions/messages, audit logs, and comparisons (`L23-L31`, `L34-L110`, `L144-L200`).
- `services/api/app/storage/__init__.py:get_storage_service` currently returns a cached `LocalStorageService` (`L1-L10`). `services/api/app/storage/local.py` derives the default root under `services/api/storage/documents`, sanitizes stored filenames, and resolves relative keys under that root (`L14-L26`, `L28-L54`). The storage interface is synchronous (`services/api/app/storage/interfaces.py:L5-L19`).
- User identity for permissioned routes is supplied through `require_permission(...)`; the route dependencies call `get_current_active_user` (see `services/api/app/security/dependencies.py:L20-L47`, `L68-L91`). Route-specific tenant checks are separate and noted below.

## Document ingestion and access

### `upload_document` — `services/api/app/api/documents.py:L48-L175`

**Purpose:** Accept and index a document for the authenticated user.

**Inputs & assumptions:** `UploadFile`, optional form password, and file metadata are request-controlled; `current_user` is provided by `require_permission(DOCUMENT_UPLOAD)` (`L48-L53`). The whole upload is read into memory before validation (`L54-L60`).

**Block flow:** `validate_uploaded_file` normalizes the filename and checks type/size/signatures (`L57-L63`; validator at `services/api/app/document_processing/validator.py:L25-L119`). `extract_document_text` extracts text or sets a processing state (`L65-L70`; extractor at `services/api/app/document_processing/extractor.py:L28-L156`). The resulting bytes are saved through the storage adapter before database rows are committed (`L72-L108`). Document, version, page, and non-empty chunk rows are then added and committed (`L110-L152`). An audit event is recorded afterward with metadata, then the document response is returned (`L166-L175`).

**Effects/dependencies:** Uses current user ID as document owner and storage namespace (`L80-L85`, `L92-L108`); extracted page text is persisted in `DocumentPage` and `DocumentChunk` rows (`L113-L149`). Calls the filename/type validator, text extractor, storage adapter, and audit service.

**Open questions:** Storage and SQL writes are separate operations; failure/cleanup behavior between `save_file` and `db.commit()` is not handled in this function (`L72-L152`). Malware scanning, OCR, and object-storage adapters are not invoked in this path (`L65-L70`, `L72-L85`).

### `validate_uploaded_file` and `extract_document_text`

- `validate_uploaded_file` takes filename/content-type/content from the request. It checks empty name and bytes, byte-count limit, executable headers, and supported extension/signature; DOCX is opened as a ZIP and checked for `word/document.xml` (`services/api/app/document_processing/validator.py:L25-L119`). Its checks establish a `ValidatedFile` object with normalized filename/type/MIME/content; it does not persist data.
- `extract_document_text` consumes validated bytes and file type, plus an optional caller-supplied password (`services/api/app/document_processing/extractor.py:L28-L156`). TXT is decoded, DOCX paragraphs/tables are extracted, and PDF pages are extracted with `pypdf`; encrypted PDFs may return `password_required`, and PDFs with very little text return `ocr_required` (`L36-L149`). It catches broad extraction exceptions and returns a `failed` result (`L151-L160`).
- **Open questions:** the validator uses whole-body bytes and the extractor opens archive/PDF structures; deployment-level request-body limits and worker isolation are not established in these functions. OCR is represented as a status, with no OCR call in the extractor.

### `verify_document_ownership` and `get_user_documents` — `services/api/app/services/document_access.py:L10-L56`

`verify_document_ownership` looks up a document by UUID, then permits its owner or a user whose database role name is `ADMIN`; missing and non-owned documents both produce 404 (`L10-L32`). It assumes the passed `User` already represents an active, authorized identity; callers obtain that user through route dependencies. `get_user_documents` applies the same role rule to a SQL query, then optional file-type, processing-status, name-search, limit, and offset filters (`L35-L56`).

### `get_document`, `unlock_document`, `download_document`, `delete_document`, and `get_document_chunks`

- `get_document` checks `DOCUMENT_VIEW` and ownership, loads the latest version and its pages/chunks, and returns document metadata including `storage_key` (`services/api/app/api/documents.py:L210-L275`).
- `unlock_document` checks `DOCUMENT_UPLOAD` and ownership, retrieves the stored file, tries extraction using the submitted password, then replaces page/chunk records and updates document status in a SQL transaction (`L278-L437`). It does not replace the stored file in this function. Audit metadata records filename/status/page/chunk counts, not the password (`L377-L405`).
- `download_document` checks `DOCUMENT_VIEW` and ownership, loads the latest version key, reads bytes from storage, and returns an attachment response with a sanitized ASCII filename (`L440-L472`).
- `delete_document` checks `DOCUMENT_DELETE` and ownership, deletes version/report files, unlinks chat sessions from deleted versions, deletes chunks/pages/analysis descendants/versions, and commits the document deletion (`L474-L562`). Several storage cleanup exceptions are swallowed (`L493-L499`, `L519-L526`, `L540-L547`); the code also attempts directory cleanup using a storage implementation's optional `root` attribute (`L538-L547`). A deletion audit record follows the SQL commit (`L552-L562`).
- `get_document_chunks` checks `DOCUMENT_VIEW` and ownership, loads the latest version's chunks, and optionally filters them by case-insensitive substring match against `query` (`L565-L610`). It logs document ID, query length, and counts, not query text (`L584-L609`).
- **Open questions:** deletion across file storage and SQL is not one transaction; behavior after a partial physical deletion or SQL failure is not established by the route. `get_document` returns extracted content and storage keys together; downstream frontend uses of those fields were not traced here.

## Analysis and Q&A

### `run_document_analysis` — `services/api/app/services/analysis_service.py:L28-L362`

**Inputs:** SQL session, `User`, document UUID, and optional `force` flag. The route requires `DOCUMENT_VIEW`; the service independently checks document ownership (`services/api/app/api/analysis.py:L25-L42`, `services/api/app/services/analysis_service.py:L28-L41`).

**Flow/effects:** It requires a ready document and latest version, reuses the newest completed analysis unless `force=True`, loads ordered pages, rejects no/blank text, and commits a `processing` analysis before contacting the AI provider (`L38-L100`). Page text is wrapped with page markers and `<DOCUMENT_CONTENT>` delimiters (`L102-L108`; `services/api/app/ai/prompts.py:L72-L83`). It sends a structured `AIRequest` to `get_ai_provider().complete(...)` (`L106-L116`). AI exceptions persist `failed` state/error and are translated to HTTP errors (`L117-L147`). The response is parsed and validated as `LegalAnalysisResult` (`L150-L255`); on success it commits summary/structured data plus `Risk`, `Clause`, and `Finding` records, refreshes the analysis, and records an audit event (`L257-L362`).

**Dependencies/invariants:** Analysis data references the document and version through database relationships (`services/api/app/database/models.py:L96-L111`). Risk score is derived by `calculate_overall_risk` and persisted inside `structured_data` (`analysis_service.py:L259-L265`). The caller, API endpoint, then builds counts and a validated response (`services/api/app/api/analysis.py:L45-L79`).

**Open questions:** the AI request sends extracted document content to the configured provider; provider retention/region/contract settings are outside this function. Concurrent forced analyses and deduplication of relational records are not resolved in this code path (`L77-L101`, `L257-L346`).

### `ask_document_qa` — `services/api/app/services/qa_service.py:L241-L314`

The endpoint requires `DOCUMENT_VIEW` and delegates the request question (`services/api/app/api/documents.py:L612-L627`). The service verifies ownership/readiness, loads latest-version pages and the newest completed structured analysis, then sends at most the first 15 pages plus the structured analysis and question to the AI provider (`qa_service.py:L241-L301`). It parses provider JSON and constructs citations/answer fields (`L299-L314`). Any exception in provider call or response parsing enters `_fallback_semantic_qa` (`L315-L324`; fallback begins at `L74` and reads text plus selected structured fields). This flow does not persist the question/answer as a server-side chat in the inspected function.

**Open questions:** citation page/text consistency is delegated to provider output and `CitationSchema`; validation of citation text against source pages is not performed in this function (`L299-L314`). Full answer persistence/history flow is outside the API path inspected.

### Analysis read endpoints — `services/api/app/api/analysis.py`

`analyze_document` delegates to `run_document_analysis` (`L25-L42`). `get_document_latest_analysis` verifies document ownership, then returns the newest analysis row (`L81-L104`). `get_analysis_by_id` loads by analysis UUID and checks its parent document when `document_id` is non-null (`L107-L128`). `list_analyses` joins the parent document and filters to its owner except for `ADMIN` (`L130-L146`). `get_ai_provider_status` exposes provider/model/configured status through `test_connection()` under `DOCUMENT_VIEW` (`L149-L163`). `get_workspace_stats` builds document/analysis/risk/report counts and applies the owner filter for non-admins (`L166-L206`).

## Comparison and report data flows

### `run_document_comparison` — `services/api/app/services/comparison_service.py:L498-L906`

The API requires `DOCUMENT_VIEW` and returns a schema-validated comparison response; non-HTTP exceptions are rolled back and surfaced as a 500 detail (`services/api/app/api/comparison.py:L46-L84`). The service checks ownership of both IDs (or reuses the same row for same-document comparison), checks ready/unlocked state, loads latest versions, reads stored bytes, hashes content, and extracts or reuses processed page text (`comparison_service.py:L498-L689`). Identical content follows a deterministic comparison path; differing content is sent to the AI provider with labeled document boundaries and then schema-validated, with deterministic fallback on provider failure (`L691-L758`, `services/api/app/ai/prompts.py:L160-L215`). The result records source/method/hash metadata, is persisted as a `Comparison` row owned by `user.id`, and creates an audit event (`comparison_service.py:L760-L906`).

`get_comparison_by_id` permits the record owner or `ADMIN`, otherwise returns 403 (`L908-L926`); `list_user_comparisons` filters by user except for `ADMIN` (`L929-L941`). `Comparison` rows link `user_id` and both document IDs (`services/api/app/database/models.py:L191-L205`).

**Open questions:** uploaded labels influence the instruction text and result labels (`L680-L727`); the comparison formatter truncates per-page/document text (`prompts.py:L160-L215`). The precise output completeness guarantees for truncated input are not established in these functions.

### `list_reports`, `generate_report`, `get_report_by_id` — `services/api/app/api/reports.py`

All three routes require `DOCUMENT_VIEW` (`L109-L116`, `L211-L218`, `L251-L258`). `list_reports` loads user-accessible documents, their completed analyses, and report rows; it creates missing `Report` rows and commits during GET (`L110-L177`) before returning a metadata summary per document (`L179-L209`). `generate_report` verifies document ownership, invokes the analysis service, finds/creates a `Report` row, and returns `_build_report_response_from_analysis` (`L212-L249`). `get_report_by_id` resolves report→analysis→document and verifies document ownership before returning summary metadata (`L252-L280`). The builder calculates/reads risk counts and returns a `format="pdf"` response (`L51-L107`); it does not render or stream report bytes in this module.

**Open questions:** the API path inspected writes `Report` metadata but does not establish a PDF-generation/download flow or use `Report.storage_key` (`models.py:L162-L169`, `reports.py:L51-L107`). `list_reports` has write effects on a read endpoint (`L163-L174`); concurrent creation behavior is not resolved here.

## Chat deletion and legal research

### `delete_chat_session` — `services/api/app/api/chats.py:L24-L60`

Takes a path `session_id` and `Session`; it attempts to parse a UUID, deletes messages and then a session row, and commits (`L26-L51`). On a database exception it rolls back and logs a warning (`L48-L52`). The response returns `success=True` even when the ID is malformed or no rows were deleted (`L54-L60`). No user identity or permission dependency appears in this function signature (`L26-L29`). Messages reference sessions in the database model (`models.py:L144-L160`); this function does not query session owner. The frontend/caller authorization contract and whether IDs exist only in browser storage remain open.

### Legal research API/service

The six routes in `services/api/app/api/legal_research.py` accept search, statute, cases, precedent, citation-verification, or sources requests and delegate to a module-level `LegalResearchService` (`L13-L88`). Their function signatures do not include a user or DB dependency. `LegalResearchService.search` parses the user query, checks the in-repo statute registry, asks the Supreme Court connector for cases with fallback searches, builds precedent buckets/sources, and creates a grounded summary or an explicit unconfigured warning (`services/api/app/services/legal_research_service.py:L38-L157`). Other service entrypoints resolve statute, precedent, or citations (`L416-L449`).

**Open questions:** connector methods can be local registry/fixture or network-backed; their exact upstream behavior and source freshness were not exhaustively traced (`services/api/app/services/legal_sources/*`). Legal query limits and caller authentication expectations are not established by the route signatures.

## Coverage not included in this context pass

This dossier follows the primary data paths above but is not a per-function record for every helper. It does not fully map the legal-source connectors (`services/api/app/services/legal_sources/*`), migration-by-migration constraint history (`services/api/alembic/versions/*`), every risk-scoring/JSON-repair branch, or all AI provider/mock implementations. The separate auth/RBAC context record should cover registration, token validation, roles, rate limiting, audit logging, and related tests. These omissions are open audit work, not conclusions about behavior.
