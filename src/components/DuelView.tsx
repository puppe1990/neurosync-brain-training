/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { IconMap } from '../icons'
import { UserStats } from '../types'
import { DUEL_FIXED_LEVEL } from '../lib/duelApi'
import { useDuelSession } from '../hooks/useDuelSession'
import MathRush from './MathRush'
import StroopTest from './StroopTest'
import GridMemory from './GridMemory'
import ShapeStack from './ShapeStack'
import PatternPursuit from './PatternPursuit'
import NeuralReact from './NeuralReact'
import TimeAttack from './TimeAttack'
import DuelLobby from './DuelLobby'
import DuelPlayingPanel, { type DuelGameProps } from './DuelPlayingPanel'
import DuelRoomPanel from './DuelRoomPanel'

export type { DuelGameProps }

interface DuelViewProps {
  stats: UserStats
  initialCode?: string
  onExit: () => void
  onPlayingChange?: (playing: boolean) => void
  renderGame?: (props: DuelGameProps) => ReactNode
}

function renderDefaultDuelGame({ gameId, duelSeed, onFinish, onDuelProgress }: DuelGameProps) {
  if (gameId === 'stroop-test') {
    return (
      <StroopTest
        difficulty="NORMAL"
        initialAdaptiveLevel={DUEL_FIXED_LEVEL}
        duelSeed={duelSeed}
        onFinish={onFinish}
        onDuelProgress={onDuelProgress}
      />
    )
  }
  if (gameId === 'grid-memory') {
    return (
      <GridMemory
        difficulty="NORMAL"
        initialAdaptiveLevel={DUEL_FIXED_LEVEL}
        duelSeed={duelSeed}
        onFinish={onFinish}
        onDuelProgress={onDuelProgress}
      />
    )
  }
  if (gameId === 'shape-stack') {
    return (
      <ShapeStack
        difficulty="NORMAL"
        initialAdaptiveLevel={DUEL_FIXED_LEVEL}
        duelSeed={duelSeed}
        onFinish={onFinish}
        onDuelProgress={onDuelProgress}
      />
    )
  }
  if (gameId === 'pattern-pursuit') {
    return (
      <PatternPursuit
        difficulty="NORMAL"
        initialAdaptiveLevel={DUEL_FIXED_LEVEL}
        duelSeed={duelSeed}
        onFinish={onFinish}
        onDuelProgress={onDuelProgress}
      />
    )
  }
  if (gameId === 'neural-react') {
    return (
      <NeuralReact
        initialAdaptiveLevel={DUEL_FIXED_LEVEL}
        duelSeed={duelSeed}
        onFinish={onFinish}
        onDuelProgress={onDuelProgress}
      />
    )
  }
  if (gameId === 'time-attack') {
    return (
      <TimeAttack
        difficulty="NORMAL"
        initialAdaptiveLevel={DUEL_FIXED_LEVEL}
        duelSeed={duelSeed}
        onFinish={onFinish}
        onDuelProgress={onDuelProgress}
      />
    )
  }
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

export default function DuelView({
  stats,
  initialCode,
  onExit,
  onPlayingChange,
  renderGame = renderDefaultDuelGame,
}: DuelViewProps) {
  const session = useDuelSession({ stats, initialCode, onPlayingChange })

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
            Duelo 1v1
          </h2>
          <p className="text-[11px] sm:text-xs font-bold text-gray-600 mt-1">
            Escolha o jogo, chame um amigo e disputem na mesma sequência por 60s.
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

      {session.error && (
        <div
          role="alert"
          className="mb-4 border-4 border-black rounded-xl sm:rounded-2xl bg-red-100 p-3 sm:p-4 text-xs sm:text-sm font-black text-red-800"
        >
          {session.error}
        </div>
      )}

      {session.phase === 'lobby' && (
        <DuelLobby
          busy={session.busy}
          joinCode={session.joinCode}
          selectedGameId={session.createGameId}
          onSelectGameId={session.setCreateGameId}
          onJoinCodeChange={session.setJoinCode}
          onCreate={() => void session.handleCreate()}
          onJoin={() => void session.handleJoin()}
        />
      )}

      {session.phase === 'room' && session.room && (
        <DuelRoomPanel
          room={session.room}
          myPlayerId={session.myPlayerId}
          me={session.me}
          shareLink={session.shareLink}
          copied={session.copied}
          countdown={session.countdown}
          busy={session.busy}
          pendingResult={session.pendingResult}
          onCopyInvite={() => void session.copyInvite()}
          onShareInvite={() => void session.shareInvite()}
          onRefresh={() => void session.refreshRoom()}
          onStart={() => void session.handleStart()}
          onResubmit={(input) => void session.submitResult(input)}
          onRematch={() => void session.handleCreate(session.room?.gameId)}
          onBackToLobby={session.backToLobby}
        />
      )}

      {session.phase === 'playing' && session.room && (
        <DuelPlayingPanel
          room={session.room}
          me={session.me}
          opponent={session.opponent}
          renderGame={renderGame}
          onFinish={session.handleFinish}
          onDuelProgress={session.handleDuelProgress}
        />
      )}

      <p className="mt-4 text-[10px] font-bold text-gray-500 text-center">
        A sala fica disponível por 2 horas no SQLite. O placar ao vivo chega por SSE (Server-Sent
        Events) e tem atualização de segurança a cada 10s.
      </p>
    </motion.div>
  )
}
