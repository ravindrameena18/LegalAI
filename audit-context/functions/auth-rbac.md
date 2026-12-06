# Authentication and RBAC context

This is the pre-remediation context-building pass for authentication and authorization. It maps baseline paths and assumptions; current outcomes are recorded in [the audit report](../../audit-artifacts/AUDIT-REPORT.md). It does not classify findings or propose fixes.

## Request schemas

### `RegisterRequest` validators in `services/api/app/schemas/auth.py`

**Purpose:** Normalize and validate values used by the public registration route.

**Inputs & assumptions:** All fields originate in the request body. `name` is whitespace-collapsed and constrained to 2–120 characters (L8-L23); `email` is validated as `EmailStr`, trimmed, and lowercased (L25-L28); `password` is constrained to 8–128 characters and checked for upper, lower, numeric, and selected punctuation characters (L30-L43); `role` defaults to `LAWYER`, is trimmed/uppercased, and accepts `ADMIN`, `LAWYER`, or `CLIENT` (L15, L45-L51); confirmation is compared after field validation (L53-L57).

**Outputs & effects:** Returns a validated Pydantic model with normalized name, email, and role. It performs no database work. The validated `role` field is passed to `register_user` by the route (`services/api/app/api/auth.py` L67-L70).

**Cross-function dependencies:** `register_user` trusts the model's field validation for field shapes (`services/api/app/services/auth.py` L36-L47). The schema constrains role values; no caller identity is part of this schema.

**Open questions:** Whether registration policy is enforced outside this schema is addressed by the route/service call path below; no separate authorization dependency is attached to this endpoint (`services/api/app/api/auth.py` L61-L68).

### `LoginRequest.normalize_email` in `services/api/app/schemas/auth.py` (L60-L68)

**Purpose:** Validate login email and normalize it before lookup.

**Inputs & assumptions:** Request-body email is untrusted; Pydantic validates it as `EmailStr`, then the validator trims and lowercases it (L60-L68). Password is required with length 1–128 (L61-L62).

**Outputs & effects:** Returns normalized input; no persistence or network effect. `authenticate_user` performs a second trim/lowercase before querying (L62-L79 of `services/api/app/services/auth.py`).

## Registration and login services

### `ensure_role` in `services/api/app/services/auth.py` (L18-L26)

**Purpose:** Look up a role case-insensitively or create it.

**Inputs & assumptions:** `role_name` is a string. It is stripped and uppercased (L19); the function assumes the database session is usable. No separate database constraint or caller policy is established here beyond the role model's unique `name` field (`services/api/app/database/models.py` L16-L20).

**Outputs & effects:** Queries `Role`; on miss, adds, commits, and refreshes a new row (L20-L25), then returns it. The commit occurs before a caller creates a user in `register_user` (L46-L57).

**Cross-function dependencies:** Called by `register_user` (L46) and `ensure_default_roles` (L32). It is not itself a request handler.

### `ensure_default_roles` in `services/api/app/services/auth.py` (L29-L33)

**Purpose:** Ensure all enum roles exist and return them by canonical name.

**Inputs & assumptions:** Takes a SQLAlchemy session and iterates `RoleName` values (L29-L33). No caller of this function was found in `services/api/app` or `services/api/tests`; whether production startup or a migration invokes it is an open question.

**Outputs & effects:** Calls `ensure_role` once per enum value and returns a dict. Its indirect effects are the commits performed by `ensure_role` for missing roles.

### `register_user` in `services/api/app/services/auth.py` (L36-L59)

**Purpose:** Persist a user record for the registration endpoint.

**Inputs & assumptions:** `request` has passed `RegisterRequest` validation; `db` is an open session. Email is normalized again at L37. Existing-user lookup compares lowercased database email to normalized input (L39-L44). The role comes from `request.role` and is passed to `ensure_role` (L46); the role enum in this module lists the three canonical values (L12-L15), while the request schema admits the same values (auth schema L45-L51).

**Outputs & effects:** Hashes the password (L47), constructs an active user and role foreign key (L49-L55), then commits and refreshes the user (L56-L59). On matching email it raises HTTP 409 before role creation/password hashing (L39-L44).

**Cross-function dependencies:** `register` calls this before issuing a token (`services/api/app/api/auth.py` L67-L71). `ensure_role` may commit independently before the user insert. No other registration policy check was found on this service call path.

### `authenticate_user` in `services/api/app/services/auth.py` (L62-L79)

**Purpose:** Resolve credentials and require an active account for login.

**Inputs & assumptions:** Request email/password are schema-validated (`services/api/app/schemas/auth.py` L60-L68). Email is normalized (L63); SQLAlchemy lookup uses `func.lower(User.email)` (L65).

**Outputs & effects:** Missing user or failed password verification raises the same 401 response (L66-L71); a correct password on an inactive user raises 403 (L73-L77); otherwise returns the `User` object (L79). No database write is shown.

**Cross-function dependencies:** `login` calls this and records an audit event only for caught 401 responses (`services/api/app/api/auth.py` L95-L106). Password verification delegates to `verify_password` (L66; `services/api/app/security/passwords.py` L10-L11).

## Password and token helpers

### `hash_password` and `verify_password` in `services/api/app/security/passwords.py` (L1-L11)

**Inputs & assumptions:** Both accept caller-provided strings; the module initializes `PasswordHash.recommended()` at import (L1-L3). The stored value passed to `verify_password` is loaded from `User.password_hash` (`services/api/app/database/models.py` L23-L31).

**Outputs & effects:** `hash_password` returns the library-produced encoded string (L6-L7); `verify_password` returns the hasher's boolean result (L10-L11). The service stores only the returned hash in the user row (`services/api/app/services/auth.py` L47-L55).

### `create_access_token` and `decode_access_token` in `services/api/app/security/tokens.py` (L12-L19)

**Inputs & assumptions:** Creation receives a UUID and role string; it reads `jwt_secret` from cached settings (L12-L15). Decode receives the request token and reads the same setting (L18-L19).

**Outputs & effects:** Creation returns a signed payload with `sub`, `role`, `iat`, and eight-hour `exp` (L12-L15). Decode returns the decoded claims and restricts accepted algorithm to `HS256` (L18-L19). Token creation is called by register/login (`services/api/app/api/auth.py` L70, L109); decode is called by `get_current_user` (`services/api/app/security/dependencies.py` L30-L55).

**Open questions:** Settings define a development-default JWT secret and minimum length, but no environment-specific startup validation is present in `Settings` (`services/api/app/core/config.py` L14-L38). Deployment configuration is not established by these source files.

## Request identity and authorization dependencies

### `get_token_from_request` in `services/api/app/security/dependencies.py` (L13-L27)

**Purpose:** Select a bearer token or session cookie for downstream authentication.

**Inputs & assumptions:** Reads the `Authorization` header and `legalai_session` cookie (L13-L16). A non-empty header beginning with exact `Bearer ` takes precedence (L17-L20); otherwise a non-empty cookie is used (L21-L22).

**Outputs & effects:** Returns a token string or raises 401 (L23-L27). This function does not validate token contents.

### `get_current_user` in `services/api/app/security/dependencies.py` (L30-L64)

**Purpose:** Decode the selected token and retrieve its subject user from the database.

**Inputs & assumptions:** Token comes from `get_token_from_request`; DB session comes from `get_db` (L30-L33). `sub` must be present and parse as UUID (L35-L43); `decode_access_token` validates signature/expiry and decoding errors are mapped to 401 (L44-L55).

**Outputs & effects:** Selects `User` by ID (L57); missing user raises 401 (L58-L63), otherwise returns the current DB row (L64). Role claims are not read in this function; downstream role checks use the loaded user's relationship.

### `get_current_active_user` in `services/api/app/security/dependencies.py` (L67-L75)

**Purpose:** Reject disabled accounts after identity lookup.

**Inputs & assumptions:** Receives `current_user` from `get_current_user` by dependency injection (L67-L69).

**Outputs & effects:** Inactive user yields 403; active user is returned unchanged (L70-L75). Role and permission factories depend on this active-user gate (L81, L96).

### `require_roles` and nested `role_checker` in `services/api/app/security/dependencies.py` (L78-L90)

**Purpose:** Build a FastAPI dependency restricting a route to a set of roles.

**Inputs & assumptions:** Role strings supplied by route code are trimmed/uppercased once (L78-L80). At request time `role_checker` receives the current active user (L81), and reads `current_user.role.name` when present (L82).

**Outputs & effects:** Returns 403 if the DB role is outside the set; returns the user on match (L83-L88). Test-only `/test-admin-only` uses it (`services/api/tests/test_auth.py` L14-L17); production source references for this factory were not found outside tests.

### `require_permission` and nested `permission_checker` in `services/api/app/security/dependencies.py` (L93-L105)

**Purpose:** Build a dependency enforcing the role-to-permission table.

**Inputs & assumptions:** Factory takes a `Permission`; nested checker receives an active user (L93-L98). User role is read from the database relationship, then passed to `has_permission` (L97-L98).

**Outputs & effects:** Denies with 403 and the permission name on mismatch; returns user on success (L98-L103). Used by admin, documents, analysis, comparison, and report routes (for example `services/api/app/api/admin.py` L14-L26, `documents.py` L52-L53, `analysis.py` L25-L42, `comparison.py` L55-L57, `reports.py` L112-L114).

### `Permission`, `ROLE_PERMISSIONS`, `has_permission`, `get_role_permissions` in `services/api/app/security/permissions.py` (L4-L58)

**Purpose:** Define canonical permission identifiers and a static role-permission mapping.

**Inputs & assumptions:** `has_permission` accepts an optional role string and normalizes case/whitespace (L47-L51); `get_role_permissions` performs the same normalization (L54-L58). The mapping is in-process static state (L20-L44).

**Outputs & effects:** Unknown or empty roles map to no permissions (L47-L51, L54-L58); the permission checker uses `has_permission` (dependencies.py L93-L103). `get_role_permissions` has no call site in `services/api/app` found by search.

## Auth route flow

### `register` in `services/api/app/api/auth.py` (L61-L86)

**Purpose:** Public registration route that creates a user and establishes a session.

**Inputs & assumptions:** Body is parsed as `RegisterRequest`, `Response` and DB session are injected. The route decorator adds `auth_rate_limiter` (L61-L68). No current-user dependency appears in this signature or decorator.

**Outputs & effects:** Calls `register_user`, creates a token using the resulting DB role, sets the cookie, writes an `AUTH_REGISTER` event, and returns both user profile and bearer token (L68-L86). `AuthResponse` and `UserResponse` define the serialized response shape (`services/api/app/schemas/auth.py` L70-L85).

### `login` in `services/api/app/api/auth.py` (L89-L125)

**Purpose:** Verify credentials and establish a session.

**Inputs & assumptions:** Validated `LoginRequest`; rate limiter is attached by decorator (L89-L95). The call delegates credential lookup and active-status checks to `authenticate_user` (L96-L97).

**Outputs & effects:** On caught 401, records a failed-login audit event with attempted email then re-raises (L98-L106); inactive-account 403 is re-raised without that 401 audit branch. On success it creates a token, sets cookie, records login audit, and returns profile plus token (L108-L125).

### `logout` in `services/api/app/api/auth.py` (L128-L136)

**Purpose:** Clear the browser session cookie and record a logout event.

**Inputs & assumptions:** Response and DB are injected. No authenticated-user dependency is declared on this route.

**Outputs & effects:** Deletes the cookie, records `AUTH_LOGOUT` without actor/resource IDs, and returns a message (L129-L136). No token-revocation call appears in the route.

### `get_me` in `services/api/app/api/auth.py` (L139-L141)

**Purpose:** Return the authenticated user's profile.

**Inputs & assumptions:** `get_current_active_user` supplies the user (L140).

**Outputs & effects:** Delegates serialization to `_to_user_response` (L141; L49-L58).

### Cookie helpers in `services/api/app/api/auth.py` (L26-L46)

`_set_auth_cookie` writes the JWT as `legalai_session` with `httponly=True`, `samesite="lax"`, root path and eight-hour max age; `secure` depends on `app_env == "production"` (L26-L36). `_clear_auth_cookie` calls `delete_cookie` with matching name/path/samesite/secure attributes (L39-L46). Both are called only by auth routes (L71, L110, L130).

## Rate limiting

### `_check_in_memory_rate_limit` in `services/api/app/security/rate_limit.py` (L22-L35)

Uses process-global `_in_memory_buckets` protected by `_in_memory_lock` (L12-L14, L25-L34). It drops timestamps at or before the moving cutoff, rejects when the retained count is already at `times`, otherwise adds the current time and permits the request (L22-L34). The map has no cleanup other than timestamps being replaced when that key is checked again.

### `_check_redis_rate_limit` in `services/api/app/security/rate_limit.py` (L37-L64)

If Redis has recently been marked unavailable, delegates to the in-memory limiter (L41-L43). Otherwise obtains Redis, mutates its connect-timeout setting, pings, increments `rate_limit:{key}`, applies expiry only when count is one, and compares count to the limit (L45-L55). Any exception marks Redis unavailable and delegates to the local fallback (L56-L64). The increment/expiry steps are separate operations.

### `RateLimiter.__call__` in `services/api/app/security/rate_limit.py` (L66-L87)

Derives key from `prefix` and `request.client.host` or `unknown` (L77-L80), calls `_check_redis_rate_limit`, and raises 429 with `Retry-After` when it returns false (L81-L87). `auth.py` configures one limiter for registration/login at 30 requests per 60 seconds (L23-L24, L61-L65, L89-L94).

### `clear_in_memory_rate_limits` in `services/api/app/security/rate_limit.py` (L90-L100)

Clears the process-global map, then attempts to delete every Redis key matching `rate_limit:*`, swallowing exceptions (L92-L100). It is called by an autouse test fixture before and after tests (`services/api/tests/conftest.py` L50-L56) and by a limiter test (`services/api/tests/test_rbac_and_ownership.py` L217-L242).

## Settings and DB scope

`Settings` loads root and API `.env` paths and ignores extra fields (`services/api/app/core/config.py` L8-L18). Defaults include development environment, local origins, local Postgres/Redis, unconfigured storage/AI/OCR, and a development-only JWT secret (`config.py` L20-L38). `allowed_origins` splits the CORS list and appends `web_origin` if missing (`config.py` L48-L55); `get_settings` is `lru_cache`-wrapped (`config.py` L58-L60). `get_db` creates a `SessionLocal`, yields it, then closes it (`services/api/app/database/dependencies.py` L8-L13). The API adds auth routes at `/api/auth` and hidden alias `/auth` (`services/api/app/main.py` L73-L76), enables credentialed CORS for `allowed_origins` (L39-L45), and installs `security_headers` middleware (L48-L70).

## Test boundaries and open questions

- Auth tests cover registration, email normalization/duplicate handling, password validation/hash, login success/failure, bearer/cookie identity, malformed token, role denial, cookie deletion, and `/auth` alias (`services/api/tests/test_auth.py` L20-L297).
- RBAC tests check the static permission matrix, role-specific audit-log access, unauthenticated document/admin calls, per-owner document listing/detail access, audit metadata scrubbing, and threshold behavior (`services/api/tests/test_rbac_and_ownership.py` L13-L242).
- The fixtures use one in-memory SQLite engine, create/drop metadata for each test, override only `get_db`, and clear rate limits around every test (`services/api/tests/conftest.py` L14-L56). The tests therefore do not establish behavior against configured Postgres/Redis or deployment environment variables.
- No caller for `ensure_default_roles` or `get_role_permissions` was found in API source/tests. Whether another operational entry point uses them is unresolved.
- The settings allow a configurable `session_secret` and `encryption_key`, but the auth/token path inspected here reads `jwt_secret`; uses of the other settings are outside this auth-RBAC slice.
