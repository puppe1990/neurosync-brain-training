/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { motion } from 'motion/react'
import { IconMap } from '../../icons'
import { PUZZLES, type PuzzleConfig, type UserStats } from '../../types'
import { getRankForPbs } from '../../lib/pbs'
import { GAME_ACCENTS, SHORT_CATEGORY_LABELS } from './gamePresentation'

interface MenuPuzzleGridProps {
  stats: UserStats
  onOpenPuzzle: (puzzle: PuzzleConfig) => void
  onPlayPuzzle: (puzzle: PuzzleConfig) => void
  onStartCircuit: () => void
  onOpenDuel: () => void
}

const CARD_VARIANTS = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, transition: { duration: 0.12 } },
}

export default function MenuPuzzleGrid({
  stats,
  onOpenPuzzle,
  onPlayPuzzle,
  onStartCircuit,
  onOpenDuel,
}: MenuPuzzleGridProps) {
  const timeAttackPuzzle = PUZZLES.find((puzzle) => puzzle.id === 'time-attack')
  const timeAttackRating = stats.gameRatings['time-attack']
  const timeAttackPbs = timeAttackRating?.pbs || 0
  const timeAttackLevel = timeAttackRating?.adaptiveLevel || 3
  const timeAttackTier = getRankForPbs(timeAttackPbs).tier

  return (
    <div className="md:col-span-8 grid grid-cols-2 gap-3 sm:gap-5 content-start">
      {PUZZLES.filter((puzzle) => puzzle.id !== 'time-attack').map((puzzle) => {
        const Icon = IconMap[puzzle.icon as keyof typeof IconMap]
        const rating = stats.gameRatings[puzzle.id]
        const gamePbs = rating?.pbs || 0
        const adaptiveLv = rating?.adaptiveLevel || 3
        const { tier } = getRankForPbs(gamePbs)

        return (
          <motion.div
            key={puzzle.id}
            variants={CARD_VARIANTS}
            whileTap={{ scale: 0.98 }}
            onClick={() => onOpenPuzzle(puzzle)}
            className="group cursor-pointer bg-white border-[3px] sm:border-4 border-black p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl shadow-[4px_4px_0_0_#000] sm:shadow-[6px_6px_0_0_#000] flex flex-col min-w-0 transition-[transform,box-shadow] active:translate-y-[2px] active:shadow-none sm:hover:-translate-y-1 sm:hover:shadow-[8px_8px_0_0_#000]"
          >
            <div className="flex items-start justify-between gap-2 mb-3">
              <div
                className={`w-9 h-9 sm:w-11 sm:h-11 border-2 sm:border-[3px] border-black rounded-xl flex items-center justify-center shrink-0 ${
                  GAME_ACCENTS[puzzle.id] ?? 'bg-brand-blue text-white'
                }`}
              >
                {Icon && <Icon size={20} />}
              </div>
              <div className="text-right tabular-nums">
                <span className="text-[9px] sm:text-[10px] font-black uppercase text-gray-500 block leading-none">
                  PBS
                </span>
                <span className="text-lg sm:text-2xl font-black leading-tight text-brand-blue">
                  {gamePbs > 0 ? gamePbs : '—'}
                </span>
              </div>
            </div>

            <p className="text-[10px] sm:text-[11px] font-black uppercase tracking-wide text-gray-500 mb-1 truncate">
              <span className="sm:hidden">
                {SHORT_CATEGORY_LABELS[puzzle.category] ?? puzzle.category}
              </span>
              <span className="hidden sm:inline">
                {puzzle.categories
                  .map((category) => SHORT_CATEGORY_LABELS[category] ?? category)
                  .join(' · ')}
              </span>
            </p>

            <h3 className="text-base sm:text-xl font-black uppercase leading-tight">
              {puzzle.name}
            </h3>

            <p className="hidden sm:block font-bold text-sm text-gray-600 mt-1.5 mb-4 line-clamp-2">
              {puzzle.description}
            </p>

            <div className="mt-auto pt-2.5 sm:pt-3 border-t-2 border-black/10 flex items-center justify-between gap-2 text-[9px] sm:text-[11px] font-black uppercase tabular-nums text-gray-700">
              <span className="truncate">
                {rating && rating.gamesPlayed > 0 ? tier.name : 'Sem patente'}
              </span>
              <span className="shrink-0">Nv. {adaptiveLv}</span>
            </div>
          </motion.div>
        )
      })}

      {timeAttackPuzzle && (
        <motion.div
          variants={CARD_VARIANTS}
          className="col-span-2 bg-brand-red border-4 border-black p-4 sm:p-5 rounded-2xl sm:rounded-3xl shadow-[4px_4px_0_0_#000] sm:shadow-[6px_6px_0_0_#000] text-white flex flex-col gap-4"
        >
          <div className="flex items-start gap-3 sm:gap-4">
            <div className="w-11 h-11 sm:w-14 sm:h-14 bg-brand-gold border-2 sm:border-[3px] border-black rounded-xl sm:rounded-2xl flex items-center justify-center shrink-0">
              <IconMap.Gauge size={24} className="text-black" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-wide text-brand-yellow block">
                Modo extra · {timeAttackPuzzle.categories.join(' · ')}
              </span>
              <h4 className="text-xl sm:text-3xl font-black uppercase leading-tight">
                Time Attack
              </h4>
              <p className="text-xs sm:text-sm font-bold text-red-50 mt-1">
                {timeAttackPuzzle.description}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-black uppercase text-white/95 tabular-nums">
                <span>PBS: {timeAttackPbs > 0 ? timeAttackPbs : '—'}</span>
                <span>
                  {timeAttackRating && timeAttackRating.gamesPlayed > 0
                    ? timeAttackTier.name
                    : 'Sem patente'}
                </span>
                <span>Nv. {timeAttackLevel}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 w-full">
            <button
              onClick={() => onPlayPuzzle(timeAttackPuzzle)}
              className="bg-brand-gold text-black border-[3px] sm:border-4 border-black min-h-11 px-4 py-2.5 rounded-xl font-black text-xs sm:text-sm uppercase shadow-[3px_3px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-[transform,box-shadow] whitespace-nowrap"
            >
              Jogar agora
            </button>
            <button
              onClick={() => onOpenPuzzle(timeAttackPuzzle)}
              className="bg-white text-black border-[3px] sm:border-4 border-black min-h-11 px-4 py-2.5 rounded-xl font-black text-xs sm:text-sm uppercase active:bg-gray-100 transition-colors whitespace-nowrap"
            >
              Detalhes
            </button>
          </div>
        </motion.div>
      )}

      <div className="col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-5">
        <motion.div
          variants={CARD_VARIANTS}
          className="bg-gray-900 border-4 border-black p-4 sm:p-5 rounded-2xl sm:rounded-3xl flex flex-col justify-between items-start gap-3 shadow-[4px_4px_0_0_#000] sm:shadow-[6px_6px_0_0_#000]"
        >
          <div className="flex flex-col text-left">
            <span className="text-orange-400 font-black uppercase text-[11px] sm:text-xs tracking-wide">
              Circuito adaptativo · 3 jogos
            </span>
            <h4 className="text-white text-lg sm:text-2xl font-black tracking-tight uppercase leading-tight mt-0.5">
              Copa Bio-Sensorial
            </h4>
            <p className="text-gray-300 text-[11px] sm:text-xs font-bold mt-1">
              Treine as áreas mais fracas em sequência para equilibrar o PBS.
            </p>
          </div>
          <button
            onClick={onStartCircuit}
            className="w-full bg-white text-black border-[3px] sm:border-4 border-black min-h-11 px-4 py-2.5 rounded-xl font-black text-xs sm:text-sm uppercase shadow-[3px_3px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-colors sm:hover:bg-brand-gold"
          >
            Jogar circuito
          </button>
        </motion.div>

        <motion.div
          variants={CARD_VARIANTS}
          className="bg-brand-blue border-4 border-black p-4 sm:p-5 rounded-2xl sm:rounded-3xl flex flex-col justify-between items-start gap-3 shadow-[4px_4px_0_0_#000] sm:shadow-[6px_6px_0_0_#000]"
        >
          <div className="flex flex-col text-left">
            <span className="text-brand-gold font-black uppercase text-[11px] sm:text-xs tracking-wide">
              Multiplayer · 1v1 · 60s
            </span>
            <h4 className="text-white text-lg sm:text-2xl font-black tracking-tight uppercase leading-tight mt-0.5">
              Duelo de Cálculo
            </h4>
            <p className="text-blue-100 text-[11px] sm:text-xs font-bold mt-1">
              Desafie um amigo na mesma sequência de contas.
            </p>
          </div>
          <button
            onClick={onOpenDuel}
            className="w-full bg-brand-gold text-black border-[3px] sm:border-4 border-black min-h-11 px-4 py-2.5 rounded-xl font-black text-xs sm:text-sm uppercase shadow-[3px_3px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-colors sm:hover:bg-white"
          >
            Criar ou entrar
          </button>
        </motion.div>
      </div>
    </div>
  )
}
