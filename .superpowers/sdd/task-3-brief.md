# Task 3: Sincronizar el Estado Mutable en RateLimiter (ACT-003)

## Files:
- Modify: `backend/api/app/ratelimit.py`
- Test: `backend/api/tests/test_ratelimit_concurrency.py`

## Requirements:
1. In `backend/api/app/ratelimit.py`:
   - Initialize a mutual exclusion lock (`threading.Lock()`) in `RateLimiter.__init__`.
   - Protect critical section in `hit(key)` using `with self._lock:`:
     - Pruning of expired entries in `self._hits` when size > 10,000 MUST copy keys/items (`list(self._hits.items())` or list of keys) before iterating to avoid `RuntimeError: dictionary changed size during iteration`.
   - Protect `reset()` with `with self._lock: self._hits.clear()`.
   - Maintain synchronous `hit(key)` signature (optional async helper `async def hit_async(key)` can call `hit(key)`).

## TDD Steps:
1. Create `backend/api/tests/test_ratelimit_concurrency.py`:
```python
import concurrent.futures
from backend.api.app.ratelimit import RateLimiter


def test_rate_limiter_thread_safety_and_pruning():
    limiter = RateLimiter(limit=100, window_s=60.0)

    def worker(worker_id: int):
        for i in range(200):
            limiter.hit(f"ip_{worker_id}_{i}")

    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as executor:
        futures = [executor.submit(worker, w) for w in range(10)]
        for f in concurrent.futures.as_completed(futures):
            f.result()

    assert len(limiter._hits) > 0
    limiter.reset()
    assert len(limiter._hits) == 0


def test_rate_limiter_pruning_under_concurrency():
    limiter = RateLimiter(limit=10, window_s=0.01)
    # Trigger threshold
    for i in range(10_005):
        limiter._hits[f"key_{i}"].append(0.0)

    def worker(worker_id: int):
        for i in range(100):
            limiter.hit(f"worker_{worker_id}_{i}")

    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as executor:
        futures = [executor.submit(worker, w) for w in range(8)]
        for f in concurrent.futures.as_completed(futures):
            f.result()
```
2. Verify RED test if possible or baseline test.
3. Apply changes in `backend/api/app/ratelimit.py`.
4. Verify GREEN test:
`pytest backend/api/tests/test_ratelimit_concurrency.py -v`
`pytest backend/api/tests/ -m "not e2e" -q`
5. Do NOT execute git commit or git push. Leave changes in working tree.
