/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react'
import type { UserStats } from '../types'
import { computeSessionPbs } from '../lib/pbs'
import { readIdentity } from '../lib/rankingsApi'
import {
  createDuel,
  fetchDuel,
  joinDuel,
  sendDuelProgress,
  startDuel,
  submitDuelResult,
  subscribeDuelEvents,
  DUEL_FIXED_LEVEL,
  type DuelPlayer,
  type DuelProgressInput,
  type DuelResultInput,
  type DuelRoom,
} from '../lib/duelApi'
import { DEFAULT_DUEL_GAME_ID } from '../lib/duelGames'
import { buildInviteShareData, shareLinkFor } from '../lib/duelShare'

export type DuelPhase = 'lobby' | 'room' | 'playing'

const DUEL_POLL_MS = 10_000

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'erro inesperado no duelo'
}

function resolveRoomPlayer(room: DuelRoom | null, myPlayerId: string | null): DuelPlayer | null {
  if (!room) return null
  if (room.host.playerId === myPlayerId) return room.host
  if (room.guest?.playerId === myPlayerId) return room.guest
  return null
}

interface UseDuelSessionOptions {
  stats: UserStats
  initialCode?: string
  onPlayingChange?: (playing: boolean) => void
}

export function useDuelSession({ stats, initialCode, onPlayingChange }: UseDuelSessionOptions) {
  const [phase, setPhase] = useState<DuelPhase>('lobby')
  const [room, setRoom] = useState<DuelRoom | null>(null)
  const [joinCode, setJoinCode] = useState((initialCode ?? '').toUpperCase())
  const [createGameId, setCreateGameId] = useState(DEFAULT_DUEL_GAME_ID)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pendingResult, setPendingResult] = useState<DuelResultInput | null>(null)
  const [copied, setCopied] = useState(false)
  const [countdown, setCountdown] = useState<number | null>(null)
  const [myPlayerId, setMyPlayerId] = useState<string | null>(() => readIdentity()?.id ?? null)

  const roomCode = room?.code ?? null
  const roomStatus = room?.status ?? null
  const startedAt = room?.startedAt ?? null
  const serverNow = room?.serverNow ?? null
  const inRoom = phase !== 'lobby' && roomCode !== null

  const me = resolveRoomPlayer(room, myPlayerId)
  const opponent = room ? (me?.playerId === room.host.playerId ? room.guest : room.host) : null
  const myFinished = me?.finished ?? false

  useEffect(() => {
    onPlayingChange?.(phase === 'playing')
    return () => {
      if (phase === 'playing') onPlayingChange?.(false)
    }
  }, [phase, onPlayingChange])

  // Real-time channel: every room mutation is pushed by the server via SSE.
  useEffect(() => {
    if (!inRoom || !roomCode) return
    return subscribeDuelEvents(roomCode, {
      onRoom: (incoming) => {
        setRoom((current) => {
          if (!current || current.code !== incoming.code) return current
          if (current.status === 'finished' && incoming.status !== 'finished') return current
          return incoming
        })
      },
    })
  }, [inRoom, roomCode])

  // Fallback reconciliation if SSE is blocked by an intermediary.
  useEffect(() => {
    if (phase !== 'room' || !roomCode || roomStatus === 'finished' || roomStatus === 'expired') {
      return
    }
    const timer = window.setInterval(() => {
      void fetchDuel(roomCode)
        .then((updated) => setRoom(updated))
        .catch(() => {})
    }, DUEL_POLL_MS)
    return () => window.clearInterval(timer)
  }, [phase, roomCode, roomStatus])

  // Synchronized countdown: server sends startedAt + serverNow, so client clock
  // skew does not affect the start time.
  useEffect(() => {
    if (phase !== 'room' || roomStatus !== 'starting' || !startedAt || !serverNow) return
    if (pendingResult || myFinished) return
    const remaining = Math.max(0, Date.parse(startedAt) - Date.parse(serverNow))
    if (remaining <= 0) {
      setCountdown(null)
      setPhase('playing')
      return
    }
    const target = Date.now() + remaining
    setCountdown(Math.ceil(remaining / 1000))
    const timer = window.setInterval(() => {
      const left = target - Date.now()
      if (left <= 0) {
        window.clearInterval(timer)
        setCountdown(null)
        setPhase('playing')
      } else {
        setCountdown(Math.ceil(left / 1000))
      }
    }, 100)
    return () => window.clearInterval(timer)
  }, [phase, roomStatus, startedAt, serverNow, pendingResult, myFinished])

  // Reconnect / late join while the duel is already running.
  useEffect(() => {
    if (phase === 'room' && roomStatus === 'playing' && !pendingResult && !myFinished) {
      setCountdown(null)
      setPhase('playing')
    }
  }, [phase, roomStatus, pendingResult, myFinished])

  // A pushed finished/expired state always wins over a local playing screen.
  useEffect(() => {
    if (phase === 'playing' && (roomStatus === 'finished' || roomStatus === 'expired')) {
      setPhase('room')
    }
  }, [phase, roomStatus])

  function resetBeforeAttempt() {
    setBusy(true)
    setError(null)
    setPendingResult(null)
    setCountdown(null)
  }

  async function handleCreate(gameIdOverride?: string) {
    resetBeforeAttempt()
    try {
      const created = await createDuel(stats.profile, {
        gameId: gameIdOverride ?? createGameId,
      })
      setMyPlayerId(readIdentity()?.id ?? null)
      setRoom(created)
      setCopied(false)
      setPhase('room')
    } catch (createError) {
      setError(errorMessage(createError))
    } finally {
      setBusy(false)
    }
  }

  async function handleJoin() {
    if (!joinCode.trim()) {
      setError('Digite o código da sala.')
      return
    }
    resetBeforeAttempt()
    try {
      const joined = await joinDuel(joinCode, stats.profile)
      setMyPlayerId(readIdentity()?.id ?? null)
      setRoom(joined)
      setCopied(false)
      setPhase('room')
    } catch (joinError) {
      setError(errorMessage(joinError))
    } finally {
      setBusy(false)
    }
  }

  async function refreshRoom() {
    if (!roomCode) return
    setError(null)
    try {
      setRoom(await fetchDuel(roomCode))
    } catch (refreshError) {
      setError(errorMessage(refreshError))
    }
  }

  async function handleStart() {
    if (!roomCode) return
    setBusy(true)
    setError(null)
    try {
      setRoom(await startDuel(roomCode))
    } catch (startError) {
      setError(errorMessage(startError))
    } finally {
      setBusy(false)
    }
  }

  function handleDuelProgress(progress: DuelProgressInput) {
    if (!roomCode) return
    void sendDuelProgress(roomCode, progress)
      .then((updated) => {
        setRoom((current) => (current?.status === 'finished' ? current : updated))
      })
      .catch(() => {})
  }

  async function submitResult(input: DuelResultInput) {
    if (!roomCode) return
    setBusy(true)
    setError(null)
    try {
      const updated = await submitDuelResult(roomCode, input)
      setRoom(updated)
      setPendingResult(null)
    } catch (submitError) {
      setError(`Não foi possível enviar seu resultado: ${errorMessage(submitError)}`)
    } finally {
      setBusy(false)
    }
  }

  function handleFinish(score: number, accuracy: number, timeSpentMs: number) {
    if (!roomCode) return
    const gameId = room?.gameId ?? DEFAULT_DUEL_GAME_ID
    const sessionPbs = computeSessionPbs(gameId, score, accuracy, DUEL_FIXED_LEVEL, 'NORMAL')
    const input = { score, accuracy, sessionPbs, timeSpentMs }
    setPendingResult(input)
    setPhase('room')
    void submitResult(input)
  }

  async function copyText(link: string) {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setError(`Copie o link manualmente: ${link}`)
    }
  }

  async function copyInvite() {
    if (!room) return
    await copyText(shareLinkFor(room.code))
  }

  async function shareInvite() {
    if (!room) return
    const shareData = buildInviteShareData(room.code, room.host.name, room.gameId)
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share(shareData)
        return
      } catch (shareError) {
        if (shareError instanceof Error && shareError.name === 'AbortError') return
      }
    }
    await copyText(shareData.url)
  }

  function backToLobby() {
    setRoom(null)
    setPendingResult(null)
    setCountdown(null)
    setPhase('lobby')
  }

  const shareLink = room ? shareLinkFor(room.code) : ''

  return {
    phase,
    room,
    joinCode,
    setJoinCode,
    createGameId,
    setCreateGameId,
    busy,
    error,
    pendingResult,
    copied,
    countdown,
    myPlayerId,
    me,
    opponent,
    shareLink,
    handleCreate,
    handleJoin,
    refreshRoom,
    handleStart,
    handleDuelProgress,
    submitResult,
    handleFinish,
    copyInvite,
    shareInvite,
    backToLobby,
  }
}
