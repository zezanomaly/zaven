"""Root conftest for path discovery across test suites."""
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

BACKEND_API = REPO_ROOT / "backend" / "api"
if str(BACKEND_API) not in sys.path:
    sys.path.insert(0, str(BACKEND_API))
