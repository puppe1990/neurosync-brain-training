import type { AgeGroup, CognitiveCategory, Difficulty, UserProfile, UserStats } from '../types'

export interface PlayerIdentity {
  id: string
  token: string
}

export interface PublicRankingEntry {
  rank: number
  playerId: string
  name: string
  ageGroup: AgeGroup
  pbs: number
  gamesPlayed: number
  updatedAt: string
}

export interface PublicRankingsResponse {
  board: string
  ageGroup: AgeGroup | null
  limit: number
  total: number
  entries: PublicRankingEntry[]
  me: PublicRankingEntry | null
}

export interface RankingQuery {
  board?: string
  ageGroup?: AgeGroup | 'ALL'
  limit?: number
  playerId?: string | null
}

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export interface SyncDeps {
  storage?: StorageLike
  fetchImpl?: typeof fetch
}

interface SnapshotRating {
  pbs: number
  bestPbs: number
  adaptiveLevel: number
  gamesPlayed: number
}

interface SnapshotSession {
  id: string
  timestamp: string
  overallPbsAfter: number
  result: {
    puzzleId: string
    category: CognitiveCategory
    difficulty: Difficulty
    score: number
    sessionPbs: number
    accuracy: number
    timeSpent: number
    adaptiveLevelEnd: number
  }
}

export interface PlayerSnapshotPayload {
  profile: UserProfile
  overallPbs: number
  dailyStreak: number
  sessionsCount: number
  gameRatings: Record<string, SnapshotRating>
  sessions: SnapshotSession[]
}

export const IDENTITY_STORAGE_KEY = 'neurosync_identity'
const API_BASE = '/api/v1'

export function readIdentity(storage: StorageLike = localStorage): PlayerIdentity | null {
  try {
    const raw = storage.getItem(IDENTITY_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<PlayerIdentity>
    if (typeof parsed.id !== 'string' || typeof parsed.token !== 'string') return null
    if (!parsed.id || !parsed.token) return null
    return { id: parsed.id, token: parsed.token }
  } catch {
    return null
  }
}

export function writeIdentity(
  identity: PlayerIdentity,
  storage: StorageLike = localStorage,
): PlayerIdentity {
  storage.setItem(IDENTITY_STORAGE_KEY, JSON.stringify(identity))
  return identity
}

export function buildSnapshotPayload(stats: UserStats): PlayerSnapshotPayload {
  const gameRatings: Record<string, SnapshotRating> = {}
  for (const [puzzleId, rating] of Object.entries(stats.gameRatings)) {
    if (rating.gamesPlayed <= 0 && rating.pbs <= 0) continue
    gameRatings[puzzleId] = {
      pbs: rating.pbs,
      bestPbs: rating.bestPbs,
      adaptiveLevel: rating.adaptiveLevel,
      gamesPlayed: rating.gamesPlayed,
    }
  }

  const sessions: SnapshotSession[] = []
  for (const session of stats.sessions.slice(-100)) {
    const result = session.results[0]
    if (!result) continue
    sessions.push({
      id: session.id,
      timestamp: session.timestamp,
      overallPbsAfter: session.overallPbsAfter,
      result: {
        puzzleId: result.puzzleId,
        category: result.category,
        difficulty: result.difficulty,
        score: result.score,
        sessionPbs: result.sessionPbs,
        accuracy: result.accuracy,
        timeSpent: result.timeSpent,
        adaptiveLevelEnd: result.adaptiveLevelEnd,
      },
    })
  }

  return {
    profile: { ...stats.profile },
    overallPbs: stats.overallPbs,
    dailyStreak: stats.dailyStreak,
    sessionsCount: stats.sessions.length,
    gameRatings,
    sessions,
  }
}

async function registerRemotePlayer(
  profile: UserProfile,
  fetchImpl: typeof fetch,
): Promise<PlayerIdentity> {
  const response = await fetchImpl(`${API_BASE}/players`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ profile }),
  })
  if (!response.ok) {
    throw new Error(`falha ao registrar jogador no ranking (${response.status})`)
  }
  const created = (await response.json()) as Partial<PlayerIdentity>
  if (typeof created.id !== 'string' || typeof created.token !== 'string') {
    throw new Error('resposta inválida ao registrar jogador no ranking')
  }
  return { id: created.id, token: created.token }
}

function putRemoteSnapshot(
  identity: PlayerIdentity,
  payload: PlayerSnapshotPayload,
  fetchImpl: typeof fetch,
): Promise<Response> {
  return fetchImpl(`${API_BASE}/players/me`, {
    method: 'PUT',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json',
      authorization: `Bearer ${identity.token}`,
    },
    body: JSON.stringify(payload),
  })
}

export async function ensurePlayerIdentity(
  profile: UserProfile,
  deps: SyncDeps = {},
): Promise<PlayerIdentity> {
  const storage = deps.storage ?? localStorage
  const fetchImpl = deps.fetchImpl ?? fetch
  const existing = readIdentity(storage)
  if (existing) return existing
  const created = await registerRemotePlayer(profile, fetchImpl)
  return writeIdentity(created, storage)
}

export async function syncPlayerStats(
  stats: UserStats,
  deps: SyncDeps = {},
): Promise<PlayerIdentity> {
  const storage = deps.storage ?? localStorage
  const fetchImpl = deps.fetchImpl ?? fetch
  const payload = buildSnapshotPayload(stats)
  let identity = await ensurePlayerIdentity(payload.profile, { storage, fetchImpl })

  let response = await putRemoteSnapshot(identity, payload, fetchImpl)
  if (response.status === 401) {
    // The server database was reset or the local token is stale: claim a new identity.
    identity = writeIdentity(await registerRemotePlayer(payload.profile, fetchImpl), storage)
    response = await putRemoteSnapshot(identity, payload, fetchImpl)
  }
  if (!response.ok) {
    throw new Error(`falha ao sincronizar ranking público (${response.status})`)
  }
  return identity
}

export async function fetchPublicRankings(
  query: RankingQuery = {},
  fetchImpl: typeof fetch = fetch,
  signal?: AbortSignal,
): Promise<PublicRankingsResponse> {
  const params = new URLSearchParams()
  if (query.board && query.board !== 'overall') params.set('board', query.board)
  if (query.ageGroup && query.ageGroup !== 'ALL') params.set('ageGroup', query.ageGroup)
  if (query.limit) params.set('limit', String(query.limit))
  if (query.playerId) params.set('playerId', query.playerId)
  const suffix = params.toString() ? `?${params.toString()}` : ''
  const response = await fetchImpl(`${API_BASE}/rankings${suffix}`, {
    signal,
    headers: { accept: 'application/json' },
  })
  if (!response.ok) {
    throw new Error(`falha ao carregar ranking público (${response.status})`)
  }
  return (await response.json()) as PublicRankingsResponse
}
