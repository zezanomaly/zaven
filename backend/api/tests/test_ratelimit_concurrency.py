import concurrent.futures
import threading

try:
    from app.ratelimit import RateLimiter
except ImportError:
    from backend.api.app.ratelimit import RateLimiter


def test_rate_limiter_has_lock():
    limiter = RateLimiter(limit=10, window_s=60.0)
    assert hasattr(limiter, "_lock")
    assert isinstance(limiter._lock, type(threading.Lock()))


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


async def test_rate_limiter_hit_async():
    limiter = RateLimiter(limit=5, window_s=60.0)
    for _ in range(5):
        res = await limiter.hit_async("user1")
        assert res is None
    res = await limiter.hit_async("user1")
    assert res is not None and res > 0
