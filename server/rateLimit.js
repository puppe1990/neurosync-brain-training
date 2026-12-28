export function createRateLimiter({ windowMs = 60_000, max = 180 } = {}) {
  const clients = new Map()

  function forgetOldEntries(now) {
    if (clients.size < 5000) return
    for (const [key, entry] of clients) {
      if (now - entry.start >= windowMs) clients.delete(key)
    }
  }

  return function rateLimit(req, res, next) {
    const key = req.ip || req.socket?.remoteAddress || 'unknown'
    const now = Date.now()
    const current = clients.get(key)
    const entry = !current || now - current.start >= windowMs ? { start: now, count: 0 } : current
    entry.count += 1
    clients.set(key, entry)
    forgetOldEntries(now)

    if (entry.count > max) {
      const retryAfter = Math.ceil((entry.start + windowMs - now) / 1000)
      res.set('Retry-After', String(Math.max(1, retryAfter)))
      return res.status(429).json({ error: 'muitas requisições; tente novamente em instantes' })
    }
    return next()
  }
}
