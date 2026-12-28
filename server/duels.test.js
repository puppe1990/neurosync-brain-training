import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApp } from './app.js'
import { createRankingsStore } from './rankingsStore.js'

const BASE_PROFILE = {
  name: 'Atleta Teste',
  ageGroup: '25-34',
  education: 'Graduação',
  occupation: 'Tecnologia',
  focusGoal: 'Foco',
  publicRanking: true,
  calibrated: true,
}

async function startServer({ now } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'neurosync-duel-test-'))
  const store = createRankingsStore({ databasePath: join(dir, 'test.sqlite'), now })
  await store.init()
  const app = createApp({ store })
  const server = await new Promise((resolve) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener))
  })
  const { port } = server.address()
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    async cleanup() {
      await new Promise((resolve) => server.close(resolve))
      await store.close()
      rmSync(dir, { recursive: true, force: true })
    },
  }
}

async function withServer(run, options = {}) {
  const ctx = await startServer(options)
  try {
    await run(ctx)
  } finally {
    await ctx.cleanup()
  }
}

async function api(ctx, path, { method = 'GET', body, token } = {}) {
  const headers = {}
  if (body !== undefined) headers['content-type'] = 'application/json'
  if (token) headers.authorization = `Bearer ${token}`
  const response = await fetch(`${ctx.baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  const text = await response.text()
  let parsed
  try {
    parsed = text ? JSON.parse(text) : null
  } catch {
    parsed = text
  }
  return { status: response.status, body: parsed }
}

async function registerPlayer(ctx, name = 'Jogador') {
  const response = await api(ctx, '/api/v1/players', {
    method: 'POST',
    body: { profile: { ...BASE_PROFILE, name } },
  })
  assert.equal(response.status, 201, JSON.stringify(response.body))
  return response.body
}

async function createDuel(ctx, player, body = {}) {
  return api(ctx, '/api/v1/duels', { method: 'POST', token: player.token, body })
}

function result(overrides = {}) {
  return { score: 1500, accuracy: 0.9, sessionPbs: 640, timeSpentMs: 60000, ...overrides }
}

test('POST /api/v1/duels requires auth and creates a 6-char math-rush room', async () => {
  await withServer(async (ctx) => {
    const anonymous = await api(ctx, '/api/v1/duels', { method: 'POST', body: {} })
    assert.equal(anonymous.status, 401)

    const host = await registerPlayer(ctx, 'Lia Vega')
    const created = await createDuel(ctx, host, {})
    assert.equal(created.status, 201)
    const room = created.body.room
    assert.match(room.code, /^[A-HJ-NP-Z2-9]{6}$/)
    assert.equal(room.gameId, 'math-rush')
    assert.ok(Number.isInteger(room.seed) && room.seed >= 100000 && room.seed <= 999999)
    assert.equal(room.durationSeconds, 60)
    assert.equal(room.status, 'waiting')
    assert.equal(room.host.playerId, host.id)
    assert.equal(room.host.name, 'Lia Vega')
    assert.equal(room.host.finished, false)
    assert.equal(room.host.result, null)
    assert.equal(room.guest, null)
    assert.equal(room.winnerPlayerId, null)
    assert.equal(room.isDraw, false)
    assert.ok(Date.parse(room.expiresAt) > Date.parse(room.createdAt))
  })
})

test('POST /api/v1/duels rejects unsupported games', async () => {
  await withServer(async (ctx) => {
    const host = await registerPlayer(ctx)
    const created = await createDuel(ctx, host, { gameId: 'chess' })
    assert.equal(created.status, 400)
    assert.match(created.body.error, /jogo não suportado/)
  })
})

test('GET /api/v1/duels/:code reads a room publicly and normalizes lowercase codes', async () => {
  await withServer(async (ctx) => {
    const host = await registerPlayer(ctx, 'Host')
    const created = await createDuel(ctx, host)
    const code = created.body.room.code

    const fetched = await api(ctx, `/api/v1/duels/${code.toLowerCase()}`)
    assert.equal(fetched.status, 200)
    assert.equal(fetched.body.room.code, code)
    assert.equal(fetched.body.room.host.name, 'Host')

    const missing = await api(ctx, '/api/v1/duels/ZZZZZZ')
    assert.equal(missing.status, 404)
    assert.match(missing.body.error, /sala não encontrada/)

    const malformed = await api(ctx, '/api/v1/duels/!!')
    assert.equal(malformed.status, 404)
  })
})

test('joining a room fills guest once and rejects host, third player and missing rooms', async () => {
  await withServer(async (ctx) => {
    const host = await registerPlayer(ctx, 'Host')
    const guest = await registerPlayer(ctx, 'Guest')
    const third = await registerPlayer(ctx, 'Third')
    const created = await createDuel(ctx, host)
    const code = created.body.room.code

    const missing = await api(ctx, '/api/v1/duels/ZZZZZZ/join', {
      method: 'POST',
      token: guest.token,
    })
    assert.equal(missing.status, 404)

    const selfJoin = await api(ctx, `/api/v1/duels/${code}/join`, {
      method: 'POST',
      token: host.token,
    })
    assert.equal(selfJoin.status, 409)
    assert.match(selfJoin.body.error, /própria sala/)

    const joined = await api(ctx, `/api/v1/duels/${code}/join`, {
      method: 'POST',
      token: guest.token,
    })
    assert.equal(joined.status, 200)
    assert.equal(joined.body.room.status, 'ready')
    assert.equal(joined.body.room.guest.playerId, guest.id)
    assert.equal(joined.body.room.guest.name, 'Guest')
    assert.equal(joined.body.room.guest.finished, false)

    const rejoin = await api(ctx, `/api/v1/duels/${code}/join`, {
      method: 'POST',
      token: guest.token,
    })
    assert.equal(rejoin.status, 200)
    assert.equal(rejoin.body.room.guest.playerId, guest.id)

    const full = await api(ctx, `/api/v1/duels/${code}/join`, {
      method: 'POST',
      token: third.token,
    })
    assert.equal(full.status, 409)
    assert.match(full.body.error, /sala cheia/)
  })
})

test('results drive the room to finished and decide the winner by sessionPbs', async () => {
  await withServer(async (ctx) => {
    const host = await registerPlayer(ctx, 'Host')
    const guest = await registerPlayer(ctx, 'Guest')
    const created = await createDuel(ctx, host)
    const code = created.body.room.code
    await api(ctx, `/api/v1/duels/${code}/join`, { method: 'POST', token: guest.token })

    const hostResult = await api(ctx, `/api/v1/duels/${code}/result`, {
      method: 'POST',
      token: host.token,
      body: result({ score: 1600, accuracy: 0.9, sessionPbs: 640, timeSpentMs: 60000 }),
    })
    assert.equal(hostResult.status, 200)
    assert.equal(hostResult.body.room.host.finished, true)
    assert.equal(hostResult.body.room.host.result.sessionPbs, 640)
    assert.equal(hostResult.body.room.status, 'ready')
    assert.equal(hostResult.body.room.winnerPlayerId, null)

    const guestResult = await api(ctx, `/api/v1/duels/${code}/result`, {
      method: 'POST',
      token: guest.token,
      body: result({ score: 1800, accuracy: 0.95, sessionPbs: 700, timeSpentMs: 60000 }),
    })
    assert.equal(guestResult.status, 200)
    const room = guestResult.body.room
    assert.equal(room.status, 'finished')
    assert.equal(room.guest.finished, true)
    assert.equal(room.guest.result.score, 1800)
    assert.equal(room.winnerPlayerId, guest.id)
    assert.equal(room.isDraw, false)

    const fetched = await api(ctx, `/api/v1/duels/${code}`)
    assert.equal(fetched.body.room.status, 'finished')
    assert.equal(fetched.body.room.winnerPlayerId, guest.id)
  })
})

test('result submission enforces membership, auth and one result per player', async () => {
  await withServer(async (ctx) => {
    const host = await registerPlayer(ctx, 'Host')
    const guest = await registerPlayer(ctx, 'Guest')
    const stranger = await registerPlayer(ctx, 'Stranger')
    const created = await createDuel(ctx, host)
    const code = created.body.room.code
    await api(ctx, `/api/v1/duels/${code}/join`, { method: 'POST', token: guest.token })

    const noAuth = await api(ctx, `/api/v1/duels/${code}/result`, {
      method: 'POST',
      body: result(),
    })
    assert.equal(noAuth.status, 401)

    const notMember = await api(ctx, `/api/v1/duels/${code}/result`, {
      method: 'POST',
      token: stranger.token,
      body: result(),
    })
    assert.equal(notMember.status, 403)
    assert.match(notMember.body.error, /não participa/)

    const missing = await api(ctx, '/api/v1/duels/ZZZZZZ/result', {
      method: 'POST',
      token: host.token,
      body: result(),
    })
    assert.equal(missing.status, 404)

    const first = await api(ctx, `/api/v1/duels/${code}/result`, {
      method: 'POST',
      token: host.token,
      body: result(),
    })
    assert.equal(first.status, 200)

    const duplicate = await api(ctx, `/api/v1/duels/${code}/result`, {
      method: 'POST',
      token: host.token,
      body: result({ sessionPbs: 990 }),
    })
    assert.equal(duplicate.status, 409)
    assert.match(duplicate.body.error, /resultado já enviado/)

    const room = await api(ctx, `/api/v1/duels/${code}`)
    assert.equal(room.body.room.host.result.sessionPbs, 640)
  })
})

test('result payloads are clamped and validated', async () => {
  await withServer(async (ctx) => {
    const host = await registerPlayer(ctx)
    const created = await createDuel(ctx, host)
    const code = created.body.room.code

    const clamped = await api(ctx, `/api/v1/duels/${code}/result`, {
      method: 'POST',
      token: host.token,
      body: { score: 9_999_999, accuracy: 4, sessionPbs: 4000, timeSpentMs: -50 },
    })
    assert.equal(clamped.status, 200)
    assert.deepEqual(
      {
        score: clamped.body.room.host.result.score,
        accuracy: clamped.body.room.host.result.accuracy,
        sessionPbs: clamped.body.room.host.result.sessionPbs,
        timeSpentMs: clamped.body.room.host.result.timeSpentMs,
      },
      { score: 1_000_000, accuracy: 1, sessionPbs: 1000, timeSpentMs: 0 },
    )

    const badBody = await api(ctx, `/api/v1/duels/${code}/result`, {
      method: 'POST',
      token: host.token,
      body: [],
    })
    assert.equal(badBody.status, 400)
  })
})

test('tie-breaks: accuracy, then score, then faster time, then draw', async () => {
  await withServer(async (ctx) => {
    const host = await registerPlayer(ctx, 'Host')
    const guest = await registerPlayer(ctx, 'Guest')

    async function playRoom(hostResult, guestResult) {
      const created = await createDuel(ctx, host)
      const code = created.body.room.code
      await api(ctx, `/api/v1/duels/${code}/join`, { method: 'POST', token: guest.token })
      await api(ctx, `/api/v1/duels/${code}/result`, {
        method: 'POST',
        token: host.token,
        body: hostResult,
      })
      const done = await api(ctx, `/api/v1/duels/${code}/result`, {
        method: 'POST',
        token: guest.token,
        body: guestResult,
      })
      return done.body.room
    }

    const byAccuracy = await playRoom(
      result({ sessionPbs: 700, accuracy: 0.8, score: 1500 }),
      result({ sessionPbs: 700, accuracy: 0.9, score: 1400 }),
    )
    assert.equal(byAccuracy.winnerPlayerId, guest.id)

    const byScore = await playRoom(
      result({ sessionPbs: 700, accuracy: 0.9, score: 1400 }),
      result({ sessionPbs: 700, accuracy: 0.9, score: 1600 }),
    )
    assert.equal(byScore.winnerPlayerId, guest.id)

    const byTime = await playRoom(
      result({ sessionPbs: 700, accuracy: 0.9, score: 1500, timeSpentMs: 59000 }),
      result({ sessionPbs: 700, accuracy: 0.9, score: 1500, timeSpentMs: 60000 }),
    )
    assert.equal(byTime.winnerPlayerId, host.id)

    const draw = await playRoom(result(), result())
    assert.equal(draw.status, 'finished')
    assert.equal(draw.winnerPlayerId, null)
    assert.equal(draw.isDraw, true)
  })
})

test('expired rooms expose expired status and refuse join and results', async () => {
  let nowMs = Date.parse('2026-12-28T22:00:00.000Z')
  await withServer(
    async (ctx) => {
      const host = await registerPlayer(ctx, 'Host')
      const guest = await registerPlayer(ctx, 'Guest')
      const created = await createDuel(ctx, host)
      const code = created.body.room.code

      nowMs += 2 * 60 * 60 * 1000 + 1
      const fetched = await api(ctx, `/api/v1/duels/${code}`)
      assert.equal(fetched.status, 200)
      assert.equal(fetched.body.room.status, 'expired')

      const join = await api(ctx, `/api/v1/duels/${code}/join`, {
        method: 'POST',
        token: guest.token,
      })
      assert.equal(join.status, 410)
      assert.match(join.body.error, /expirada/)

      const submit = await api(ctx, `/api/v1/duels/${code}/result`, {
        method: 'POST',
        token: host.token,
        body: result(),
      })
      assert.equal(submit.status, 410)
    },
    { now: () => nowMs },
  )
})

test('creating a duel cleans up expired rooms from SQLite', async () => {
  let nowMs = Date.parse('2026-12-28T22:00:00.000Z')
  await withServer(
    async (ctx) => {
      const host = await registerPlayer(ctx, 'Host')
      const first = await createDuel(ctx, host)
      const code = first.body.room.code

      nowMs += 2 * 60 * 60 * 1000 + 1
      const second = await createDuel(ctx, host)
      assert.equal(second.status, 201)
      assert.notEqual(second.body.room.code, code)

      const old = await api(ctx, `/api/v1/duels/${code}`)
      assert.equal(old.status, 404)
    },
    { now: () => nowMs },
  )
})

test('partial rooms show waiting status when only the host finished or only host exists', async () => {
  await withServer(async (ctx) => {
    const host = await registerPlayer(ctx, 'Host')
    const created = await createDuel(ctx, host)
    const code = created.body.room.code

    const submitted = await api(ctx, `/api/v1/duels/${code}/result`, {
      method: 'POST',
      token: host.token,
      body: result(),
    })
    assert.equal(submitted.status, 200)
    assert.equal(submitted.body.room.status, 'waiting')
    assert.equal(submitted.body.room.host.finished, true)
    assert.equal(submitted.body.room.guest, null)
  })
})
