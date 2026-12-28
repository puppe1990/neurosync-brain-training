/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PUZZLES, type GameRating } from '../../types'
import { getRankForPbs } from '../../lib/pbs'

interface GameRankingPanelProps {
  gameRatings: Record<string, GameRating>
}

export default function GameRankingPanel({ gameRatings }: GameRankingPanelProps) {
  return (
    <div className="bg-white border-4 border-black rounded-3xl p-4 sm:p-8 shadow-[5px_5px_0_0_#000] sm:shadow-[8px_8px_0_0_#000]">
      <h3 className="text-[11px] sm:text-xs font-black uppercase tracking-wider text-gray-600 mb-3 sm:mb-4">
        Pontuação por jogo (média direta do PBS geral)
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {PUZZLES.map((puzzle) => {
          const rating = gameRatings[puzzle.id]
          const pbs = rating?.pbs || 0
          const { tier, progressToNext } = getRankForPbs(pbs)
          return (
            <div
              key={puzzle.id}
              className="border-4 border-black rounded-2xl p-4 flex flex-col justify-between bg-brand-yellow/40"
            >
              <div>
                <div className="flex justify-between items-start mb-1">
                  <span className="font-black uppercase text-base">{puzzle.name}</span>
                  <span className="font-black text-2xl text-brand-blue tabular-nums">{pbs}</span>
                </div>
                <p className="text-[11px] font-bold text-gray-600 mb-3">
                  {puzzle.categories.join(' · ')}
                </p>
              </div>

              <div>
                <div className="flex justify-between text-[11px] font-black uppercase mb-1 tabular-nums">
                  <span>
                    {tier.name} ({tier.medal})
                  </span>
                  <span>Nv. {rating?.adaptiveLevel || 3}</span>
                </div>
                <div className="h-2 bg-white border border-black rounded-full overflow-hidden">
                  <div className="h-full bg-brand-green" style={{ width: `${progressToNext}%` }} />
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
