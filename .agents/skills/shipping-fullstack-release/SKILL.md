---
name: shipping-fullstack-release
description: Use when committing, pushing, or deploying full-stack backend and frontend changes to production, or when verifying that a live release is synchronized, healthy, and free of stale assets or cache poisoning
---

# Shipping Full-Stack Release

## Overview

A release is **NOT** deployed until the pushed commit is verified live end-to-end across both tiers in dependency order.

**Violating the letter of the rules is violating the spirit of the rules.**
**Core Law:** `git push` exit 0 and `vercel --prod` "Ready" prove **nothing** by themselves. Backend must reach terminal `SUCCESS` on the exact pushed SHA before static/SSG frontend builds, and live HTTP `GET` probes must pass with fresh output before claiming success.

**REQUIRED SUB-SKILL:** `superpowers:verification-before-completion` (evidence before assertions).
**Project topology & IDs:** Read [references/zaven-topology.md](./references/zaven-topology.md) before running platform commands.

## Release Decision Flow

```dot
digraph release_flow {
    "Working tree audited\n(no secrets/tmp)?" [shape=diamond];
    "Fresh gates green\nafter LAST edit?" [shape=diamond];
    "Backend paths\nin commit?" [shape=diamond];
    "Push -> Wait Railway\nSUCCESS + /readyz 200" [shape=box];
    "Push -> Confirm Railway\nSKIPPED (no backend diff)" [shape=box];
    "Deploy Frontend SSG\n(verify auto-deploy or vercel redeploy)" [shape=box];
    "Run scripts/verify-live-release.py\n(GET probes + media + 404 no-store)" [shape=box];
    "All live checks green?" [shape=diamond];
    "Report SHA + URLs + Evidence" [shape=box];
    "STOP: Fix or Rollback" [shape=box];

    "Working tree audited\n(no secrets/tmp)?" -> "Fresh gates green\nafter LAST edit?" [label="yes"];
    "Working tree audited\n(no secrets/tmp)?" -> "STOP: Fix or Rollback" [label="no"];
    "Fresh gates green\nafter LAST edit?" -> "Backend paths\nin commit?" [label="yes"];
    "Fresh gates green\nafter LAST edit?" -> "STOP: Fix or Rollback" [label="no"];
    "Backend paths\nin commit?" -> "Push -> Wait Railway\nSUCCESS + /readyz 200" [label="yes"];
    "Backend paths\nin commit?" -> "Push -> Confirm Railway\nSKIPPED (no backend diff)" [label="no"];
    "Push -> Wait Railway\nSUCCESS + /readyz 200" -> "Deploy Frontend SSG\n(verify auto-deploy or vercel redeploy)";
    "Push -> Confirm Railway\nSKIPPED (no backend diff)" -> "Deploy Frontend SSG\n(verify auto-deploy or vercel redeploy)";
    "Deploy Frontend SSG\n(verify auto-deploy or vercel redeploy)" -> "Run scripts/verify-live-release.py\n(GET probes + media + 404 no-store)";
    "Run scripts/verify-live-release.py\n(GET probes + media + 404 no-store)" -> "All live checks green?";
    "All live checks green?" -> "Report SHA + URLs + Evidence" [label="yes"];
    "All live checks green?" -> "STOP: Fix or Rollback" [label="no"];
}
```

## Mandatory 5-Phase Release Contract

Execute every phase in strict order. Do not advance if any gate fails.

### Phase 1: Pre-Flight Hygiene & Local Quality Gates
1. Inspect `git status --short --untracked-files=all` and `git fetch origin` (confirm branch is synced with `origin/main`).
2. **Never use `git add -A` or `git add .`.** Exclude `.env*`, `secrets/`, `.playwright-mcp/`, debug screenshots, and scratch artifacts.
3. Run fresh tests and build **after the final edit** (if any file changed since the last run, re-run affected suites + full build). If local DB is unavailable, report DB-backed suites explicitly as *not available in environment* — never claim they passed.

### Phase 2: Selective Commit & Push
1. Stage only intentional release files by explicit path and audit `git diff --cached --name-status`.
2. Commit with a clear Conventional Commit message (`fix(...)`, `feat(...)`, `chore(...)`).
3. Push with `git push origin main` (never `--force` on `main`) and capture `$RELEASE_SHA = git rev-parse HEAD`.

### Phase 3: Backend Rollout First (Railway)
1. Check deployment state via Railway MCP (`list-deployments` / `describe-service`) using explicit IDs from [references/zaven-topology.md](./references/zaven-topology.md).
2. **If `backend/api/**` changed:**
   - Do **not** run `railway up` in parallel while Git auto-deploy is active (creates racing duplicate builds).
   - Poll until the deployment for `$RELEASE_SHA` reaches terminal **`SUCCESS`**. If `SKIPPED` despite backend changes, trigger `redeploy`; if `FAILED`/`CRASHED`, read bounded logs (`get-logs`) and **STOP** (do not deploy frontend).
   - Verify `GET /healthz` and `GET /readyz` return `200` before moving to Phase 4.
3. **If only frontend/docs/skills changed:** confirm Railway marked the commit `SKIPPED` (expected per `watchPatterns`) and proceed to Phase 4.

### Phase 4: Frontend Rollout Second (Vercel SSG)
1. Inspect Vercel production deployments **only after** Phase 3 succeeds:
   ```powershell
   Push-Location frontend; vercel ls --environment production; Pop-Location
   ```
2. **Monorepo Root Directory rule:** When Vercel Project Settings has `Root Directory = frontend` (as in ZAVEN), **never** run `vercel --prod` from inside `frontend/` (Vercel looks for `frontend/frontend/` and fails). Instead:
   - Check the GitHub auto-deploy for `$RELEASE_SHA` via `vercel inspect <deployment-url>`.
   - If the auto-deploy built **before** Railway finished `SUCCESS` (when backend schemas/payloads changed), rebuild cleanly against the live backend with:
     ```powershell
     Push-Location frontend; vercel redeploy <deployment-url> --yes; Pop-Location
     ```
   - Never use `--prebuilt` (risks shipping local `dist/` bound to `localhost:8000`).
3. Confirm production alias (`https://zez-anomaly.com`) points to the `Ready` deployment URL.

### Phase 5: Live Production Verification
Run the bundled zero-dependency verifier (always uses HTTP **`GET`**, never `HEAD`):
```powershell
python .agents/skills/shipping-fullstack-release/scripts/verify-live-release.py --expect-html-substring 'data-theme="dark"'
```
Verify exit code `0` covering:
- `GET /healthz` and `GET /readyz` (`200`) on API origin **and** Vercel rewrite proxy.
- `GET /v1/storefront` (`200`) + every referenced `/media/` asset (`200`, valid image magic bytes matching `Content-Type`, never a placeholder fallback JPEG).
- Negative probe `GET /media/zaven/__release_probe_<ts>` returns **`404`** with **`Cache-Control: no-store`** (guards against cache poisoning).
- Traversal probe returns **`400`** (ZAV-SEC-01 confinement).
- Live storefront HTML (`/`, `/colecciones`, `/admin/login`) returns `200` with expected release markers.

## Quick Reference

| Gate / Step | Tool / Command | Pass Criterion |
| :--- | :--- | :--- |
| Audit tree & index | `git status -s` · `git diff --cached --name-status` | Zero secrets, zero `.playwright-mcp/` or temp files |
| Backend deploy status | Railway MCP `list-deployments` / `describe-service` | Exact `$RELEASE_SHA` = `SUCCESS` (or `SKIPPED` if frontend-only) |
| Backend failure triage | Railway MCP `get-logs` (`limit: 100`) | Identify root cause before retrying |
| Frontend prod deploy | `Push-Location frontend; vercel ls --environment production` + `vercel redeploy <url> --yes` | Deployment `Ready` + aliased to live domain (built after Railway `SUCCESS`) |
| Live E2E smoke + media | `python .agents/skills/shipping-fullstack-release/scripts/verify-live-release.py` | Exit `0`, all probes `PASS` |
| Rollback | Railway previous healthy deploy / `git revert $RELEASE_SHA`; `vercel rollback` | Never run destructive DB `down` migrations in prod |

## Common Mistakes

- **Using `curl -I` (`HEAD`) against FastAPI `@app.get` routes:** FastAPI does not auto-enable `HEAD` on `@app.get` endpoints and returns `405 Method Not Allowed`. Always probe with `GET` (the bundled script handles this).
- **Running `vercel --prod` while Railway is `BUILDING`:** Astro SSG fetches `/v1/storefront` at build time; racing Railway bakes stale HTML/URLs into production.
- **Treating `/healthz` as sufficient:** `/healthz` skips database pools; always check `/readyz` (`200`).
- **Running `railway up` alongside GitHub auto-deploy:** Spawns duplicate deployments that race on the same service.
- **Running `vercel --prod` inside `frontend/` when `Root Directory = frontend`:** Fails with `The specified Root Directory "frontend" does not exist`. Inspect GitHub auto-deploy via `vercel ls --environment production` and use `vercel redeploy <url> --yes` when rebuilding after Railway.
- **Using `vercel --prebuilt`:** Ships a local `dist/` that may embed `localhost:8000` instead of Vercel production env vars.

## Rationalizations & Red Flags — STOP

| Excuse | Reality |
| :--- | :--- |
| "I ran tests 20 minutes ago; it's a 2-line tweak." | 2-line edits break production. Re-run tests/build after the final edit. |
| "Use `git add -A`, we'll clean temp files later." | Secrets/screenshots committed to Git persist in history permanently. |
| "Start Vercel in parallel to save 60 seconds." | SSG bakes stale backend payloads; re-deploying costs more time than waiting. |
| "`git push` and `vercel --prod` exited 0, we're live." | Push != deployed; Ready != healthy backend or unpoisoned `/media/`. |
| "`curl -I` returned 405, maybe headers are fine." | Use `GET` via `verify-live-release.py`; never guess from a `405`. |

**Red Flags:** `git add -A`, `--force`, `--prebuilt`, declaring "deployed" before `verify-live-release.py` exits `0`, skipping `/readyz`, or skipping backend terminal `SUCCESS`.
