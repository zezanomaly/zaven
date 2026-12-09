#!/usr/bin/env python3
"""Validador pre-commit local para bloquear URIs de BD y secretos antes del commit."""
from __future__ import annotations

import re
import subprocess
import sys

SAFE_PG_HOSTS = {
    "localhost",
    "127.0.0.1",
    "db",
    "db.internal",
    "db.zaven.internal",
    "host",
    "postgres",
    "example.com",
}

ALLOWLIST_PATHS = {
    ".gitleaks.toml",
    ".githooks/pre-commit",
    ".githooks/check_secrets.py",
    "tests/adversarial/security/test_no_hardcoded_secrets.py",
}

PG_URI_RE = re.compile(
    r"postgres(?:ql)?://(?P<user>[A-Za-z0-9_.-]+):(?P<pw>[^@\s\"'`<>()\[\]]+)@(?P<host>[A-Za-z0-9][A-Za-z0-9.-]*)",
    re.IGNORECASE,
)

EXTRA_PATTERNS = {
    "railway_tcp_proxy": re.compile(r"[a-z0-9.-]+\.proxy\.rlwy\.net(?::\d+)?", re.IGNORECASE),
    "brevo_live_key": re.compile(r"xkeysib-[a-f0-9]{40,}", re.IGNORECASE),
    "cloudinary_live_uri": re.compile(r"cloudinary://\d{6,}:[A-Za-z0-9_-]{15,}@[A-Za-z0-9_-]+"),
    "google_oauth_live_secret": re.compile(r"GOCSPX-(?!x{4,})[A-Za-z0-9_-]{18,}"),
    "private_key_pem": re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----"),
    "aws_access_key": re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    "github_token": re.compile(r"\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{30,}\b"),
}


def main() -> int:
    staged = subprocess.check_output(
        ["git", "diff", "--cached", "--name-only", "--diff-filter=ACM"],
        text=True,
    ).splitlines()

    findings: list[str] = []
    for path in staged:
        if not path or path in ALLOWLIST_PATHS:
            continue
        blob = subprocess.run(
            ["git", "show", f":{path}"],
            capture_output=True,
            text=True,
            errors="ignore",
            check=False,
        )
        if blob.returncode != 0:
            continue
        for lineno, line in enumerate(blob.stdout.splitlines(), start=1):
            for match in PG_URI_RE.finditer(line):
                host = match.group("host").lower()
                pw = match.group("pw")
                if pw.startswith(("$", "{", "<", "[")) or pw in {"***", "REDACTED"}:
                    continue
                if host not in SAFE_PG_HOSTS and "example" not in host:
                    findings.append(
                        f"  - {path}:{lineno} [postgres_uri] postgresql://{match.group('user')}:***@{host}"
                    )
            for rule, pat in EXTRA_PATTERNS.items():
                if pat.search(line):
                    findings.append(f"  - {path}:{lineno} [{rule}]")

    if findings:
        print("BLOQUEADO por pre-commit anti-secretos de ZAVEN:", file=sys.stderr)
        print("\n".join(findings), file=sys.stderr)
        print("Elimine las credenciales y use variables de entorno antes de hacer commit.", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
