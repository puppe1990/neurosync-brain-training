import express from 'express'
import { DuelError } from './errors.js'
import { createDuelBroadcaster } from './duelEvents.js'
import { normalizeDuelCode } from './duelRules.js'
import { createRateLimiter } from './rateLimit.js'
import {
  ValidationError,
  normalizeAgeGroup,
  normalizeBoard,
  normalizeDuelProgress,
  normalizeDuelResult,
  normalizeLimit,
  normalizePlayerId,
  normalizeSnapshot,
} from './validate.js'

function bearerToken(req) {
  const header = req.headers.authorization
  if (typeof header !== 'string') return null
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim())
  return match ? match[1] : null
}

function createPlayerAuth(store) {
  return async function requirePlayer(req, res, next) {
    const token = bearerToken(req)
    if (!token) {
      return res.status(401).json({ error: 'token do jogador ausente' })
    }
    const player = await store.getPlayerByToken(token)
    if (!player) {
      return res.status(401).json({ error: 'token do jogador inválido' })
    }
    req.player = player
    return next()
  }
}

function apiErrorHandler(error, _req, res, _next) {
  if (res.headersSent) return
  if (error instanceof ValidationError) {
    res.status(400).json({ error: error.message })
    return
  }
  if (error instanceof DuelError) {
    res.status(error.status).json({ error: error.message })
    return
  }
  if (error?.type === 'entity.too.large') {
    res.status(413).json({ error: 'corpo da requisição muito grande' })
    return
  }
  if (error instanceof SyntaxError && error.status === 400) {
    res.status(400).json({ error: 'JSON inválido no corpo da requisição' })
    return
  }
  console.error('[api] erro inesperado', error)
  res.status(500).json({ error: 'erro interno do servidor' })
}

function registerPlayerRoutes(app, store, requirePlayer) {
  app.post('/api/v1/players', async (req, res) => {
    const created = await store.createPlayer(req.body?.profile ?? {})
    res.status(201).json(created)
  })

  app.get('/api/v1/players/me', requirePlayer, async (req, res) => {
    const player = await store.getPlayerState(req.player.id)
    res.json({ player })
  })

  app.put('/api/v1/players/me', requirePlayer, async (req, res) => {
    const snapshot = normalizeSnapshot(req.body)
    await store.saveSnapshot(req.player.id, snapshot)
    const player = await store.getPlayerState(req.player.id)
    res.json({ player })
  })
}

function registerRankingRoutes(app, store) {
  app.get('/api/v1/rankings', async (req, res) => {
    const board = normalizeBoard(req.query.board)
    const ageGroup = normalizeAgeGroup(req.query.ageGroup)
    const limit = normalizeLimit(req.query.limit)
    const playerId = normalizePlayerId(req.query.playerId)
    const rankings = await store.getRankings({ board, ageGroup, limit, playerId })
    res.json(rankings)
  })

  app.get('/api/v1/health', (_req, res) => {
    res.json({ ok: true, database: 'sqlite' })
  })
}

function duelCodeOrNotFound(rawCode) {
  const code = normalizeDuelCode(rawCode)
  if (!code) throw new DuelError(404, `sala não encontrada: ${rawCode}`)
  return code
}

function registerDuelRoutes(app, store, requirePlayer, broadcaster) {
  function publishRoom(room) {
    broadcaster.publish(room.code, { room })
  }

  app.post('/api/v1/duels', requirePlayer, async (req, res) => {
    const gameId = typeof req.body?.gameId === 'string' ? req.body.gameId : 'math-rush'
    const room = await store.createDuel({ hostPlayerId: req.player.id, gameId })
    res.status(201).json({ room })
  })

  app.get('/api/v1/duels/:code', async (req, res) => {
    const code = duelCodeOrNotFound(req.params.code)
    const room = await store.getDuel(code)
    if (!room) throw new DuelError(404, `sala não encontrada: ${req.params.code}`)
    res.json({ room })
  })

  app.get('/api/v1/duels/:code/events', async (req, res) => {
    const code = duelCodeOrNotFound(req.params.code)
    const room = await store.getDuel(code)
    if (!room) throw new DuelError(404, `sala não encontrada: ${req.params.code}`)
    res.status(200)
    res.set({
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    })
    res.flushHeaders?.()
    res.write(`event: room\ndata: ${JSON.stringify({ room })}\n\n`)
    const unsubscribe = broadcaster.subscribe(code, (message) => res.write(message))
    const heartbeat = setInterval(() => res.write(': ping\n\n'), 15_000)
    heartbeat.unref?.()
    req.on('close', () => {
      clearInterval(heartbeat)
      unsubscribe()
    })
  })

  app.post('/api/v1/duels/:code/join', requirePlayer, async (req, res) => {
    const code = duelCodeOrNotFound(req.params.code)
    const room = await store.joinDuel(code, req.player.id)
    publishRoom(room)
    res.json({ room })
  })

  app.post('/api/v1/duels/:code/start', requirePlayer, async (req, res) => {
    const code = duelCodeOrNotFound(req.params.code)
    const room = await store.startDuel(code, req.player.id)
    publishRoom(room)
    res.json({ room })
  })

  app.post('/api/v1/duels/:code/progress', requirePlayer, async (req, res) => {
    const code = duelCodeOrNotFound(req.params.code)
    const progress = normalizeDuelProgress(req.body)
    const room = await store.updateDuelProgress(code, req.player.id, progress)
    publishRoom(room)
    res.json({ room })
  })

  app.post('/api/v1/duels/:code/result', requirePlayer, async (req, res) => {
    const code = duelCodeOrNotFound(req.params.code)
    const result = normalizeDuelResult(req.body)
    const room = await store.submitDuelResult(code, req.player.id, result)
    publishRoom(room)
    res.json({ room })
  })
}

export function createApp({ store, broadcaster = createDuelBroadcaster() }) {
  const app = express()
  app.disable('x-powered-by')
  // The app sits behind Caddy on loopback; trust its X-Forwarded-For for rate limits.
  app.set('trust proxy', 1)
  app.use(express.json({ limit: '256kb' }))
  app.use('/api', createRateLimiter({ windowMs: 60_000, max: 180 }))
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })

  const requirePlayer = createPlayerAuth(store)
  registerPlayerRoutes(app, store, requirePlayer)
  registerRankingRoutes(app, store)
  registerDuelRoutes(app, store, requirePlayer, broadcaster)

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'rota de API não encontrada' })
  })
  app.use(apiErrorHandler)
  return app
}
