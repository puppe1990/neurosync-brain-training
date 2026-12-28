import assert from 'node:assert/strict'
import { createClient } from '@libsql/client'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApp } from './app.js'
import { createRankingsStore } from './rankingsStore.js'

export const BASE_PROFILE = {
  name: 'Atleta Teste',
  ageGroup: '25-34',
  education: 'Graduação',
  occupation: 'Tecnologia',
  focusGoal: 'Foco',
  publicRanking: true,
  calibrated: true,
}

export async function startServer({ databasePath } = {}) {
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

export async function withServer(run) {
  const ctx = await startServer()
  try {
    await run(ctx)
  } finally {
    await ctx.cleanup()
  }
}

export async function api(ctx, path, { method = 'GET', body, token, rawBody } = {}) {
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

export async function registerPlayer(ctx, profileOverrides = {}) {
  const profile = { ...BASE_PROFILE, ...profileOverrides }
  const response = await api(ctx, '/api/v1/players', { method: 'POST', body: { profile } })
  assert.equal(response.status, 201, `register failed: ${JSON.stringify(response.body)}`)
  return { ...response.body, profile }
}

export function buildSnapshot(player, overrides = {}) {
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

export async function syncPlayer(ctx, player, overrides = {}) {
  const response = await api(ctx, '/api/v1/players/me', {
    method: 'PUT',
    token: player.token,
    body: buildSnapshot(player, overrides),
  })
  assert.equal(response.status, 200, `sync failed: ${JSON.stringify(response.body)}`)
  return response.body.player
}

export function makeRating(overrides = {}) {
  return {
    pbs: 600,
    bestPbs: 650,
    adaptiveLevel: 6,
    gamesPlayed: 3,
    ...overrides,
  }
}

export function makeSession(id, overrides = {}) {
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

export async function countRows(databasePath, table, playerId) {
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
