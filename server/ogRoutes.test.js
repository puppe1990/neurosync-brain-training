import test from 'node:test'
import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createApp } from './app.js'
import { registerSiteRoutes } from './siteRoutes.js'
import { createRankingsStore } from './rankingsStore.js'

const indexTemplatePath = fileURLToPath(new URL('../index.html', import.meta.url))

async function startSite() {
  const dir = mkdtempSync(join(tmpdir(), 'neurosync-site-test-'))
  const distDir = join(dir, 'dist')
  mkdirSync(distDir, { recursive: true })
  copyFileSync(indexTemplatePath, join(distDir, 'index.html'))
  writeFileSync(join(distDir, 'robots.txt'), 'User-agent: *\nAllow: /\n')
  const store = createRankingsStore({ databasePath: join(dir, 'test.sqlite') })
  await store.init()
  const app = createApp({ store })
  registerSiteRoutes(app, { distDir, store })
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

async function withSite(run) {
  const ctx = await startSite()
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
  return { status: response.status, body: parsed, text, headers: response.headers }
}

async function createRoom(ctx) {
  const profile = {
    name: 'Lia Vega',
    ageGroup: '25-34',
    education: 'Graduação',
    occupation: 'Tecnologia',
    focusGoal: 'Foco',
    publicRanking: true,
    calibrated: true,
  }
  const host = await api(ctx, '/api/v1/players', { method: 'POST', body: { profile } })
  const room = await api(ctx, '/api/v1/duels', {
    method: 'POST',
    token: host.body.token,
    body: { gameId: 'math-rush' },
  })
  return room.body.room
}

test('GET /?duelo=CODE injects the custom invite Open Graph preview', async () => {
  await withSite(async (ctx) => {
    const room = await createRoom(ctx)
    const page = await api(ctx, `/?duelo=${room.code.toLowerCase()}`)
    assert.equal(page.status, 200)
    assert.match(page.text, /<title>Lia Vega te desafiou no NeuroSync<\/title>/)
    assert.match(page.text, /property="og:title" content="Lia Vega te desafiou no NeuroSync"/)
    assert.match(
      page.text,
      new RegExp(`property="og:image" content="${ctx.baseUrl}/og/duel/${room.code}\\.png"`),
    )
    assert.match(
      page.text,
      new RegExp(`property="og:url" content="${ctx.baseUrl}/\\?duelo=${room.code}"`),
    )
    assert.match(page.text, /name="twitter:image"/)
  })
})

test('GET / and unknown duel codes keep the default site preview', async () => {
  await withSite(async (ctx) => {
    const home = await api(ctx, '/')
    assert.equal(home.status, 200)
    assert.match(home.text, /neurosync-brain-training\.sites\.gestaobem\.com\/og\.jpg/)
    assert.doesNotMatch(home.text, /te desafiou no NeuroSync/)

    const unknown = await api(ctx, '/?duelo=ZZZZZZ')
    assert.equal(unknown.status, 200)
    assert.match(unknown.text, /neurosync-brain-training\.sites\.gestaobem\.com\/og\.jpg/)
    assert.doesNotMatch(unknown.text, /te desafiou no NeuroSync/)

    const invalid = await api(ctx, '/?duelo=abc')
    assert.equal(invalid.status, 200)
    assert.match(invalid.text, /\/og\.jpg/)
  })
})

test('GET /og/duel/:code.png returns a rendered PNG invite image', async () => {
  await withSite(async (ctx) => {
    const room = await createRoom(ctx)
    const response = await fetch(`${ctx.baseUrl}/og/duel/${room.code.toLowerCase()}.png`)
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('content-type'), 'image/png')
    assert.match(response.headers.get('cache-control') ?? '', /public/)
    const bytes = new Uint8Array(await response.arrayBuffer())
    assert.ok(bytes.length > 5000, `png too small: ${bytes.length}`)
    assert.deepEqual([...bytes.slice(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

    const missing = await api(ctx, '/og/duel/ZZZZZZ.png')
    assert.equal(missing.status, 404)
  })
})

test('site routes keep serving static assets and the SPA fallback', async () => {
  await withSite(async (ctx) => {
    const asset = await api(ctx, '/robots.txt')
    assert.equal(asset.status, 200)
    assert.match(asset.text, /User-agent/)

    const fallback = await api(ctx, '/qualquer-rota')
    assert.equal(fallback.status, 200)
    assert.match(fallback.text, /<div id="root"><\/div>/)

    const missingAsset = await api(ctx, '/assets/nao-existe.js')
    assert.equal(missingAsset.status, 404)
  })
})
