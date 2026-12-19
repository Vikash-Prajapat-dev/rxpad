/**
 * In-memory failed-attempt limiter. One app process serves a clinic, so this is
 * enough; counts reset when the app restarts.
 */
export function createLimiter(maxFailures = 5, windowMs = 15 * 60 * 1000) {
  const failures = new Map<string, { count: number; until: number }>();

  const current = (key: string, now: number) => {
    const entry = failures.get(key);
    if (entry && entry.until <= now) {
      failures.delete(key);
      return undefined;
    }
    return entry;
  };

  return {
    isBlocked: (key: string, now = Date.now()) =>
      (current(key, now)?.count ?? 0) >= maxFailures,
    fail(key: string, now = Date.now()) {
      // Keep memory bounded if someone tries many made-up phone numbers.
      if (failures.size > 10_000) failures.clear();
      const entry = current(key, now);
      failures.set(key, { count: (entry?.count ?? 0) + 1, until: now + windowMs });
    },
    reset: (key: string) => void failures.delete(key),
  };
}

// Server actions and route handlers can load separate copies of this module.
const shared = globalThis as unknown as { loginLimiter?: ReturnType<typeof createLimiter> };
export const loginLimiter = (shared.loginLimiter ??= createLimiter());
