import assert from 'node:assert/strict'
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

export async function startServer({ now } = {}) {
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

export async function withServer(run, options = {}) {
  const ctx = await startServer(options)
  try {
    await run(ctx)
  } finally {
    await ctx.cleanup()
  }
}

export async function api(ctx, path, { method = 'GET', body, token } = {}) {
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

export async function registerPlayer(ctx, name = 'Jogador') {
  const response = await api(ctx, '/api/v1/players', {
    method: 'POST',
    body: { profile: { ...BASE_PROFILE, name } },
  })
  assert.equal(response.status, 201, JSON.stringify(response.body))
  return response.body
}

export async function createDuel(ctx, player, body = {}) {
  return api(ctx, '/api/v1/duels', { method: 'POST', token: player.token, body })
}

export function result(overrides = {}) {
  return { score: 1500, accuracy: 0.9, sessionPbs: 640, timeSpentMs: 60000, ...overrides }
}
