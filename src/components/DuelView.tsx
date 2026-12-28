/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { IconMap } from '../icons'
import { UserStats } from '../types'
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
  DUEL_GAME_ID,
  type DuelPlayer,
  type DuelProgressInput,
  type DuelResultInput,
  type DuelRoom,
} from '../lib/duelApi'
import MathRush from './MathRush'

type DuelPhase = 'lobby' | 'room' | 'playing'

export interface DuelGameProps {
  duelSeed: number
  onFinish: (score: number, accuracy: number, timeSpentMs: number) => void
  onDuelProgress: (progress: DuelProgressInput) => void
}

interface DuelViewProps {
  stats: UserStats
  initialCode?: string
  onExit: () => void
  onPlayingChange?: (playing: boolean) => void
  renderGame?: (props: DuelGameProps) => ReactNode
}

const DUEL_POLL_MS = 10_000

function renderDefaultDuelGame({ duelSeed, onFinish, onDuelProgress }: DuelGameProps) {
  return (
    <MathRush
      difficulty="NORMAL"
      initialAdaptiveLevel={DUEL_FIXED_LEVEL}
      duelSeed={duelSeed}
      onFinish={onFinish}
      onDuelProgress={onDuelProgress}
    />
  )
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'erro inesperado no duelo'
}

function shareLinkFor(code: string): string {
  return `${window.location.origin}/?duelo=${code}`
}

function PlayerSlot({
  player,
  isMe,
  isWinner,
  emptyLabel,
}: {
  player: DuelPlayer | null
  isMe: boolean
  isWinner: boolean
  emptyLabel: string
}) {
  if (!player) {
    return (
      <div className="border-[3px] sm:border-4 border-dashed border-black/40 rounded-xl sm:rounded-2xl p-3 sm:p-4 text-center bg-gray-50">
        <p className="text-[11px] sm:text-xs font-black uppercase text-gray-600">{emptyLabel}</p>
      </div>
    )
  }
  return (
    <div
      className={`border-[3px] sm:border-4 rounded-xl sm:rounded-2xl p-3 sm:p-4 flex flex-col gap-1 ${
        isWinner
          ? 'border-black bg-brand-green/30'
          : isMe
            ? 'border-black bg-brand-yellow'
            : 'border-black bg-white'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-black uppercase text-xs sm:text-sm truncate">{player.name}</span>
        <span className="flex items-center gap-1 shrink-0">
          {isWinner && (
            <span className="bg-black text-brand-gold text-[9px] font-black px-1.5 py-0.5 rounded">
              VENCEU
            </span>
          )}
          {isMe && (
            <span className="bg-black text-white text-[9px] font-black px-1.5 py-0.5 rounded">
              VOCÊ
            </span>
          )}
        </span>
      </div>
      {player.result ? (
        <p className="text-[11px] sm:text-xs font-bold text-gray-700 tabular-nums">
          {player.result.sessionPbs} PBS · {player.result.score} pts ·{' '}
          {Math.round(player.result.accuracy * 100)}%
        </p>
      ) : player.progress ? (
        <p className="text-[11px] font-bold text-gray-600 tabular-nums flex flex-wrap gap-x-2">
          <span>
            {player.progress.solved} {player.progress.solved === 1 ? 'acerto' : 'acertos'}
          </span>
          <span>{player.progress.score} pts</span>
        </p>
      ) : (
        <p className="text-[11px] sm:text-xs font-bold text-gray-500">
          {isMe ? 'Aguardando o início' : 'Ainda não jogou'}
        </p>
      )}
    </div>
  )
}

function LivePlayerCard({
  player,
  label,
  isMe,
}: {
  player: DuelPlayer | null
  label: string
  isMe: boolean
}) {
  const solved = player?.progress?.solved ?? 0
  const score = player?.progress?.score ?? 0
  return (
    <div
      className={`border-[3px] sm:border-4 border-black rounded-xl sm:rounded-2xl p-3 sm:p-4 ${
        isMe ? 'bg-brand-yellow' : 'bg-white'
      }`}
    >
      <p className="text-[10px] font-black uppercase tracking-wide text-gray-600 truncate">
        {isMe ? 'Você' : label}
      </p>
      <p className="text-lg sm:text-2xl font-black tabular-nums leading-tight">
        {solved} {solved === 1 ? 'acerto' : 'acertos'}
      </p>
      <p className="text-[11px] sm:text-xs font-black text-gray-600 tabular-nums">{score} pts</p>
    </div>
  )
}

export default function DuelView({
  stats,
  initialCode,
  onExit,
  onPlayingChange,
  renderGame = renderDefaultDuelGame,
}: DuelViewProps) {
  const [phase, setPhase] = useState<DuelPhase>('lobby')
  const [room, setRoom] = useState<DuelRoom | null>(null)
  const [joinCode, setJoinCode] = useState((initialCode ?? '').toUpperCase())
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

  const me = room
    ? room.host.playerId === myPlayerId
      ? room.host
      : room.guest?.playerId === myPlayerId
        ? room.guest
        : null
    : null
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

  async function handleCreate() {
    setBusy(true)
    setError(null)
    setPendingResult(null)
    setCountdown(null)
    try {
      const created = await createDuel(stats.profile)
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
    setBusy(true)
    setError(null)
    setPendingResult(null)
    setCountdown(null)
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
    const sessionPbs = computeSessionPbs(DUEL_GAME_ID, score, accuracy, DUEL_FIXED_LEVEL, 'NORMAL')
    const input = { score, accuracy, sessionPbs, timeSpentMs }
    setPendingResult(input)
    setPhase('room')
    void submitResult(input)
  }

  async function copyInvite() {
    if (!room) return
    const link = shareLinkFor(room.code)
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setError(`Copie o link manualmente: ${link}`)
    }
  }

  async function shareInvite() {
    if (!room) return
    const link = shareLinkFor(room.code)
    const shareData = {
      title: `${room.host.name} te desafiou no NeuroSync`,
      text: `Duelo 1v1 em tempo real de Cálculo Rápido (60s). Entre na sala ${room.code} e jogue agora.`,
      url: link,
    }
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share(shareData)
        return
      } catch (shareError) {
        if (shareError instanceof Error && shareError.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setError(`Copie o link manualmente: ${link}`)
    }
  }

  const shareLink = room ? shareLinkFor(room.code) : ''
  const iWon = room?.status === 'finished' && room.winnerPlayerId === myPlayerId
  const headline =
    room?.status === 'finished'
      ? room.isDraw
        ? 'Empate!'
        : iWon
          ? 'Você venceu!'
          : 'Adversário venceu'
      : ''

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-3xl mx-auto w-full"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 sm:mb-6">
        <div>
          <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider sm:tracking-widest text-brand-orange block">
            Multiplayer · 1v1 em tempo real
          </span>
          <h2 className="text-xl sm:text-3xl font-black uppercase tracking-tight leading-tight">
            Duelo de Cálculo Rápido
          </h2>
          <p className="text-[11px] sm:text-xs font-bold text-gray-600 mt-1">
            Os dois jogam ao mesmo tempo, na mesma sequência de contas, por 60s.
          </p>
        </div>
        <button
          type="button"
          onClick={onExit}
          className="brutalist-button inline-flex items-center gap-1.5 self-start"
        >
          <IconMap.ChevronLeft size={14} />
          Voltar ao menu
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 border-4 border-black rounded-xl sm:rounded-2xl bg-red-100 p-3 sm:p-4 text-xs sm:text-sm font-black text-red-800"
        >
          {error}
        </div>
      )}

      {phase === 'lobby' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-5">
          <section className="bg-brand-blue text-white border-4 border-black rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-[4px_4px_0_0_#000] sm:shadow-[8px_8px_0_0_#000] flex flex-col">
            <IconMap.Trophy size={28} className="text-brand-gold mb-2" />
            <h3 className="text-xl font-black uppercase">Criar sala</h3>
            <p className="text-sm font-bold text-blue-100 mt-1 mb-4">
              Gere um código, chame um amigo e disputem ao vivo: os dois veem o placar do outro em
              tempo real.
            </p>
            <button
              type="button"
              onClick={() => void handleCreate()}
              disabled={busy}
              className="mt-auto min-h-12 bg-brand-gold text-black border-4 border-black rounded-xl sm:rounded-2xl py-3 px-4 font-black uppercase shadow-[4px_4px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-[transform,box-shadow] disabled:opacity-60"
            >
              {busy ? 'Criando...' : 'Criar sala'}
            </button>
          </section>

          <section className="bg-white border-4 border-black rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-[4px_4px_0_0_#000] sm:shadow-[8px_8px_0_0_#000] flex flex-col">
            <IconMap.User size={28} className="text-brand-blue mb-2" />
            <h3 className="text-xl font-black uppercase">Entrar com código</h3>
            <p className="text-sm font-bold text-gray-600 mt-1 mb-4">
              Recebeu um código de 6 letras? Digite aqui para entrar na sala ao vivo.
            </p>
            <form
              className="mt-auto flex flex-col gap-2"
              onSubmit={(event) => {
                event.preventDefault()
                void handleJoin()
              }}
            >
              <label htmlFor="duel-code" className="text-[10px] font-black uppercase text-gray-600">
                Código da sala
              </label>
              <div className="flex gap-2">
                <input
                  id="duel-code"
                  value={joinCode}
                  onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
                  maxLength={6}
                  autoComplete="off"
                  placeholder="ABC234"
                  className="flex-1 min-w-0 min-h-12 border-4 border-black rounded-xl px-3 py-2 font-black text-base sm:text-lg uppercase tracking-[0.16em] sm:tracking-[0.18em] focus:outline-none focus:bg-brand-yellow"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-12 bg-brand-blue text-white border-4 border-black rounded-xl px-4 sm:px-5 font-black uppercase shadow-[3px_3px_0_0_#000] sm:shadow-[4px_4px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-[transform,box-shadow] disabled:opacity-60"
                >
                  Entrar
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {phase === 'room' && room && (
        <div className="bg-white border-4 border-black rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-[4px_4px_0_0_#000] sm:shadow-[8px_8px_0_0_#000]">
          {room.status === 'finished' ? (
            <div className="text-center">
              <h3
                className={`text-2xl sm:text-4xl font-black uppercase italic ${
                  room.isDraw ? 'text-amber-600' : iWon ? 'text-green-700' : 'text-brand-red'
                }`}
              >
                {headline}
              </h3>
              <p className="text-[10px] sm:text-xs font-bold text-gray-500 uppercase tracking-wider sm:tracking-widest mt-1 mb-4 sm:mb-5">
                Sala {room.code} · Cálculo Rápido · 60s
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-4 mb-4 sm:mb-5">
                <PlayerSlot
                  player={room.host}
                  isMe={room.host.playerId === myPlayerId}
                  isWinner={room.winnerPlayerId === room.host.playerId}
                  emptyLabel="Sem adversário"
                />
                <PlayerSlot
                  player={room.guest}
                  isMe={room.guest?.playerId === myPlayerId}
                  isWinner={room.winnerPlayerId === room.guest?.playerId}
                  emptyLabel="Adversário não entrou"
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 justify-center">
                <button
                  type="button"
                  onClick={() => void handleCreate()}
                  disabled={busy}
                  className="brutalist-button disabled:opacity-60"
                >
                  {busy ? 'Criando...' : 'Revanche'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRoom(null)
                    setPendingResult(null)
                    setCountdown(null)
                    setPhase('lobby')
                  }}
                  className="brutalist-button"
                >
                  Voltar ao lobby
                </button>
              </div>
            </div>
          ) : room.status === 'expired' ? (
            <div className="text-center py-4">
              <IconMap.Timer size={36} className="mx-auto text-brand-orange mb-2" />
              <h3 className="text-xl sm:text-2xl font-black uppercase">Sala expirada</h3>
              <p className="text-sm font-bold text-gray-600 mt-1 mb-5">
                Esta sala passou de 2 horas e não aceita mais jogadas. Crie uma nova para duelar.
              </p>
              <button
                type="button"
                onClick={() => void handleCreate()}
                disabled={busy}
                className="brutalist-button"
              >
                Criar nova sala
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mb-4 sm:mb-5">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-gray-600 block">
                    Código da sala
                  </span>
                  <p className="text-3xl sm:text-4xl font-black tracking-[0.2em] sm:tracking-[0.22em] tabular-nums">
                    {room.code}
                  </p>
                </div>
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void copyInvite()}
                    className="brutalist-button inline-flex items-center gap-1.5 px-2.5 sm:px-4 text-[10px] sm:text-xs"
                  >
                    <IconMap.Check size={13} />
                    {copied ? 'Link copiado!' : 'Copiar convite'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void refreshRoom()}
                    className="brutalist-button inline-flex items-center gap-1.5 px-2.5 sm:px-4 text-[10px] sm:text-xs"
                  >
                    <IconMap.RefreshCw size={13} />
                    Atualizar
                  </button>
                </div>
              </div>

              <div className="bg-brand-yellow border-2 border-black rounded-xl p-2.5 sm:p-3 mb-4 sm:mb-5">
                <span className="text-[10px] font-black uppercase text-gray-700 block mb-0.5">
                  Link do duelo
                </span>
                <p className="text-[11px] sm:text-xs font-bold break-all">{shareLink}</p>
              </div>

              <button
                type="button"
                onClick={() => void shareInvite()}
                className="w-full min-h-12 bg-brand-blue text-white border-4 border-black rounded-xl sm:rounded-2xl py-3 px-4 font-black uppercase text-xs sm:text-sm shadow-[4px_4px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-[transform,box-shadow] inline-flex items-center justify-center gap-2 mb-4 sm:mb-5"
              >
                <IconMap.Share2 size={17} />
                Compartilhar convite
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-4 mb-4 sm:mb-5">
                <PlayerSlot
                  player={room.host}
                  isMe={room.host.playerId === myPlayerId}
                  isWinner={false}
                  emptyLabel="Sem adversário"
                />
                <PlayerSlot
                  player={room.guest}
                  isMe={room.guest?.playerId === myPlayerId}
                  isWinner={false}
                  emptyLabel="Aguardando adversário entrar..."
                />
              </div>

              {pendingResult ? (
                <div className="border-4 border-black rounded-2xl bg-red-50 p-4 text-center">
                  <p className="text-sm font-black text-red-800">
                    Seu resultado ainda não foi enviado.
                  </p>
                  <button
                    type="button"
                    onClick={() => void submitResult(pendingResult)}
                    disabled={busy}
                    className="brutalist-button mt-3 disabled:opacity-60"
                  >
                    <IconMap.RefreshCw size={13} className="inline mr-1.5 -mt-0.5" />
                    {busy ? 'Enviando...' : 'Reenviar resultado'}
                  </button>
                </div>
              ) : me?.finished ? (
                <div className="text-center py-3 border-4 border-black rounded-2xl bg-gray-50">
                  <IconMap.RefreshCw size={20} className="mx-auto mb-1.5 animate-spin" />
                  <p className="text-sm font-black uppercase">Aguardando adversário terminar...</p>
                  <p className="text-[11px] font-bold text-gray-500 mt-1">
                    O placar aparece automaticamente quando ele terminar.
                  </p>
                </div>
              ) : room.status === 'starting' ? (
                <div className="text-center py-5 border-4 border-black rounded-2xl bg-brand-blue text-white">
                  <p className="text-[11px] font-black uppercase tracking-wider text-blue-100">
                    Duelo sincronizado · prepare o teclado
                  </p>
                  <p className="text-6xl font-black italic tabular-nums leading-tight">
                    {countdown ?? 0}
                  </p>
                  <p className="text-[11px] font-bold text-blue-100">
                    As contas começam ao mesmo tempo para os dois
                  </p>
                </div>
              ) : room.status === 'ready' && me ? (
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => void handleStart()}
                    disabled={busy}
                    className="w-full min-h-14 bg-brand-orange text-white border-4 border-black rounded-xl sm:rounded-2xl py-3.5 font-black text-lg sm:text-xl uppercase shadow-[4px_4px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-[transform,box-shadow] disabled:opacity-60"
                  >
                    {busy ? 'Iniciando...' : 'Iniciar duelo'}
                  </button>
                  <p className="text-[11px] font-bold text-gray-500 mt-2">
                    Duelo ao vivo de 60s · mesma sequência para os dois · quem fizer mais pontos
                    vence
                  </p>
                </div>
              ) : room.status === 'waiting' ? (
                <p className="text-center text-[11px] sm:text-xs font-bold text-gray-600">
                  Compartilhe o código ou o link. Quando o adversário entrar, o botão de iniciar
                  aparece para os dois.
                </p>
              ) : (
                <p className="text-center text-sm font-bold text-gray-600">
                  Você não participa desta sala. Peça o código a quem criou ou crie a sua.
                </p>
              )}
            </>
          )}
        </div>
      )}

      {phase === 'playing' && room && (
        <div className="bg-white border-4 border-black rounded-2xl sm:rounded-3xl p-4 sm:p-8 shadow-[4px_4px_0_0_#000] sm:shadow-[8px_8px_0_0_#000]">
          <div className="text-center mb-4">
            <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider sm:tracking-widest text-brand-orange">
              Duelo ao vivo · Sala {room.code}
            </span>
            <h3 className="text-lg sm:text-xl font-black uppercase">Cálculo Rápido · 60s</h3>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:gap-3 mb-4 max-w-md mx-auto">
            <LivePlayerCard player={me} label="Você" isMe />
            <LivePlayerCard player={opponent} label={opponent?.name ?? 'Adversário'} isMe={false} />
          </div>
          {renderGame({
            duelSeed: room.seed,
            onFinish: handleFinish,
            onDuelProgress: handleDuelProgress,
          })}
        </div>
      )}

      <p className="mt-4 text-[10px] font-bold text-gray-500 text-center">
        A sala fica disponível por 2 horas no SQLite. O placar ao vivo chega por SSE (Server-Sent
        Events) e tem atualização de segurança a cada 10s.
      </p>
    </motion.div>
  )
}
