/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { DuelPlayer } from '../lib/duelApi'

export function PlayerSlot({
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

export function LivePlayerCard({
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
