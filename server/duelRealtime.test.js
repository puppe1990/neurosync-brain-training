import test from 'node:test'
import assert from 'node:assert/strict'
import { api, createDuel, registerPlayer, result, withServer } from './duelTestSupport.js'

test('startDuel sets a synchronized countdown, requires both players and is idempotent', async () => {
  let nowMs = Date.parse('2026-12-28T22:00:00.000Z')
  await withServer(
    async (ctx) => {
      const host = await registerPlayer(ctx, 'Host')
      const guest = await registerPlayer(ctx, 'Guest')
      const stranger = await registerPlayer(ctx, 'Stranger')
      const created = await createDuel(ctx, host)
      const code = created.body.room.code

      const noAuth = await api(ctx, `/api/v1/duels/${code}/start`, { method: 'POST' })
      assert.equal(noAuth.status, 401)

      const alone = await api(ctx, `/api/v1/duels/${code}/start`, {
        method: 'POST',
        token: host.token,
      })
      assert.equal(alone.status, 409)
      assert.match(alone.body.error, /aguardando adversário/)

      await api(ctx, `/api/v1/duels/${code}/join`, { method: 'POST', token: guest.token })
      const outsider = await api(ctx, `/api/v1/duels/${code}/start`, {
        method: 'POST',
        token: stranger.token,
      })
      assert.equal(outsider.status, 403)
      assert.match(outsider.body.error, /não participa/)

      const started = await api(ctx, `/api/v1/duels/${code}/start`, {
        method: 'POST',
        token: host.token,
      })
      assert.equal(started.status, 200)
      const room = started.body.room
      assert.equal(room.status, 'starting')
      assert.ok(room.startedAt)
      assert.equal(
        Date.parse(room.startedAt) - Date.parse(room.serverNow),
        3000,
        'start must give a 3 second synchronized countdown',
      )

      const again = await api(ctx, `/api/v1/duels/${code}/start`, {
        method: 'POST',
        token: guest.token,
      })
      assert.equal(again.status, 200)
      assert.equal(again.body.room.startedAt, room.startedAt)

      nowMs += 2999
      const almost = await api(ctx, `/api/v1/duels/${code}`)
      assert.equal(almost.body.room.status, 'starting')

      nowMs += 1
      const playing = await api(ctx, `/api/v1/duels/${code}`)
      assert.equal(playing.body.room.status, 'playing')
      assert.equal(playing.body.room.host.progress, null)
    },
    { now: () => nowMs },
  )
})

test('live progress is validated, persisted, clamped and closed after finish', async () => {
  let nowMs = Date.parse('2026-12-28T22:00:00.000Z')
  await withServer(
    async (ctx) => {
      const host = await registerPlayer(ctx, 'Host')
      const guest = await registerPlayer(ctx, 'Guest')
      const stranger = await registerPlayer(ctx, 'Stranger')
      const created = await createDuel(ctx, host)
      const code = created.body.room.code
      await api(ctx, `/api/v1/duels/${code}/join`, { method: 'POST', token: guest.token })

      const tooEarly = await api(ctx, `/api/v1/duels/${code}/progress`, {
        method: 'POST',
        token: host.token,
        body: { solved: 1, mistakes: 0, score: 140 },
      })
      assert.equal(tooEarly.status, 409)
      assert.match(tooEarly.body.error, /ainda não começou/)

      await api(ctx, `/api/v1/duels/${code}/start`, { method: 'POST', token: host.token })
      nowMs += 3000

      const outsider = await api(ctx, `/api/v1/duels/${code}/progress`, {
        method: 'POST',
        token: stranger.token,
        body: { solved: 1, mistakes: 0, score: 140 },
      })
      assert.equal(outsider.status, 403)

      const badBody = await api(ctx, `/api/v1/duels/${code}/progress`, {
        method: 'POST',
        token: host.token,
        body: [],
      })
      assert.equal(badBody.status, 400)

      const hostProgress = await api(ctx, `/api/v1/duels/${code}/progress`, {
        method: 'POST',
        token: host.token,
        body: { solved: 8, mistakes: 2, score: 1200 },
      })
      assert.equal(hostProgress.status, 200)
      assert.deepEqual(
        {
          solved: hostProgress.body.room.host.progress.solved,
          mistakes: hostProgress.body.room.host.progress.mistakes,
          score: hostProgress.body.room.host.progress.score,
        },
        { solved: 8, mistakes: 2, score: 1200 },
      )
      assert.equal(hostProgress.body.room.guest.progress, null)

      const guestProgress = await api(ctx, `/api/v1/duels/${code}/progress`, {
        method: 'POST',
        token: guest.token,
        body: { solved: 5, mistakes: 1, score: 750 },
      })
      assert.equal(guestProgress.status, 200)
      assert.equal(guestProgress.body.room.guest.progress.solved, 5)
      assert.equal(guestProgress.body.room.host.progress.solved, 8)

      const clamped = await api(ctx, `/api/v1/duels/${code}/progress`, {
        method: 'POST',
        token: host.token,
        body: { solved: -5, mistakes: 99_999, score: 9_999_999 },
      })
      assert.equal(clamped.status, 200)
      assert.deepEqual(
        {
          solved: clamped.body.room.host.progress.solved,
          mistakes: clamped.body.room.host.progress.mistakes,
          score: clamped.body.room.host.progress.score,
        },
        { solved: 0, mistakes: 10_000, score: 1_000_000 },
      )

      const persisted = await api(ctx, `/api/v1/duels/${code}`)
      assert.equal(persisted.body.room.guest.progress.solved, 5)

      await api(ctx, `/api/v1/duels/${code}/result`, {
        method: 'POST',
        token: host.token,
        body: result(),
      })
      await api(ctx, `/api/v1/duels/${code}/result`, {
        method: 'POST',
        token: guest.token,
        body: result({ sessionPbs: 700 }),
      })
      const afterFinish = await api(ctx, `/api/v1/duels/${code}/progress`, {
        method: 'POST',
        token: host.token,
        body: { solved: 99, mistakes: 0, score: 9999 },
      })
      assert.equal(afterFinish.status, 409)
      assert.match(afterFinish.body.error, /encerrado/)
    },
    { now: () => nowMs },
  )
})

test('expired rooms refuse start and progress', async () => {
  let nowMs = Date.parse('2026-12-28T22:00:00.000Z')
  await withServer(
    async (ctx) => {
      const host = await registerPlayer(ctx, 'Host')
      const guest = await registerPlayer(ctx, 'Guest')
      const created = await createDuel(ctx, host)
      const code = created.body.room.code
      await api(ctx, `/api/v1/duels/${code}/join`, { method: 'POST', token: guest.token })
      nowMs += 2 * 60 * 60 * 1000 + 1

      const start = await api(ctx, `/api/v1/duels/${code}/start`, {
        method: 'POST',
        token: host.token,
      })
      assert.equal(start.status, 410)

      const progress = await api(ctx, `/api/v1/duels/${code}/progress`, {
        method: 'POST',
        token: host.token,
        body: { solved: 1, mistakes: 0, score: 140 },
      })
      assert.equal(progress.status, 410)
    },
    { now: () => nowMs },
  )
})

test('SSE stream sends initial room and pushes join, start and progress events', async () => {
  let nowMs = Date.parse('2026-12-28T22:00:00.000Z')
  await withServer(
    async (ctx) => {
      const host = await registerPlayer(ctx, 'Host')
      const guest = await registerPlayer(ctx, 'Guest')
      const created = await createDuel(ctx, host)
      const code = created.body.room.code

      const controller = new AbortController()
      const response = await fetch(`${ctx.baseUrl}/api/v1/duels/${code}/events`, {
        signal: controller.signal,
        headers: { accept: 'text/event-stream' },
      })
      assert.equal(response.status, 200)
      assert.match(response.headers.get('content-type') ?? '', /text\/event-stream/)
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      async function readUntil(pattern) {
        const deadline = Date.now() + 3000
        while (!buffer.includes(pattern)) {
          if (Date.now() > deadline)
            throw new Error(`SSE timeout waiting for ${pattern}: ${buffer}`)
          const chunk = await Promise.race([
            reader.read(),
            new Promise((_, reject) =>
              setTimeout(() => reject(new Error(`SSE read timeout for ${pattern}`)), 2000),
            ),
          ])
          if (chunk.done) break
          buffer += decoder.decode(chunk.value, { stream: true })
        }
        assert.ok(buffer.includes(pattern), `expected SSE buffer to include ${pattern}`)
      }

      try {
        await readUntil('"status":"waiting"')
        assert.match(buffer, /event: room/)

        await api(ctx, `/api/v1/duels/${code}/join`, { method: 'POST', token: guest.token })
        await readUntil('"status":"ready"')

        await api(ctx, `/api/v1/duels/${code}/start`, { method: 'POST', token: host.token })
        await readUntil('"status":"starting"')

        nowMs += 3000
        await api(ctx, `/api/v1/duels/${code}/progress`, {
          method: 'POST',
          token: guest.token,
          body: { solved: 4, mistakes: 1, score: 600 },
        })
        await readUntil('"solved":4')
        assert.match(buffer, /"status":"playing"/)
      } finally {
        controller.abort()
        await reader.cancel().catch(() => {})
      }

      const missing = await api(ctx, '/api/v1/duels/ZZZZZZ/events')
      assert.equal(missing.status, 404)
    },
    { now: () => nowMs },
  )
})
