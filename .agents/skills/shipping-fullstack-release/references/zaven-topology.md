# ZAVEN Production Release Topology

Reference data for the `shipping-fullstack-release` skill in the ZAVEN monorepo.

## 1. Git & Branching
- **Remote:** `origin` → `git@zaven-zez:zezanomaly/zaven.git`
- **Production branch:** `main` (never force-push)
- **Sensitive / non-release paths to exclude from commits:**
  - `.env`, `.env.*`, `secrets/`
  - `.playwright-mcp/`, `playwright-*.png`, `playwright_report/`
  - `frontend/dist/`, `__pycache__/`, `.pytest_cache/`

## 2. Backend — Railway (`api.zez-anomaly.com`)
- **Project:** `zaven-production` (`e019ca31-ace4-4a86-b078-f0f91c0d6c1f`)
- **Environment:** `production` (`7af1fd59-4ad5-43ab-bb2c-549eb216202a`)
- **Service:** `backend` (`3ae7f761-8eef-494c-833e-85190b18206a`)
- **Source:** `zezanomaly/zaven` (`main`), `rootDirectory: /backend/api`, `builder: RAILPACK`
- **Watch Patterns:** `["backend/api/**"]`
  - Commits touching `backend/api/**` auto-trigger a Railway deployment.
  - Commits touching only `frontend/**` or `.agents/**` produce a `SKIPPED` deployment (expected).
- **Live Domains:**
  - `https://api.zez-anomaly.com`
  - `https://backend-production-95f26333.up.railway.app`
- **Health Endpoints:**
  - `GET /healthz` → liveness (no DB)
  - `GET /readyz` → readiness (validates `zaven_web` and `zaven_admin` PostgreSQL pools)
- **Media Storage Caveat:**
  - Until Cloudinary real credentials or a Railway Persistent Volume (`ZAVEN_UPLOADS_DIR=/data/uploads`) is attached, `backend/api/app/uploads/` is ephemeral per container build. Bundled production assets live in `backend/api/app/uploads/zaven/`.

## 3. Frontend — Vercel (`zez-anomaly.com`)
- **Project:** `frontend` (`prj_SpclgOUgZqWmBAC42W9ZKVzP4Jky`, org `team_KW4vwTPAyswuABI59lhIhXG3`)
- **Framework:** Astro 5 Static SSG (`frontend/vercel.json`)
- **Live Domains:** `https://zez-anomaly.com` / `https://www.zez-anomaly.com`
- **Proxy Rewrites (`frontend/vercel.json`):**
  - `/v1/:path*`, `/admin/v1/:path*`, `/auth/:path*`, `/media/:path*`, `/healthz`, `/readyz` → `https://api.zez-anomaly.com/...`
- **GitHub Auto-Deploy & Root Directory (`frontend`):**
  - Pushing to `main` automatically triggers a Vercel production build from repo root with `Root Directory = frontend`.
  - **NEVER** run `vercel --prod` from inside `frontend/` (fails with `The specified Root Directory "frontend" does not exist`).
  - Inspect & redeploy (after Railway `SUCCESS` if backend payload/schema changed):
    ```powershell
    Push-Location frontend
    vercel ls --environment production
    vercel inspect <deployment-url>
    # Only if auto-deploy raced Railway or needs fresh SSG build:
    vercel redeploy <deployment-url> --yes
    Pop-Location
    ```

## 4. Local Pre-Deploy Verification Commands (`pwsh`)
```powershell
# Backend unit / media / schema / service suites (no local PostgreSQL required)
Push-Location backend\api
python -m pytest tests/test_media_missing_and_persistence.py tests/test_media_traversal.py tests/test_svg_security.py tests/test_public_catalog_media.py tests/test_admin_to_public_media.py tests/admin/test_media_upload.py tests/test_storefront_schemas.py tests/test_storefront_service.py -q
Pop-Location

# Frontend full suite + static build
Push-Location frontend
npm test && npm run build
Pop-Location
```
- Note: When local Docker/PostgreSQL is stopped, DB-backed backend contract/integration tests cannot connect (`503`); classify them transparently as *No disponible en el entorno*.

## 5. Rollback Procedures
- **Backend (Railway):**
  - Use Railway MCP `list-deployments` to identify the last healthy `SUCCESS` deployment and redeploy it, OR run `git revert <bad-sha> && git push origin main`.
  - **NEVER** execute destructive `down` database migrations against production.
- **Frontend (Vercel):**
  ```powershell
  Push-Location frontend
  vercel ls --prod
  vercel rollback <previous-ready-deployment-url> --yes
  Pop-Location
  ```
