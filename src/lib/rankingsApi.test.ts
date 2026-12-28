import test from 'node:test'
import assert from 'node:assert/strict'
import type { PuzzleResult, TrainingSession, UserStats } from '../types'
import {
  IDENTITY_STORAGE_KEY,
  buildSnapshotPayload,
  fetchPublicRankings,
  readIdentity,
  syncPlayerStats,
  writeIdentity,
  type StorageLike,
} from './rankingsApi'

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

function makeResult(overrides: Partial<PuzzleResult> = {}): PuzzleResult {
  return {
    puzzleId: 'math-rush',
    category: 'Agilidade Mental',
    categories: ['Agilidade Mental', 'Resolução de Problemas'],
    difficulty: 'ADAPTIVE',
    adaptiveLevelStart: 5,
    adaptiveLevelEnd: 6,
    score: 1500,
    sessionPbs: 650,
    pbsDelta: 12,
    gamePbsDelta: 20,
    timeSpent: 42000,
    accuracy: 0.9,
    timestamp: '2026-12-28T18:00:00.000Z',
    ...overrides,
  }
}

function makeSession(index: number, result?: PuzzleResult): TrainingSession {
  return {
    id: `sess-${index}`,
    timestamp: `2026-12-${String((index % 27) + 1).padStart(2, '0')}T18:00:00.000Z`,
    results: result ? [result] : [],
    overallPbsAfter: 600 + index,
  }
}

function makeStats(overrides: Partial<UserStats> = {}): UserStats {
  return {
    sessions: [makeSession(1, makeResult())],
    bestScores: { 'math-rush': 1500 },
    gameRatings: {
      'math-rush': {
        puzzleId: 'math-rush',
        pbs: 650,
        bestPbs: 700,
        adaptiveLevel: 6,
        gamesPlayed: 2,
        history: [600, 650],
        lastDelta: 50,
      },
      'grid-memory': {
        puzzleId: 'grid-memory',
        pbs: 0,
        bestPbs: 0,
        adaptiveLevel: 3,
        gamesPlayed: 0,
        history: [],
        lastDelta: 0,
      },
    },
    overallPbs: 650,
    dailyStreak: 4,
    lastChallengeDate: '2026-12-28',
    profile: {
      name: 'Ana',
      ageGroup: '25-34',
      education: 'Graduação',
      occupation: 'Tecnologia',
      focusGoal: 'Foco',
      calibrated: true,
      publicRanking: true,
    },
    unlockedAchievements: ['calibrated'],
    ...overrides,
  }
}

test('identity storage round-trips and rejects corrupt values', () => {
  const storage = makeStorage()
  assert.equal(readIdentity(storage), null)
  storage.setItem(IDENTITY_STORAGE_KEY, '{broken')
  assert.equal(readIdentity(storage), null)
  storage.setItem(IDENTITY_STORAGE_KEY, JSON.stringify({ id: 'p_1', token: '' }))
  assert.equal(readIdentity(storage), null)
  const identity = writeIdentity({ id: 'p_1', token: 'ns_abc' }, storage)
  assert.deepEqual(identity, { id: 'p_1', token: 'ns_abc' })
  assert.deepEqual(readIdentity(storage), identity)
})

test('buildSnapshotPayload strips local-only fields and empty ratings', () => {
  const payload = buildSnapshotPayload(makeStats())
  assert.equal(payload.overallPbs, 650)
  assert.equal(payload.dailyStreak, 4)
  assert.equal(payload.sessionsCount, 1)
  assert.deepEqual(payload.gameRatings, {
    'math-rush': { pbs: 650, bestPbs: 700, adaptiveLevel: 6, gamesPlayed: 2 },
  })
  assert.equal('grid-memory' in payload.gameRatings, false)
  assert.equal(payload.profile.publicRanking, true)
  assert.deepEqual(payload.sessions, [
    {
      id: 'sess-1',
      timestamp: '2026-12-02T18:00:00.000Z',
      overallPbsAfter: 601,
      result: {
        puzzleId: 'math-rush',
        category: 'Agilidade Mental',
        difficulty: 'ADAPTIVE',
        score: 1500,
        sessionPbs: 650,
        accuracy: 0.9,
        timeSpent: 42000,
        adaptiveLevelEnd: 6,
      },
    },
  ])
})

test('buildSnapshotPayload keeps at most the latest 100 sessions and drops empty ones', () => {
  const sessions = Array.from({ length: 105 }, (_, index) =>
    makeSession(index, index === 104 ? undefined : makeResult()),
  )
  const payload = buildSnapshotPayload(makeStats({ sessions }))
  assert.equal(payload.sessionsCount, 105)
  assert.equal(payload.sessions.length, 99)
  assert.equal(payload.sessions[0].id, 'sess-5')
  assert.equal(payload.sessions.at(-1)?.id, 'sess-103')
})

test('syncPlayerStats registers on first sync and stores the identity', async () => {
  const storage = makeStorage()
  const calls: Array<{ url: string; init?: RequestInit }> = []
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input)
    calls.push({ url, init })
    if (url === '/api/v1/players') {
      return new Response(JSON.stringify({ id: 'p_new', token: 'ns_secret' }), { status: 201 })
    }
    return new Response(JSON.stringify({ player: {} }), { status: 200 })
  }) as typeof fetch

  const identity = await syncPlayerStats(makeStats(), { storage, fetchImpl })
  assert.deepEqual(identity, { id: 'p_new', token: 'ns_secret' })
  assert.deepEqual(readIdentity(storage), identity)
  assert.equal(calls.length, 2)
  assert.equal(calls[0].url, '/api/v1/players')
  assert.equal(calls[0].init?.method, 'POST')
  assert.equal(calls[1].url, '/api/v1/players/me')
  assert.equal(calls[1].init?.method, 'PUT')
  const headers = calls[1].init?.headers as Record<string, string>
  assert.equal(headers.authorization, 'Bearer ns_secret')
  const sent = JSON.parse(String(calls[1].init?.body))
  assert.equal(sent.overallPbs, 650)
  assert.equal(sent.sessions.length, 1)
})

test('syncPlayerStats reuses an existing identity without registering again', async () => {
  const storage = makeStorage()
  writeIdentity({ id: 'p_old', token: 'ns_old' }, storage)
  let posts = 0
  let puts = 0
  const fetchImpl = (async (input: string | URL | Request) => {
    if (String(input) === '/api/v1/players') posts++
    else puts++
    return new Response('{}', { status: 200 })
  }) as typeof fetch

  const identity = await syncPlayerStats(makeStats(), { storage, fetchImpl })
  assert.deepEqual(identity, { id: 'p_old', token: 'ns_old' })
  assert.equal(posts, 0)
  assert.equal(puts, 1)
})

test('syncPlayerStats claims a new identity when the stored token is rejected', async () => {
  const storage = makeStorage()
  writeIdentity({ id: 'p_stale', token: 'ns_stale' }, storage)
  let puts = 0
  const fetchImpl = (async (input: string | URL | Request) => {
    if (String(input) === '/api/v1/players') {
      return new Response(JSON.stringify({ id: 'p_fresh', token: 'ns_fresh' }), { status: 201 })
    }
    puts++
    return puts === 1
      ? new Response(JSON.stringify({ error: 'token inválido' }), { status: 401 })
      : new Response('{}', { status: 200 })
  }) as typeof fetch

  const identity = await syncPlayerStats(makeStats(), { storage, fetchImpl })
  assert.deepEqual(identity, { id: 'p_fresh', token: 'ns_fresh' })
  assert.deepEqual(readIdentity(storage), identity)
  assert.equal(puts, 2)
})

test('syncPlayerStats throws when the snapshot cannot be saved', async () => {
  const storage = makeStorage()
  writeIdentity({ id: 'p_old', token: 'ns_old' }, storage)
  const fetchImpl = (async () => new Response('{}', { status: 500 })) as typeof fetch
  await assert.rejects(syncPlayerStats(makeStats(), { storage, fetchImpl }), /sincronizar/)
})

test('fetchPublicRankings builds query parameters and parses the response', async () => {
  const seen: string[] = []
  const responseBody = {
    board: 'stroop-test',
    ageGroup: '25-34',
    limit: 10,
    total: 1,
    entries: [],
    me: null,
  }
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    seen.push(`${String(input)}|${init?.signal ? 'signal' : 'no-signal'}`)
    return new Response(JSON.stringify(responseBody), { status: 200 })
  }) as typeof fetch
  const controller = new AbortController()
  const result = await fetchPublicRankings(
    { board: 'stroop-test', ageGroup: '25-34', limit: 10, playerId: 'p_me' },
    fetchImpl,
    controller.signal,
  )
  assert.equal(
    seen[0],
    '/api/v1/rankings?board=stroop-test&ageGroup=25-34&limit=10&playerId=p_me|signal',
  )
  assert.deepEqual(result, responseBody)
})

test('fetchPublicRankings omits default filters and surfaces errors', async () => {
  const seen: string[] = []
  const fetchImpl = (async (input: string | URL | Request) => {
    seen.push(String(input))
    return new Response('{}', { status: 500 })
  }) as typeof fetch
  await assert.rejects(
    fetchPublicRankings({ board: 'overall', ageGroup: 'ALL' }, fetchImpl),
    /ranking/,
  )
  assert.equal(seen[0], '/api/v1/rankings')
})
