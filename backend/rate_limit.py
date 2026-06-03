"""
Sliding-window in-memory rate limiter.
Resets on server restart — acceptable for single-process dev/staging deployments.
"""

from collections import defaultdict
from datetime import datetime, timedelta
from fastapi import HTTPException, Request

_stores: dict[str, dict[str, list]] = defaultdict(lambda: defaultdict(list))

LIMITS: dict[str, tuple[int, timedelta]] = {
    "pipeline":    (10, timedelta(hours=1)),
    "chat":        (60, timedelta(hours=1)),
    "login_ip":    (20, timedelta(minutes=15)),   # 20 attempts per IP per 15 min
    "login_email": (10, timedelta(minutes=15)),   # 10 attempts per email per 15 min
}


def _check(bucket: str, key: str):
    limit, window = LIMITS[bucket]
    store = _stores[bucket]
    now   = datetime.utcnow()
    store[key] = [t for t in store[key] if now - t < window]
    if len(store[key]) >= limit:
        wait = int((store[key][0] + window - now).total_seconds())
        raise HTTPException(
            status_code=429,
            detail=f"Too many attempts. Try again in {wait // 60}m {wait % 60}s.",
        )
    store[key].append(now)


def check_limit(bucket: str, request: Request, user_id: int | None = None):
    """For authenticated endpoints — keyed by user_id or IP."""
    key = f"u:{user_id}" if user_id else f"ip:{request.client.host}"
    _check(bucket, key)


def check_login_limit(request: Request, email: str):
    """For /auth/login — dual check: per IP and per email target."""
    _check("login_ip",    f"ip:{request.client.host}")
    _check("login_email", f"em:{email.lower().strip()}")


def get_rate_stats() -> dict:
    now = datetime.utcnow()
    result = {}
    for bucket, (limit, window) in LIMITS.items():
        store = _stores[bucket]
        active = {k: len([t for t in v if now - t < window]) for k, v in store.items() if v}
        result[bucket] = {
            "limit":          limit,
            "window_minutes": int(window.total_seconds() / 60),
            "active_keys":    len(active),
        }
    return result
