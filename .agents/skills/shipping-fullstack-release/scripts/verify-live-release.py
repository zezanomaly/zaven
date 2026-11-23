#!/usr/bin/env python3
"""Post-deploy live production verifier for ZAVEN full-stack releases.

Zero external dependencies (Python 3 stdlib only). Always uses HTTP GET (never HEAD)
because FastAPI @app.get endpoints return 405 on HEAD.

Checks:
  1. /healthz and /readyz on both API origin and Frontend Vercel rewrite proxy (HTTP 200).
  2. /v1/storefront, /v1/collections, /v1/products availability (HTTP 200, valid JSON).
  3. Every /media/ URL referenced by live APIs: HTTP 200, valid image magic bytes matching
     Content-Type, non-empty, and NOT matching the fallback_prototype.jpeg placeholder hash.
  4. Missing /media/ negative probe on both origin and proxy: HTTP 404 + Cache-Control: no-store.
  5. Path traversal confinement probe (ZAV-SEC-01): HTTP 400.
  6. Storefront public pages (/, /colecciones, /admin/login): HTTP 200 + optional HTML markers.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import sys
import time
import urllib.error
import urllib.request
from dataclasses import asdict, dataclass
from typing import Any

# Known SHA-256 of fallback_prototype.jpeg / prototipo_zaven.jpeg (31276 bytes) to detect placeholder substitution
DEFAULT_PLACEHOLDER_SIZE = 31276


@dataclass
class CheckResult:
    name: str
    ok: bool
    status: int | None
    detail: str


def http_get(url: str, timeout: float = 15.0, headers: dict[str, str] | None = None) -> tuple[int, dict[str, str], bytes]:
    req_headers = {
        "User-Agent": "zaven-release-verifier/1.0",
        "Cache-Control": "no-cache",
        "Pragma": "no-cache",
    }
    if headers:
        req_headers.update(headers)
    req = urllib.request.Request(url, headers=req_headers, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            hdrs = {k.lower(): v for k, v in resp.headers.items()}
            return resp.status, hdrs, resp.read()
    except urllib.error.HTTPError as exc:
        hdrs = {k.lower(): v for k, v in (exc.headers.items() if exc.headers else [])}
        body = exc.read() if exc.fp else b""
        return exc.code, hdrs, body


def detect_magic_mime(data: bytes) -> str | None:
    if len(data) < 4:
        return None
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    if len(data) >= 12 and data[4:8] == b"ftyp" and data[8:12] in (b"avif", b"avis"):
        return "image/avif"
    sample = data[:512].lstrip(b"\xef\xbb\xbf \t\r\n").lower()
    if sample.startswith(b"<svg") or (sample.startswith(b"<?xml") and b"<svg" in sample):
        return "image/svg+xml"
    return None


def collect_media_urls(obj: Any, out: set[str]) -> None:
    if isinstance(obj, dict):
        for val in obj.values():
            collect_media_urls(val, out)
    elif isinstance(obj, list):
        for val in obj:
            collect_media_urls(val, out)
    elif isinstance(obj, str) and "/media/" in obj:
        out.add(obj)


def run_verification(
    api_url: str,
    web_url: str,
    expect_html: list[str],
    timeout: float,
) -> tuple[bool, list[CheckResult]]:
    api = api_url.rstrip("/")
    web = web_url.rstrip("/")
    ts = int(time.time() * 1000)
    results: list[CheckResult] = []

    # 1. Health & Readiness on API origin and Web proxy
    for label, url in [
        ("api.healthz", f"{api}/healthz"),
        ("api.readyz", f"{api}/readyz"),
        ("web.proxy.healthz", f"{web}/healthz"),
        ("web.proxy.readyz", f"{web}/readyz"),
    ]:
        try:
            code, _, body = http_get(url, timeout=timeout)
            ok = code == 200
            results.append(CheckResult(label, ok, code, body.decode("utf-8", "replace")[:120]))
        except Exception as exc:
            results.append(CheckResult(label, False, None, str(exc)))

    # 2. Fetch live placeholder hash (if /media/fallback_prototype.jpeg exists) so we can detect unintended substitution
    placeholder_sha256: str | None = None
    try:
        p_code, _, p_body = http_get(f"{api}/media/fallback_prototype.jpeg", timeout=timeout)
        if p_code == 200 and len(p_body) > 0:
            placeholder_sha256 = hashlib.sha256(p_body).hexdigest()
    except Exception:
        pass

    # 3. Storefront & catalog JSON endpoints + collect all referenced /media/ URLs
    media_urls: set[str] = set()
    for label, path in [
        ("api.v1.storefront", f"/v1/storefront?t={ts}"),
        ("web.proxy.v1.storefront", f"/v1/storefront?t={ts}"),
        ("api.v1.collections", "/v1/collections"),
        ("api.v1.products", "/v1/products"),
    ]:
        base = web if label.startswith("web.") else api
        try:
            code, _, body = http_get(f"{base}{path}", timeout=timeout)
            parsed = json.loads(body.decode("utf-8")) if code == 200 else None
            if label.startswith("api.") and parsed is not None:
                collect_media_urls(parsed, media_urls)
            ok = code == 200 and parsed is not None
            results.append(CheckResult(label, ok, code, f"bytes={len(body)}"))
        except Exception as exc:
            results.append(CheckResult(label, False, None, str(exc)))

    # 4. Audit EVERY referenced /media/ asset (real GET, magic bytes, Content-Type, non-placeholder)
    if not media_urls:
        results.append(CheckResult("media.inventory", False, None, "No /media/ URLs discovered in live API payload"))
    for idx, url in enumerate(sorted(media_urls), start=1):
        probe_url = f"{url}{'&' if '?' in url else '?'}verify={ts}"
        short_key = url.split("/media/", 1)[-1]
        try:
            code, hdrs, body = http_get(probe_url, timeout=timeout)
            ct = hdrs.get("content-type", "").split(";")[0].strip().lower()
            cc = hdrs.get("cache-control", "")
            magic = detect_magic_mime(body)
            digest = hashlib.sha256(body).hexdigest()
            is_placeholder_sub = (
                "fallback_prototype.jpeg" not in short_key
                and (
                    (placeholder_sha256 is not None and digest == placeholder_sha256)
                    or (len(body) == DEFAULT_PLACEHOLDER_SIZE and "max-age=3600" in cc)
                )
            )
            ok = code == 200 and magic is not None and ct == magic and not is_placeholder_sub
            detail = f"ct={ct} magic={magic} bytes={len(body)} cc={cc}"
            if is_placeholder_sub:
                detail += " [PLACEHOLDER_DETECTED]"
            results.append(CheckResult(f"media[{idx}]:{short_key}", ok, code, detail))
        except Exception as exc:
            results.append(CheckResult(f"media[{idx}]:{short_key}", False, None, str(exc)))

    # 5. Negative probe: missing media MUST return 404 + Cache-Control: no-store (never 200 fallback)
    missing_path = f"/media/zaven/__release_probe_missing_{ts}"
    for label, base in [("api.media.missing_404", api), ("web.proxy.media.missing_404", web)]:
        try:
            code, hdrs, _ = http_get(f"{base}{missing_path}", timeout=timeout)
            cc = hdrs.get("cache-control", "")
            ct = hdrs.get("content-type", "")
            ok = code == 404 and "no-store" in cc.lower()
            results.append(CheckResult(label, ok, code, f"ct={ct} cc={cc}"))
        except Exception as exc:
            results.append(CheckResult(label, False, None, str(exc)))

    # 6. Path traversal confinement probe (ZAV-SEC-01 -> 400)
    try:
        code, _, _ = http_get(f"{api}/media/%2e%2e%2fetc/passwd", timeout=timeout)
        results.append(CheckResult("api.media.traversal_400", code == 400, code, "ZAV-SEC-01 confinement"))
    except Exception as exc:
        results.append(CheckResult("api.media.traversal_400", False, None, str(exc)))

    # 7. Storefront HTML pages & expected release markers
    for label, path in [
        ("web.page.home", "/"),
        ("web.page.colecciones", "/colecciones"),
        ("web.page.admin_login", "/admin/login"),
    ]:
        try:
            code, hdrs, body = http_get(f"{web}{path}", timeout=timeout)
            text = body.decode("utf-8", "replace")
            ok = code == 200 and len(body) > 500
            missing_markers: list[str] = []
            if label == "web.page.home" and expect_html:
                for marker in expect_html:
                    if marker not in text:
                        missing_markers.append(marker)
                if missing_markers:
                    ok = False
            detail = f"bytes={len(body)} ct={hdrs.get('content-type', '')}"
            if missing_markers:
                detail += f" missing_markers={missing_markers}"
            results.append(CheckResult(label, ok, code, detail))
        except Exception as exc:
            results.append(CheckResult(label, False, None, str(exc)))

    all_ok = all(r.ok for r in results)
    return all_ok, results


def main() -> int:
    parser = argparse.ArgumentParser(description="Verify ZAVEN live full-stack deployment.")
    parser.add_argument("--api-url", default="https://api.zez-anomaly.com", help="Live backend API origin URL")
    parser.add_argument("--web-url", default="https://zez-anomaly.com", help="Live frontend Storefront URL")
    parser.add_argument(
        "--expect-html-substring",
        action="append",
        default=[],
        help="Required substring in live homepage HTML (repeatable)",
    )
    parser.add_argument("--timeout", type=float, default=15.0, help="Per-request timeout in seconds")
    parser.add_argument("--json", action="store_true", help="Output JSON report")
    args = parser.parse_args()

    all_ok, results = run_verification(
        api_url=args.api_url,
        web_url=args.web_url,
        expect_html=args.expect_html_substring,
        timeout=args.timeout,
    )

    if args.json:
        print(json.dumps({"ok": all_ok, "checks": [asdict(r) for r in results]}, indent=2))
    else:
        passed = sum(1 for r in results if r.ok)
        for r in results:
            tag = "PASS" if r.ok else "FAIL"
            print(f"[{tag}] {r.name:42s} status={str(r.status):4s} {r.detail}")
        print(f"\nSUMMARY: {passed}/{len(results)} checks passed -> {'RELEASE VERIFIED' if all_ok else 'RELEASE FAILED'}")

    return 0 if all_ok else 1


if __name__ == "__main__":
    sys.exit(main())
