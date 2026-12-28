import AppError from "../utils/AppError.js";

const windows = new Map();
const MAX_KEYS = 20_000;

export function rateLimit({ max = 600, windowMs = 60_000 } = {}) {
  return (req, res, next) => {
    const now = Date.now();
    // Keep one busy endpoint from consuming the budget for every API route.
    const pathname = req.originalUrl.split("?", 1)[0];
    const key = `${req.ip}:${req.method}:${pathname}`;
    let state = windows.get(key);
    if (!state || now >= state.resetAt) state = { count: 0, resetAt: now + windowMs };
    state.count += 1;
    windows.set(key, state);

    if (windows.size > MAX_KEYS) {
      for (const [entryKey, entry] of windows) if (now >= entry.resetAt) windows.delete(entryKey);
      while (windows.size > MAX_KEYS) windows.delete(windows.keys().next().value);
    }

    res.set("RateLimit-Limit", String(max));
    res.set("RateLimit-Remaining", String(Math.max(0, max - state.count)));
    res.set("RateLimit-Reset", String(Math.ceil(state.resetAt / 1000)));
    if (state.count > max) {
      res.set("Retry-After", String(Math.max(1, Math.ceil((state.resetAt - now) / 1000))));
      return next(new AppError("Too many requests to this endpoint. Please try again shortly.", { code: "RATE_LIMITED", statusCode: 429 }));
    }
    next();
  };
}
