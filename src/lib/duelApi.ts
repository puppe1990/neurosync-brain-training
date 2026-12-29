import type { UserProfile } from '../types'
import { DUEL_LEVEL } from './mathQuestions'
import { ensurePlayerIdentity, readIdentity, type SyncDeps } from './rankingsApi'

export const DUEL_GAME_ID = 'math-rush'
export const DUEL_FIXED_LEVEL = DUEL_LEVEL
const API_BASE = '/api/v1'

export type DuelStatus = 'waiting' | 'ready' | 'starting' | 'playing' | 'finished' | 'expired'

export interface DuelResult {
  score: number
  accuracy: number
  sessionPbs: number
  timeSpentMs: number
  finishedAt: string
}

export interface DuelResultInput {
  score: number
  accuracy: number
  sessionPbs: number
  timeSpentMs: number
}

export interface DuelProgress {
  solved: number
  mistakes: number
  score: number
  updatedAt: string
}

export interface DuelProgressInput {
  solved: number
  mistakes: number
  score: number
}

export interface DuelPlayer {
  playerId: string
  name: string
  finished: boolean
  result: DuelResult | null
  progress: DuelProgress | null
}

export interface DuelRoom {
  code: string
  gameId: string
  seed: number
  durationSeconds: number
  status: DuelStatus
  createdAt: string
  expiresAt: string
  startedAt: string | null
  serverNow: string
  host: DuelPlayer
  guest: DuelPlayer | null
  winnerPlayerId: string | null
  isDraw: boolean
}

export interface DuelEventHandlers {
  onRoom: (room: DuelRoom) => void
  onError?: () => void
}

const INVITE_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{6}$/

export function readDuelInviteCode(search: string): string {
  const raw = new URLSearchParams(search).get('duelo') ?? ''
  const code = raw.trim().toUpperCase()
  return INVITE_CODE_PATTERN.test(code) ? code : ''
}

function normalizeCode(code: string): string {
  return code.trim().toUpperCase()
}

async function errorFromResponse(response: Response, fallback: string): Promise<Error> {
  try {
    const body = (await response.json()) as { error?: unknown }
    if (typeof body.error === 'string' && body.error) return new Error(body.error)
  } catch {
    // Non-JSON error body: fall through to the generic status message.
  }
  return new Error(`${fallback} (${response.status})`)
}

async function requestRoom(
  path: string,
  init: RequestInit,
  fetchImpl: typeof fetch,
): Promise<DuelRoom> {
  const response = await fetchImpl(`${API_BASE}${path}`, init)
  if (!response.ok) throw await errorFromResponse(response, 'falha na sala de duelo')
  const body = (await response.json()) as { room?: DuelRoom }
  if (!body.room) throw new Error('resposta inválida da sala de duelo')
  return body.room
}

export type CreateDuelDeps = SyncDeps & { gameId?: string }

export async function createDuel(
  profile: UserProfile,
  deps: CreateDuelDeps = {},
): Promise<DuelRoom> {
  const { gameId = DUEL_GAME_ID, ...syncDeps } = deps
  const fetchImpl = syncDeps.fetchImpl ?? fetch
  const identity = await ensurePlayerIdentity(profile, syncDeps)
  return requestRoom(
    '/duels',
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        authorization: `Bearer ${identity.token}`,
      },
      body: JSON.stringify({ gameId }),
    },
    fetchImpl,
  )
}

export async function joinDuel(
  code: string,
  profile: UserProfile,
  deps: SyncDeps = {},
): Promise<DuelRoom> {
  const fetchImpl = deps.fetchImpl ?? fetch
  const identity = await ensurePlayerIdentity(profile, deps)
  return requestRoom(
    `/duels/${encodeURIComponent(normalizeCode(code))}/join`,
    {
      method: 'POST',
      headers: { accept: 'application/json', authorization: `Bearer ${identity.token}` },
    },
    fetchImpl,
  )
}

export async function fetchDuel(code: string, fetchImpl: typeof fetch = fetch): Promise<DuelRoom> {
  return requestRoom(
    `/duels/${encodeURIComponent(normalizeCode(code))}`,
    { headers: { accept: 'application/json' } },
    fetchImpl,
  )
}

export async function submitDuelResult(
  code: string,
  result: DuelResultInput,
  deps: SyncDeps = {},
): Promise<DuelRoom> {
  const storage = deps.storage ?? localStorage
  const fetchImpl = deps.fetchImpl ?? fetch
  const identity = readIdentity(storage)
  if (!identity) throw new Error('identidade ausente para enviar resultado do duelo')
  return requestRoom(
    `/duels/${encodeURIComponent(normalizeCode(code))}/result`,
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        authorization: `Bearer ${identity.token}`,
      },
      body: JSON.stringify(result),
    },
    fetchImpl,
  )
}

export async function startDuel(code: string, deps: SyncDeps = {}): Promise<DuelRoom> {
  const storage = deps.storage ?? localStorage
  const fetchImpl = deps.fetchImpl ?? fetch
  const identity = readIdentity(storage)
  if (!identity) throw new Error('identidade ausente para iniciar o duelo')
  return requestRoom(
    `/duels/${encodeURIComponent(normalizeCode(code))}/start`,
    {
      method: 'POST',
      headers: { accept: 'application/json', authorization: `Bearer ${identity.token}` },
    },
    fetchImpl,
  )
}

export async function sendDuelProgress(
  code: string,
  progress: DuelProgressInput,
  deps: SyncDeps = {},
): Promise<DuelRoom> {
  const storage = deps.storage ?? localStorage
  const fetchImpl = deps.fetchImpl ?? fetch
  const identity = readIdentity(storage)
  if (!identity) throw new Error('identidade ausente para enviar progresso do duelo')
  return requestRoom(
    `/duels/${encodeURIComponent(normalizeCode(code))}/progress`,
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        authorization: `Bearer ${identity.token}`,
      },
      body: JSON.stringify(progress),
    },
    fetchImpl,
  )
}

export function subscribeDuelEvents(
  code: string,
  handlers: DuelEventHandlers,
  EventSourceImpl: typeof EventSource | undefined = globalThis.EventSource,
): () => void {
  if (!EventSourceImpl) return () => {}
  const source = new EventSourceImpl(
    `${API_BASE}/duels/${encodeURIComponent(normalizeCode(code))}/events`,
  )
  source.addEventListener('room', (event) => {
    try {
      const payload = JSON.parse((event as MessageEvent).data) as { room?: DuelRoom }
      if (payload.room) handlers.onRoom(payload.room)
      else handlers.onError?.()
    } catch {
      handlers.onError?.()
    }
  })
  source.onerror = () => handlers.onError?.()
  return () => source.close()
}
