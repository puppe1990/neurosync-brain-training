import test from 'node:test'
import assert from 'node:assert/strict'
import { createClient } from '@libsql/client'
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

async function startServer({ databasePath } = {}) {
  const dir = databasePath ? null : mkdtempSync(join(tmpdir(), 'neurosync-test-'))
  const dbPath = databasePath || join(dir, 'test.sqlite')
  const store = createRankingsStore({ databasePath: dbPath })
  await store.init()
  const app = createApp({ store })
  const server = await new Promise((resolve) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener))
  })
  const { port } = server.address()
  return {
    dir,
    databasePath: dbPath,
    store,
    server,
    baseUrl: `http://127.0.0.1:${port}`,
    async cleanup({ keepData = false } = {}) {
      await new Promise((resolve) => server.close(resolve))
      await store.close()
      if (dir && !keepData) rmSync(dir, { recursive: true, force: true })
    },
  }
}

async function withServer(run) {
  const ctx = await startServer()
  try {
    await run(ctx)
  } finally {
    await ctx.cleanup()
  }
}

async function api(ctx, path, { method = 'GET', body, token, rawBody } = {}) {
  const headers = {}
  if (body !== undefined || rawBody !== undefined) headers['content-type'] = 'application/json'
  if (token) headers.authorization = `Bearer ${token}`
  const response = await fetch(`${ctx.baseUrl}${path}`, {
    method,
    headers,
    body: rawBody !== undefined ? rawBody : body !== undefined ? JSON.stringify(body) : undefined,
  })
  const text = await response.text()
  let parsed
  try {
    parsed = text ? JSON.parse(text) : null
  } catch {
    parsed = text
  }
  return { status: response.status, body: parsed, headers: response.headers }
}

async function registerPlayer(ctx, profileOverrides = {}) {
  const profile = { ...BASE_PROFILE, ...profileOverrides }
  const response = await api(ctx, '/api/v1/players', { method: 'POST', body: { profile } })
  assert.equal(response.status, 201, `register failed: ${JSON.stringify(response.body)}`)
  return { ...response.body, profile }
}

function buildSnapshot(player, overrides = {}) {
  const { profile: profileOverrides, ...rest } = overrides
  return {
    profile: { ...player.profile, ...(profileOverrides ?? {}) },
    overallPbs: 0,
    dailyStreak: 0,
    sessionsCount: 0,
    gameRatings: {},
    sessions: [],
    ...rest,
  }
}

async function syncPlayer(ctx, player, overrides = {}) {
  const response = await api(ctx, '/api/v1/players/me', {
    method: 'PUT',
    token: player.token,
    body: buildSnapshot(player, overrides),
  })
  assert.equal(response.status, 200, `sync failed: ${JSON.stringify(response.body)}`)
  return response.body.player
}

function makeRating(overrides = {}) {
  return {
    pbs: 600,
    bestPbs: 650,
    adaptiveLevel: 6,
    gamesPlayed: 3,
    ...overrides,
  }
}

function makeSession(id, overrides = {}) {
  return {
    id,
    timestamp: '2026-12-28T18:00:00.000Z',
    overallPbsAfter: 650,
    result: {
      puzzleId: 'math-rush',
      category: 'Agilidade Mental',
      difficulty: 'ADAPTIVE',
      score: 1500,
      sessionPbs: 650,
      accuracy: 0.9,
      timeSpent: 42000,
      adaptiveLevelEnd: 7,
      ...overrides,
    },
  }
}

async function countRows(databasePath, table, playerId) {
  const client = createClient({ url: `file:${databasePath}` })
  try {
    const result = await client.execute({
      sql: `SELECT COUNT(*) AS total FROM ${table} WHERE player_id = ?`,
      args: [playerId],
    })
    return Number(result.rows[0]?.total ?? 0)
  } finally {
    client.close()
  }
}

test('POST /api/v1/players creates identity, normalizes profile and authenticates /me', async () => {
  await withServer(async (ctx) => {
    const created = await api(ctx, '/api/v1/players', {
      method: 'POST',
      body: {
        profile: {
          name: '  Ana   Maria  ',
          ageGroup: '35-44',
          education: 'Autodidata',
          occupation: 'Saúde',
          focusGoal: 'Memória',
          publicRanking: false,
          calibrated: true,
        },
      },
    })
    assert.equal(created.status, 201)
    assert.match(created.body.id, /^p_[0-9a-f]{12}$/)
    assert.match(created.body.token, /^ns_[0-9a-f]{48}$/)
    assert.equal(created.body.profile.name, 'Ana Maria')
    assert.equal(created.body.profile.publicRanking, false)

    const me = await api(ctx, '/api/v1/players/me', { token: created.body.token })
    assert.equal(me.status, 200)
    assert.equal(me.body.player.id, created.body.id)
    assert.equal(me.body.player.overallPbs, 0)
    assert.equal(me.body.player.profile.publicRanking, false)
    assert.deepEqual(me.body.player.gameRatings, {})
  })
})

test('POST /api/v1/players falls back to defaults for an empty profile', async () => {
  await withServer(async (ctx) => {
    const created = await api(ctx, '/api/v1/players', { method: 'POST', body: {} })
    assert.equal(created.status, 201)
    assert.equal(created.body.profile.name, 'Atleta Neural')
    assert.equal(created.body.profile.ageGroup, '25-34')
    assert.equal(created.body.profile.publicRanking, true)
    assert.equal(created.body.profile.calibrated, false)
  })
})

test('player endpoints require a valid bearer token', async () => {
  await withServer(async (ctx) => {
    const missing = await api(ctx, '/api/v1/players/me')
    assert.equal(missing.status, 401)
    const invalid = await api(ctx, '/api/v1/player/me', { token: 'ns_invalid' })
    assert.equal(invalid.status, 404)
    const badPut = await api(ctx, '/api/v1/players/me', {
      method: 'PUT',
      token: 'ns_invalid',
      body: buildSnapshot({ profile: BASE_PROFILE }),
    })
    assert.equal(badPut.status, 401)
    const noTokenPut = await api(ctx, '/api/v1/players/me', {
      method: 'PUT',
      body: buildSnapshot({ profile: BASE_PROFILE }),
    })
    assert.equal(noTokenPut.status, 401)
  })
})

test('PUT /api/v1/players/me stores clamped snapshot, ratings and deduped sessions', async () => {
  await withServer(async (ctx) => {
    const player = await registerPlayer(ctx)
    const snapshot = buildSnapshot(player, {
      profile: {
        name: 'Nome '.repeat(20),
        ageGroup: 'idade-invalida',
        publicRanking: true,
      },
      overallPbs: 9999,
      dailyStreak: -10,
      sessionsCount: 3,
      gameRatings: {
        'math-rush': makeRating({ pbs: 700, bestPbs: 650, adaptiveLevel: 99, gamesPlayed: 3 }),
        'grid-memory': makeRating({ pbs: 0, bestPbs: 0, gamesPlayed: 0, adaptiveLevel: 1 }),
        'puzzle-inexistente': makeRating({ pbs: 900 }),
      },
      sessions: [
        makeSession('sess-1'),
        makeSession('sess-2', { score: 1800, puzzleId: 'grid-memory', category: 'Memória' }),
        makeSession('sess-bad', { puzzleId: 'desconhecido' }),
        { id: 'sess-broken', timestamp: 'not-a-date', result: {} },
      ],
    })
    const saved = await api(ctx, '/api/v1/players/me', {
      method: 'PUT',
      token: player.token,
      body: snapshot,
    })
    assert.equal(saved.status, 200)
    const state = saved.body.player
    assert.equal(state.profile.name.length, 28)
    assert.equal(state.profile.ageGroup, '25-34')
    assert.equal(state.overallPbs, 1000)
    assert.equal(state.dailyStreak, 0)
    assert.equal(state.sessionsCount, 3)
    assert.equal(state.gameRatings['math-rush'].pbs, 700)
    assert.equal(state.gameRatings['math-rush'].bestPbs, 700)
    assert.equal(state.gameRatings['math-rush'].adaptiveLevel, 20)
    assert.equal(state.gameRatings['grid-memory'], undefined)
    assert.equal(state.gameRatings['puzzle-inexistente'], undefined)
    assert.equal(await countRows(ctx.databasePath, 'sessions', player.id), 2)

    await syncPlayer(ctx, player, { sessions: [makeSession('sess-1')] })
    assert.equal(await countRows(ctx.databasePath, 'sessions', player.id), 2)
  })
})

test('PUT rejects non-object bodies and invalid JSON with 400', async () => {
  await withServer(async (ctx) => {
    const player = await registerPlayer(ctx)
    const arrayBody = await api(ctx, '/api/v1/players/me', {
      method: 'PUT',
      token: player.token,
      body: [],
    })
    assert.equal(arrayBody.status, 400)
    assert.match(arrayBody.body.error, /objeto JSON/)

    const broken = await api(ctx, '/api/v1/players/me', {
      method: 'PUT',
      token: player.token,
      rawBody: '{"profile":',
    })
    assert.equal(broken.status, 400)
    assert.match(broken.body.error, /JSON inválido/)
  })
})

test('GET /api/v1/rankings orders the overall board and filters hidden/zero-game players', async () => {
  await withServer(async (ctx) => {
    const ana = await registerPlayer(ctx, { name: 'Ana', ageGroup: '25-34' })
    const bruno = await registerPlayer(ctx, { name: 'Bruno', ageGroup: '35-44' })
    const caio = await registerPlayer(ctx, { name: 'Caio', ageGroup: '25-34' })
    const dora = await registerPlayer(ctx, { name: 'Dora', ageGroup: '25-34' })
    const edu = await registerPlayer(ctx, { name: 'Edu', ageGroup: '25-34' })
    await syncPlayer(ctx, ana, { overallPbs: 700, sessionsCount: 5 })
    await syncPlayer(ctx, bruno, { overallPbs: 800, sessionsCount: 3 })
    await syncPlayer(ctx, caio, {
      overallPbs: 900,
      sessionsCount: 8,
      profile: { publicRanking: false },
    })
    await syncPlayer(ctx, edu, { overallPbs: 650, sessionsCount: 2 })
    assert.equal(dora.id.length > 0, true)

    const all = await api(ctx, '/api/v1/rankings?playerId=' + edu.id)
    assert.equal(all.status, 200)
    assert.equal(all.body.board, 'overall')
    assert.equal(all.body.ageGroup, null)
    assert.equal(all.body.total, 3)
    assert.deepEqual(
      all.body.entries.map((entry) => [entry.rank, entry.name, entry.pbs, entry.gamesPlayed]),
      [
        [1, 'Bruno', 800, 3],
        [2, 'Ana', 700, 5],
        [3, 'Edu', 650, 2],
      ],
    )
    assert.equal(all.body.me.rank, 3)
    assert.equal(all.body.me.name, 'Edu')

    const filtered = await api(
      ctx,
      `/api/v1/rankings?ageGroup=${encodeURIComponent('25-34')}&playerId=${ana.id}`,
    )
    assert.equal(filtered.body.total, 2)
    assert.deepEqual(
      filtered.body.entries.map((entry) => [entry.name, entry.pbs]),
      [
        ['Ana', 700],
        ['Edu', 650],
      ],
    )
    assert.equal(filtered.body.me.rank, 1)

    const topOne = await api(ctx, `/api/v1/rankings?limit=1&playerId=${edu.id}`)
    assert.equal(topOne.body.entries.length, 1)
    assert.equal(topOne.body.entries[0].name, 'Bruno')
    assert.equal(topOne.body.me.rank, 3)

    const hidden = await api(ctx, `/api/v1/rankings?playerId=${caio.id}`)
    assert.equal(hidden.body.me, null)
    assert.ok(hidden.body.entries.every((entry) => entry.name !== 'Caio'))

    const freshPlayer = await api(ctx, `/api/v1/rankings?playerId=${dora.id}`)
    assert.equal(freshPlayer.body.me, null)
  })
})

test('GET /api/v1/rankings validates board and ageGroup filters', async () => {
  await withServer(async (ctx) => {
    const badBoard = await api(ctx, '/api/v1/rankings?board=chess')
    assert.equal(badBoard.status, 400)
    assert.match(badBoard.body.error, /board inválido/)

    const badAge = await api(ctx, '/api/v1/rankings?ageGroup=99-100')
    assert.equal(badAge.status, 400)
    assert.match(badAge.body.error, /faixa etária inválida/)

    const clamped = await api(ctx, '/api/v1/rankings?limit=9999')
    assert.equal(clamped.status, 200)
    assert.equal(clamped.body.limit, 100)
  })
})

test('per-game ranking orders by game PBS with tie breaks and excludes other games', async () => {
  await withServer(async (ctx) => {
    const ana = await registerPlayer(ctx, { name: 'Ana' })
    const bruno = await registerPlayer(ctx, { name: 'Bruno' })
    const caio = await registerPlayer(ctx, { name: 'Caio' })
    const edu = await registerPlayer(ctx, { name: 'Edu' })

    await syncPlayer(ctx, ana, {
      overallPbs: 700,
      sessionsCount: 4,
      gameRatings: { 'math-rush': makeRating({ pbs: 720, bestPbs: 730, gamesPlayed: 3 }) },
    })
    await syncPlayer(ctx, bruno, {
      overallPbs: 700,
      sessionsCount: 4,
      gameRatings: { 'math-rush': makeRating({ pbs: 720, bestPbs: 730, gamesPlayed: 5 }) },
    })
    await syncPlayer(ctx, caio, {
      overallPbs: 800,
      sessionsCount: 1,
      gameRatings: { 'math-rush': makeRating({ pbs: 800, bestPbs: 800, gamesPlayed: 0 }) },
    })
    await syncPlayer(ctx, edu, {
      overallPbs: 600,
      sessionsCount: 2,
      gameRatings: { 'grid-memory': makeRating({ pbs: 900, bestPbs: 900, gamesPlayed: 2 }) },
    })

    const board = await api(ctx, `/api/v1/rankings?board=math-rush&playerId=${ana.id}`)
    assert.equal(board.status, 200)
    assert.equal(board.body.board, 'math-rush')
    assert.equal(board.body.total, 2)
    assert.deepEqual(
      board.body.entries.map((entry) => [entry.rank, entry.name, entry.pbs, entry.gamesPlayed]),
      [
        [1, 'Bruno', 720, 5],
        [2, 'Ana', 720, 3],
      ],
    )
    assert.equal(board.body.me.rank, 2)

    const otherGame = await api(ctx, `/api/v1/rankings?board=grid-memory&playerId=${ana.id}`)
    assert.equal(otherGame.body.total, 1)
    assert.equal(otherGame.body.entries[0].name, 'Edu')
    assert.equal(otherGame.body.me, null)
  })
})

test('resetting stats clears ratings and removes the player from rankings', async () => {
  await withServer(async (ctx) => {
    const player = await registerPlayer(ctx, { name: 'Zera' })
    await syncPlayer(ctx, player, {
      overallPbs: 680,
      sessionsCount: 2,
      gameRatings: { 'math-rush': makeRating({ pbs: 680, gamesPlayed: 2 }) },
      sessions: [makeSession('reset-1')],
    })
    const before = await api(ctx, '/api/v1/rankings?board=math-rush')
    assert.equal(before.body.total, 1)

    const reset = await syncPlayer(ctx, player, {
      overallPbs: 0,
      sessionsCount: 0,
      gameRatings: {},
      sessions: [],
    })
    assert.deepEqual(reset.gameRatings, {})
    const after = await api(ctx, '/api/v1/rankings?board=math-rush')
    assert.equal(after.body.total, 0)
    assert.equal(after.body.entries.length, 0)
  })
})

test('toggling publicRanking hides and restores the player without losing stats', async () => {
  await withServer(async (ctx) => {
    const player = await registerPlayer(ctx, { name: 'Privada' })
    await syncPlayer(ctx, player, { overallPbs: 750, sessionsCount: 1 })
    const visible = await api(ctx, `/api/v1/rankings?playerId=${player.id}`)
    assert.equal(visible.body.total, 1)
    assert.equal(visible.body.me.rank, 1)

    await syncPlayer(ctx, player, {
      overallPbs: 750,
      sessionsCount: 1,
      profile: { publicRanking: false },
    })
    const hidden = await api(ctx, `/api/v1/rankings?playerId=${player.id}`)
    assert.equal(hidden.body.total, 0)
    assert.equal(hidden.body.me, null)

    await syncPlayer(ctx, player, {
      overallPbs: 750,
      sessionsCount: 1,
      profile: { publicRanking: true },
    })
    const back = await api(ctx, `/api/v1/rankings?playerId=${player.id}`)
    assert.equal(back.body.total, 1)
    assert.equal(back.body.me.pbs, 750)
  })
})

test('SQLite persists players, snapshots and tokens across server restarts', async () => {
  const first = await startServer()
  let databasePath = first.databasePath
  try {
    const player = await registerPlayer(first, { name: 'Persistente' })
    await syncPlayer(first, player, {
      overallPbs: 777,
      sessionsCount: 4,
      gameRatings: { 'grid-memory': makeRating({ pbs: 700, gamesPlayed: 4 }) },
      sessions: [makeSession('persist-1', { puzzleId: 'grid-memory', category: 'Memória' })],
    })
    databasePath = first.databasePath
    await first.cleanup({ keepData: true })

    const second = await startServer({ databasePath })
    try {
      const ranking = await api(second, `/api/v1/rankings?board=grid-memory&playerId=${player.id}`)
      assert.equal(ranking.body.total, 1)
      assert.equal(ranking.body.entries[0].name, 'Persistente')
      assert.equal(ranking.body.entries[0].pbs, 700)
      assert.equal(ranking.body.me.rank, 1)

      const me = await api(second, '/api/v1/players/me', { token: player.token })
      assert.equal(me.status, 200)
      assert.equal(me.body.player.overallPbs, 777)
      assert.equal(me.body.player.sessionsCount, 4)
    } finally {
      await second.cleanup()
      rmSync(join(databasePath, '..'), { recursive: true, force: true })
    }
  } catch (error) {
    rmSync(join(databasePath, '..'), { recursive: true, force: true })
    throw error
  }
})

test('health and unknown API routes return JSON with no-store', async () => {
  await withServer(async (ctx) => {
    const health = await api(ctx, '/api/v1/health')
    assert.equal(health.status, 200)
    assert.deepEqual(health.body, { ok: true, database: 'sqlite' })
    assert.equal(health.headers.get('cache-control'), 'no-store')

    const missing = await api(ctx, '/api/v1/nao-existe')
    assert.equal(missing.status, 404)
    assert.match(missing.body.error, /rota de API não encontrada/)
  })
})
