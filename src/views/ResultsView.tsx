/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { motion } from 'motion/react'
import type { PuzzleConfig, PuzzleResult, UserStats } from '../types'
import { getRankForPbs } from '../lib/pbs'

interface ResultsViewProps {
  stats: UserStats
  lastResult: PuzzleResult
  selectedPuzzle: PuzzleConfig | null
  categoryScores: Record<string, number>
  hasMoreInCircuit: boolean
  isCircuitFinished: boolean
  circuitIndex: number
  circuitLength: number
  onNextInCircuit: () => void
  onPlayAgain: () => void
  onGoMenu: () => void
}

export default function ResultsView({
  stats,
  lastResult,
  selectedPuzzle,
  categoryScores,
  hasMoreInCircuit,
  isCircuitFinished,
  circuitIndex,
  circuitLength,
  onNextInCircuit,
  onPlayAgain,
  onGoMenu,
}: ResultsViewProps) {
  const updatedRating = stats.gameRatings[lastResult.puzzleId]
  const gameRank = getRankForPbs(updatedRating?.pbs || lastResult.sessionPbs)

  return (
    <motion.div
      key="results"
      initial={{ opacity: 0, scale: 0.9, y: 24 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.94, y: 16 }}
      transition={{ type: 'spring', damping: 18, stiffness: 220 }}
      className="max-w-lg mx-auto w-full text-center"
    >
      <div className="bg-brand-blue border-4 border-black p-6 sm:p-10 rounded-3xl shadow-[5px_5px_0_0_#000] sm:shadow-[8px_8px_0_0_#000] mb-5 sm:mb-6 relative overflow-hidden text-white">
        <span className="text-[10px] sm:text-xs font-black tracking-[0.16em] sm:tracking-[0.2em] opacity-85 mb-2 block uppercase">
          PBS da partida · {selectedPuzzle?.name}
        </span>
        <h2 className="text-6xl sm:text-7xl font-black tracking-tighter mb-3 italic tabular-nums">
          {lastResult.sessionPbs}
        </h2>
        <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] sm:text-sm font-black uppercase">
          <span className="bg-black/25 px-3 py-1 rounded-lg tabular-nums">
            PBS Jogo: {updatedRating?.pbs || lastResult.sessionPbs}{' '}
            <span className={lastResult.gamePbsDelta >= 0 ? 'text-brand-green' : 'text-brand-red'}>
              ({lastResult.gamePbsDelta >= 0 ? '+' : ''}
              {lastResult.gamePbsDelta})
            </span>
          </span>
          <span className="bg-black/25 px-3 py-1 rounded-lg tabular-nums">
            PBS Geral: {stats.overallPbs}{' '}
            <span className={lastResult.pbsDelta >= 0 ? 'text-brand-gold' : 'text-brand-red'}>
              ({lastResult.pbsDelta >= 0 ? '+' : ''}
              {lastResult.pbsDelta})
            </span>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 mb-5 sm:mb-6">
        <div className="bg-white border-[3px] sm:border-4 border-black p-3.5 sm:p-4 rounded-2xl shadow-[3px_3px_0_0_#000] sm:shadow-[4px_4px_0_0_#000]">
          <span className="text-[10px] font-black uppercase text-gray-600 block mb-1">
            Precisão
          </span>
          <span className="text-2xl font-black tabular-nums">
            {(lastResult.accuracy * 100).toFixed(0)}%
          </span>
        </div>
        <div className="bg-white border-[3px] sm:border-4 border-black p-3.5 sm:p-4 rounded-2xl shadow-[3px_3px_0_0_#000] sm:shadow-[4px_4px_0_0_#000]">
          <span className="text-[10px] font-black uppercase text-gray-600 block mb-1">Tempo</span>
          <span className="text-2xl font-black tabular-nums">
            {(lastResult.timeSpent / 1000).toFixed(1)}s
          </span>
        </div>
        <div className="bg-brand-yellow border-[3px] sm:border-4 border-black p-3.5 sm:p-4 rounded-2xl shadow-[3px_3px_0_0_#000] sm:shadow-[4px_4px_0_0_#000]">
          <span className="text-[10px] font-black uppercase text-gray-600 block mb-1">
            Nível adaptativo
          </span>
          <span className="text-lg sm:text-xl font-black tabular-nums">
            Nv. {lastResult.adaptiveLevelStart} → {lastResult.adaptiveLevelEnd}
          </span>
        </div>
        <div
          className={`border-[3px] sm:border-4 border-black p-3.5 sm:p-4 rounded-2xl shadow-[3px_3px_0_0_#000] sm:shadow-[4px_4px_0_0_#000] ${gameRank.tier.bgClass} ${gameRank.tier.textClass}`}
        >
          <span className="text-[10px] font-black uppercase opacity-75 block mb-1">Patente</span>
          <span className="text-sm font-black uppercase block">{gameRank.tier.name}</span>
        </div>
      </div>

      <div className="bg-white border-4 border-black rounded-2xl p-4 mb-6 text-left">
        <span className="text-[10px] font-black uppercase text-gray-500 block mb-2">
          Áreas Cognitivas Alimentadas
        </span>
        <div className="flex flex-wrap gap-3 text-sm font-black">
          {lastResult.categories.map((cat) => (
            <span key={cat} className="text-brand-blue">
              {cat}: {categoryScores[cat]} / 1000
            </span>
          ))}
        </div>
      </div>

      {hasMoreInCircuit ? (
        <button
          onClick={onNextInCircuit}
          className="w-full bg-brand-orange border-4 border-black p-4 sm:p-5 rounded-2xl font-black text-base sm:text-xl text-white uppercase shadow-[4px_4px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-[transform,box-shadow]"
        >
          Próximo jogo do circuito ({circuitIndex + 2}/{circuitLength})
        </button>
      ) : isCircuitFinished ? (
        <button
          onClick={onNextInCircuit}
          className="w-full bg-brand-green border-4 border-black p-4 sm:p-5 rounded-2xl font-black text-base sm:text-xl text-black uppercase shadow-[4px_4px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-[transform,box-shadow]"
        >
          Circuito concluído · Ver Neuro Perfil
        </button>
      ) : (
        <div className="flex gap-3">
          <button
            onClick={onPlayAgain}
            className="flex-1 min-h-12 bg-white border-4 border-black p-3.5 sm:p-4 rounded-2xl font-black text-sm sm:text-base uppercase shadow-[4px_4px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-[transform,box-shadow]"
          >
            Jogar novamente
          </button>
          <button
            onClick={onGoMenu}
            className="flex-1 min-h-12 bg-brand-orange border-4 border-black p-3.5 sm:p-4 rounded-2xl font-black text-sm sm:text-base text-white uppercase shadow-[4px_4px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-[transform,box-shadow]"
          >
            Menu principal
          </button>
        </div>
      )}
    </motion.div>
  )
}
