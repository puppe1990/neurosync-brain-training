import test from 'node:test'
import assert from 'node:assert/strict'
import type { UserProfile } from '../types'
import { readIdentity, writeIdentity, type StorageLike } from './rankingsApi'
import {
  createDuel,
  fetchDuel,
  joinDuel,
  readDuelInviteCode,
  sendDuelProgress,
  startDuel,
  submitDuelResult,
  subscribeDuelEvents,
  DUEL_FIXED_LEVEL,
  type DuelRoom,
} from './duelApi'

function makeStorage(): StorageLike & { values: Map<string, string> } {
  const values = new Map<string, string>()
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value)
    },
    removeItem: (key) => {
      values.delete(key)
    },
  }
}

const profile: UserProfile = {
  name: 'Matheus',
  ageGroup: '25-34',
  education: 'Pós-Graduação',
  occupation: 'Tecnologia',
  focusGoal: 'Foco',
  calibrated: true,
  publicRanking: true,
}

function makeRoom(overrides: Partial<DuelRoom> = {}): DuelRoom {
  return {
    code: 'ABC234',
    gameId: 'math-rush',
    seed: 482913,
    durationSeconds: 60,
    status: 'waiting',
    createdAt: '2026-12-28T22:00:00.000Z',
    expiresAt: '2026-12-29T00:00:00.000Z',
    startedAt: null,
    serverNow: '2026-12-28T22:00:00.000Z',
    host: {
      playerId: 'p_host',
      name: 'Matheus',
      finished: false,
      result: null,
      progress: null,
    },
    guest: null,
    winnerPlayerId: null,
    isDraw: false,
    ...overrides,
  }
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

type FetchCall = { url: string; init?: RequestInit }

function mockFetch(handler: (url: string, init?: RequestInit) => Response) {
  const calls: FetchCall[] = []
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url =
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    calls.push({ url, init })
    return handler(url, init)
  }) as typeof fetch
  return { calls, fetchImpl }
}

test('DUEL_FIXED_LEVEL is the shared fixed math level', () => {
  assert.equal(DUEL_FIXED_LEVEL, 6)
})

test('readDuelInviteCode reads and normalizes a valid ?duelo= code', () => {
  assert.equal(readDuelInviteCode('?duelo=abc234'), 'ABC234')
  assert.equal(readDuelInviteCode('?foo=1&duelo=ZZZZZZ'), 'ZZZZZZ')
  assert.equal(readDuelInviteCode('?duelo=O0I1OO'), '')
  assert.equal(readDuelInviteCode('?duelo=ABC'), '')
  assert.equal(readDuelInviteCode(''), '')
})

test('createDuel registers the device first and posts the duel with bearer auth', async () => {
  const storage = makeStorage()
  const room = makeRoom()
  const { calls, fetchImpl } = mockFetch((url) => {
    if (url === '/api/v1/players') return jsonResponse({ id: 'p_new', token: 'ns_tok' }, 201)
    if (url === '/api/v1/duels') return jsonResponse({ room }, 201)
    return jsonResponse({ error: 'rota inesperada' }, 404)
  })

  const created = await createDuel(profile, { storage, fetchImpl })
  assert.deepEqual(created, room)
  assert.deepEqual(readIdentity(storage), { id: 'p_new', token: 'ns_tok' })
  assert.equal(calls.length, 2)
  assert.equal(calls[1].url, '/api/v1/duels')
  assert.equal(calls[1].init?.method, 'POST')
  const headers = calls[1].init?.headers as Record<string, string>
  assert.equal(headers.authorization, 'Bearer ns_tok')
  assert.deepEqual(JSON.parse(String(calls[1].init?.body)), { gameId: 'math-rush' })
})

test('createDuel sends the selected gameId', async () => {
  const storage = makeStorage()
  writeIdentity({ id: 'p_old', token: 'ns_old' }, storage)
  const { calls, fetchImpl } = mockFetch(() => jsonResponse({ room: makeRoom() }, 201))
  await createDuel(profile, { storage, fetchImpl, gameId: 'stroop-test' })
  assert.deepEqual(JSON.parse(String(calls[0].init?.body)), { gameId: 'stroop-test' })
})

test('createDuel reuses an existing identity without registering again', async () => {
  const storage = makeStorage()
  writeIdentity({ id: 'p_old', token: 'ns_old' }, storage)
  const { calls, fetchImpl } = mockFetch(() => jsonResponse({ room: makeRoom() }, 201))
  await createDuel(profile, { storage, fetchImpl })
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, '/api/v1/duels')
  const headers = calls[0].init?.headers as Record<string, string>
  assert.equal(headers.authorization, 'Bearer ns_old')
})

test('joinDuel normalizes the code and returns the ready room', async () => {
  const storage = makeStorage()
  writeIdentity({ id: 'p_guest', token: 'ns_guest' }, storage)
  const ready = makeRoom({
    status: 'ready',
    guest: { playerId: 'p_guest', name: 'Guest', finished: false, result: null, progress: null },
  })
  const { calls, fetchImpl } = mockFetch(() => jsonResponse({ room: ready }))
  const joined = await joinDuel('  abc234 ', profile, { storage, fetchImpl })
  assert.deepEqual(joined, ready)
  assert.equal(calls[0].url, '/api/v1/duels/ABC234/join')
  assert.equal(calls[0].init?.method, 'POST')
})

test('joinDuel surfaces the server error message for missing or full rooms', async () => {
  const storage = makeStorage()
  writeIdentity({ id: 'p_guest', token: 'ns_guest' }, storage)
  const { fetchImpl } = mockFetch(() => jsonResponse({ error: 'sala cheia: ABC234' }, 409))
  await assert.rejects(joinDuel('ABC234', profile, { storage, fetchImpl }), /sala cheia: ABC234/)
})

test('fetchDuel reads a room without authentication', async () => {
  const room = makeRoom()
  const { calls, fetchImpl } = mockFetch(() => jsonResponse({ room }))
  const fetched = await fetchDuel('abc234', fetchImpl)
  assert.deepEqual(fetched, room)
  assert.equal(calls[0].url, '/api/v1/duels/ABC234')
  assert.equal(calls[0].init?.method ?? 'GET', 'GET')
})

test('fetchDuel throws the API error message', async () => {
  const { fetchImpl } = mockFetch(() => jsonResponse({ error: 'sala não encontrada: ZZZZZZ' }, 404))
  await assert.rejects(fetchDuel('ZZZZZZ', fetchImpl), /sala não encontrada/)
})

test('submitDuelResult requires a stored identity and sends the result', async () => {
  const storage = makeStorage()
  await assert.rejects(
    submitDuelResult(
      'ABC234',
      { score: 10, accuracy: 1, sessionPbs: 50, timeSpentMs: 1000 },
      {
        storage,
        fetchImpl: fetch,
      },
    ),
    /identidade/,
  )

  writeIdentity({ id: 'p_host', token: 'ns_host' }, storage)
  const finished = makeRoom({
    status: 'finished',
    host: {
      playerId: 'p_host',
      name: 'Matheus',
      finished: true,
      progress: { solved: 10, mistakes: 1, score: 1500, updatedAt: '2026-12-28T22:00:50.000Z' },
      result: {
        score: 1500,
        accuracy: 0.9,
        sessionPbs: 640,
        timeSpentMs: 60000,
        finishedAt: '2026-12-28T22:01:00.000Z',
      },
    },
    guest: {
      playerId: 'p_guest',
      name: 'Guest',
      finished: true,
      progress: null,
      result: {
        score: 1400,
        accuracy: 0.85,
        sessionPbs: 620,
        timeSpentMs: 60000,
        finishedAt: '2026-12-28T22:01:02.000Z',
      },
    },
    winnerPlayerId: 'p_host',
  })
  const { calls, fetchImpl } = mockFetch(() => jsonResponse({ room: finished }))
  const result = await submitDuelResult(
    'abc234',
    { score: 1500, accuracy: 0.9, sessionPbs: 640, timeSpentMs: 60000 },
    { storage, fetchImpl },
  )
  assert.equal(result.status, 'finished')
  assert.equal(calls[0].url, '/api/v1/duels/ABC234/result')
  assert.equal(calls[0].init?.method, 'POST')
  const headers = calls[0].init?.headers as Record<string, string>
  assert.equal(headers.authorization, 'Bearer ns_host')
  assert.deepEqual(JSON.parse(String(calls[0].init?.body)), {
    score: 1500,
    accuracy: 0.9,
    sessionPbs: 640,
    timeSpentMs: 60000,
  })
})

test('submitDuelResult surfaces duplicate-result conflicts', async () => {
  const storage = makeStorage()
  writeIdentity({ id: 'p_host', token: 'ns_host' }, storage)
  const { fetchImpl } = mockFetch(() => jsonResponse({ error: 'resultado já enviado' }, 409))
  await assert.rejects(
    submitDuelResult(
      'ABC234',
      { score: 1, accuracy: 1, sessionPbs: 50, timeSpentMs: 1 },
      {
        storage,
        fetchImpl,
      },
    ),
    /resultado já enviado/,
  )
})

test('startDuel posts start with bearer auth and returns the starting room', async () => {
  const storage = makeStorage()
  writeIdentity({ id: 'p_guest', token: 'ns_guest' }, storage)
  const starting = makeRoom({
    status: 'starting',
    startedAt: '2026-12-28T22:00:03.000Z',
    serverNow: '2026-12-28T22:00:00.000Z',
    guest: { playerId: 'p_guest', name: 'Guest', finished: false, result: null, progress: null },
  })
  const { calls, fetchImpl } = mockFetch(() => jsonResponse({ room: starting }))
  const room = await startDuel('abc234', { storage, fetchImpl })
  assert.equal(room.status, 'starting')
  assert.equal(calls[0].url, '/api/v1/duels/ABC234/start')
  assert.equal(calls[0].init?.method, 'POST')
  const headers = calls[0].init?.headers as Record<string, string>
  assert.equal(headers.authorization, 'Bearer ns_guest')
})

test('startDuel surfaces the waiting-for-opponent error', async () => {
  const storage = makeStorage()
  writeIdentity({ id: 'p_host', token: 'ns_host' }, storage)
  const { fetchImpl } = mockFetch(() =>
    jsonResponse({ error: 'aguardando adversário entrar para começar' }, 409),
  )
  await assert.rejects(startDuel('ABC234', { storage, fetchImpl }), /aguardando adversário/)
})

test('sendDuelProgress posts clamped progress with bearer auth', async () => {
  const storage = makeStorage()
  writeIdentity({ id: 'p_host', token: 'ns_host' }, storage)
  const progress = { solved: 4, mistakes: 1, score: 600, updatedAt: '2026-12-28T22:00:10.000Z' }
  const updated = makeRoom({
    status: 'playing',
    startedAt: '2026-12-28T21:59:59.000Z',
    host: {
      playerId: 'p_host',
      name: 'Matheus',
      finished: false,
      result: null,
      progress,
    },
  })
  const { calls, fetchImpl } = mockFetch(() => jsonResponse({ room: updated }))
  const room = await sendDuelProgress(
    'ABC234',
    { solved: 4, mistakes: 1, score: 600 },
    {
      storage,
      fetchImpl,
    },
  )
  assert.equal(room.host.progress?.solved, 4)
  assert.equal(calls[0].url, '/api/v1/duels/ABC234/progress')
  assert.equal(calls[0].init?.method, 'POST')
  const headers = calls[0].init?.headers as Record<string, string>
  assert.equal(headers.authorization, 'Bearer ns_host')
  assert.deepEqual(JSON.parse(String(calls[0].init?.body)), {
    solved: 4,
    mistakes: 1,
    score: 600,
  })
})

test('sendDuelProgress requires a stored identity', async () => {
  const storage = makeStorage()
  await assert.rejects(
    sendDuelProgress('ABC234', { solved: 0, mistakes: 0, score: 0 }, { storage, fetchImpl: fetch }),
    /identidade/,
  )
})

test('subscribeDuelEvents listens to room events and closes cleanly', () => {
  const received: DuelRoom[] = []
  let closed = false
  const instances: FakeEventSource[] = []
  class FakeEventSource {
    url: string
    listeners: Record<string, Array<(event: MessageEvent) => void>> = {}
    onerror: (() => void) | null = null
    constructor(url: string) {
      this.url = url
      instances.push(this)
    }
    addEventListener(type: string, listener: (event: MessageEvent) => void) {
      this.listeners[type] = [...(this.listeners[type] ?? []), listener]
    }
    emit(type: string, data: string) {
      for (const listener of this.listeners[type] ?? []) {
        listener({ data } as MessageEvent)
      }
    }
    close() {
      closed = true
    }
  }
  const unsubscribe = subscribeDuelEvents(
    'abc234',
    { onRoom: (room) => received.push(room) },
    FakeEventSource as unknown as typeof EventSource,
  )
  const instance = instances[0]
  assert.ok(instance)
  assert.equal(instance.url, '/api/v1/duels/ABC234/events')
  const room = makeRoom()
  instance.emit('room', JSON.stringify({ room }))
  assert.deepEqual(received, [room])
  unsubscribe()
  assert.equal(closed, true)
})

test('subscribeDuelEvents is a no-op when EventSource is unavailable', () => {
  const unsubscribe = subscribeDuelEvents('ABC234', { onRoom: () => {} }, undefined)
  assert.equal(typeof unsubscribe, 'function')
  unsubscribe()
})
