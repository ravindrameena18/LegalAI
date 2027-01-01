# LegalAI

LegalAI is a web workspace for reviewing legal documents. It supports document upload and extraction, AI-assisted analysis, document comparison, chat, reports, and a legal research reference index. It provides general information, not legal advice.

## Project layout

- `apps/web` — Next.js 16 and React web application.
- `services/api` — FastAPI API, SQLAlchemy data layer, authentication, document processing, research, and tests.
- `apps/android` — Android WebView wrapper.
- `apps/desktop` — Windows Electron wrapper.
- `.github/workflows/app-release.yml` — release workflow for Android and Windows desktop builds.

The API uses the configured database and storage providers. See `.env.example` for the supported setting names. Keep real `.env` files and credentials out of source control.

## Current capabilities

- User registration and login for `LAWYER` and `CLIENT` roles. Public registration cannot assign `ADMIN`; administrators must be provisioned through a trusted operational process.
- HttpOnly cookie sessions for the web app, same-origin API proxying, role checks, document ownership checks, and audit events.
- PDF, DOCX, and TXT upload and extraction, including protected-PDF handling and upload validation.
- AI-assisted document analysis, document-aware chat, comparisons, and reports. AI provider credentials are server-side and optional for local development.
- Legal research over a built-in local case and statute reference index, with links to official portals. The app does not query court or legislative registries live. Confirm current law, citations, and case treatment at the official source before relying on results.

## Run locally

Use two terminals. Set backend configuration in a local environment file based on `.env.example`.

```powershell
cd apps/web
npm ci
npm run dev
```

```powershell
cd services/api
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -e ".[test]"
uvicorn app.main:app --reload --port 8000
```

The API defaults and required integrations depend on the environment settings. Production deployments need a strong, unique JWT secret, HTTPS, secure cookie settings, configured CORS origins, private storage, and operational rate limiting.

## Checks

```powershell
cd services/api
.\.venv\Scripts\Activate.ps1
python -m pytest
```

```powershell
cd apps/web
npm test
npm run lint
npm run build
```

## Native builds

The release workflow creates Android and Windows artifacts. It requires a deployed HTTPS site URL and signing configuration and also publishes releases. Review the workflow and supply its required secrets before using it.

### Screen capture checks

Use a test account or the sign-in screen. Take a screenshot and record a short video with LegalAI open in each packaged app.

- Android should block the screenshot or blank the app area. Confirm the recording hides the WebView, including after rotation. The activity and app update dialogs use `FLAG_SECURE`.
- On Windows, put a distinct colored window behind LegalAI. Check that the app area is black in captures before and after maximizing and restoring. If Windows cannot apply `WDA_MONITOR`, Electron requests capture exclusion, which may show the window behind LegalAI.

These controls depend on OS support. They cover the native app windows. Browser tabs, system file pickers, external cameras and capture tools that bypass OS protections are outside their scope.

## Legal notice

AI findings and local research references can be incomplete or inaccurate. Verify important findings against the original document and current official sources, and consult a qualified legal professional for legal decisions.
