import { ApiError } from "../utils/ApiError.js";

// Bounded, per-process fixed-window throttling for authentication requests.
// Deployments with multiple instances should use a shared rate-limit store.
export function authRateLimit({ limit = 30, windowMs = 15 * 60_000 } = {}) {
    const buckets = new Map();
    let lastSweep = 0;
    return (req, res, next) => {
        const now = Date.now();
        if (now - lastSweep >= 60_000) {
            for (const [key, bucket] of buckets) {
                if (bucket.until <= now) buckets.delete(key);
            }
            lastSweep = now;
        }
        const key = req.ip || req.socket.remoteAddress || "unknown";
        let bucket = buckets.get(key);
        if (!bucket || bucket.until <= now) {
            if (!bucket && buckets.size >= 10_000) return next(new ApiError(429, "Please retry later"));
            bucket = { count: 0, until: now + windowMs };
            buckets.set(key, bucket);
        }
        if (++bucket.count > limit) {
            res.set("Retry-After", String(Math.ceil((bucket.until - now) / 1000)));
            return next(new ApiError(429, "Too many attempts; please retry later"));
        }
        next();
    };
}
