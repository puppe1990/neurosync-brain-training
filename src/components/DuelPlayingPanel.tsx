/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ReactNode } from 'react'
import type { DuelPlayer, DuelProgressInput, DuelRoom } from '../lib/duelApi'
import { findDuelGame } from '../lib/duelGames'
import { LivePlayerCard } from './DuelPlayerCards'

export interface DuelGameProps {
  gameId: string
  duelSeed: number
  onFinish: (score: number, accuracy: number, timeSpentMs: number) => void
  onDuelProgress: (progress: DuelProgressInput) => void
}

interface DuelPlayingPanelProps {
  room: DuelRoom
  me: DuelPlayer | null
  opponent: DuelPlayer | null
  renderGame: (props: DuelGameProps) => ReactNode
  onFinish: (score: number, accuracy: number, timeSpentMs: number) => void
  onDuelProgress: (progress: DuelProgressInput) => void
}

export default function DuelPlayingPanel({
  room,
  me,
  opponent,
  renderGame,
  onFinish,
  onDuelProgress,
}: DuelPlayingPanelProps) {
  const game = findDuelGame(room.gameId)
  return (
    <div className="bg-white border-4 border-black rounded-2xl sm:rounded-3xl p-4 sm:p-8 shadow-[4px_4px_0_0_#000] sm:shadow-[8px_8px_0_0_#000]">
      <div className="text-center mb-4">
        <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider sm:tracking-widest text-brand-orange">
          Duelo ao vivo · Sala {room.code}
        </span>
        <h3 className="text-lg sm:text-xl font-black uppercase">{game.name} · 60s</h3>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:gap-3 mb-4 max-w-md mx-auto">
        <LivePlayerCard player={me} label="Você" isMe />
        <LivePlayerCard player={opponent} label={opponent?.name ?? 'Adversário'} isMe={false} />
      </div>
      {renderGame({
        gameId: room.gameId,
        duelSeed: room.seed,
        onFinish,
        onDuelProgress,
      })}
    </div>
  )
}
