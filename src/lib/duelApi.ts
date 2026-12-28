import type { UserProfile } from '../types'
import { DUEL_LEVEL } from './mathQuestions'
import { ensurePlayerIdentity, readIdentity, type SyncDeps } from './rankingsApi'

export const DUEL_GAME_ID = 'math-rush'
export const DUEL_FIXED_LEVEL = DUEL_LEVEL
const API_BASE = '/api/v1'

export type DuelStatus = 'waiting' | 'ready' | 'finished' | 'expired'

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

export interface DuelPlayer {
  playerId: string
  name: string
  finished: boolean
  result: DuelResult | null
}

export interface DuelRoom {
  code: string
  gameId: string
  seed: number
  durationSeconds: number
  status: DuelStatus
  createdAt: string
  expiresAt: string
  host: DuelPlayer
  guest: DuelPlayer | null
  winnerPlayerId: string | null
  isDraw: boolean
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

export async function createDuel(profile: UserProfile, deps: SyncDeps = {}): Promise<DuelRoom> {
  const fetchImpl = deps.fetchImpl ?? fetch
  const identity = await ensurePlayerIdentity(profile, deps)
  return requestRoom(
    '/duels',
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        authorization: `Bearer ${identity.token}`,
      },
      body: JSON.stringify({ gameId: DUEL_GAME_ID }),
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
