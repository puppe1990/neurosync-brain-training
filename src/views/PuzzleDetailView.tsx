/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { motion, AnimatePresence } from 'motion/react'
import { IconMap } from '../icons'
import type { Difficulty, GameRating, PuzzleConfig } from '../types'
import { getRankForPbs } from '../lib/pbs'
import TutorialOverlay from '../components/TutorialOverlay'

const DIFFICULTY_OPTIONS: { id: Difficulty; label: string }[] = [
  { id: 'ADAPTIVE', label: 'ADAPTATIVO' },
  { id: 'EASY', label: 'FÁCIL' },
  { id: 'NORMAL', label: 'NORMAL' },
  { id: 'HARD', label: 'DIFÍCIL' },
  { id: 'CHAMPION', label: 'CAMPEÃO' },
]

interface PuzzleDetailViewProps {
  puzzle: PuzzleConfig
  rating: GameRating | undefined
  selectedDifficulty: Difficulty
  showTutorial: boolean
  onSelectDifficulty: (difficulty: Difficulty) => void
  onBack: () => void
  onStart: () => void
  onShowTutorial: () => void
  onCloseTutorial: () => void
}

export default function PuzzleDetailView({
  puzzle,
  rating,
  selectedDifficulty,
  showTutorial,
  onSelectDifficulty,
  onBack,
  onStart,
  onShowTutorial,
  onCloseTutorial,
}: PuzzleDetailViewProps) {
  const gamePbs = rating?.pbs || 0
  const bestPbs = rating?.bestPbs || 0
  const adaptiveLv = rating?.adaptiveLevel || 3
  const { tier, progressToNext } = getRankForPbs(gamePbs)
  const Icon = IconMap[puzzle.icon as keyof typeof IconMap]

  return (
    <motion.div
      key="puzzle-detail"
      initial={{ opacity: 0, x: 30 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -30 }}
      transition={{ type: 'spring', damping: 25, stiffness: 300 }}
      className="max-w-2xl mx-auto w-full"
    >
      <button onClick={onBack} className="brutalist-button mb-4 sm:mb-8">
        <IconMap.ChevronLeft size={14} />
        <span>Voltar</span>
      </button>

      <div className="bg-white brutalist-card p-4 sm:p-8">
        <div className="flex items-center gap-3 sm:gap-5 mb-4 sm:mb-6">
          <div className="w-14 h-14 sm:w-20 sm:h-20 bg-brand-blue border-[3px] sm:border-4 border-black rounded-xl sm:rounded-2xl flex items-center justify-center shadow-[3px_3px_0_0_#000] sm:shadow-[4px_4px_0_0_#000] shrink-0">
            {Icon && <Icon size={28} className="text-white" />}
          </div>
          <div className="min-w-0">
            <span className="text-[10px] sm:text-xs font-black uppercase text-brand-orange tracking-wider block">
              {puzzle.categories.join(' · ')}
            </span>
            <h2 className="text-2xl sm:text-4xl font-black tracking-tight uppercase leading-tight">
              {puzzle.name}
            </h2>
          </div>
        </div>

        <p className="text-sm sm:text-lg font-bold leading-relaxed mb-4 sm:mb-6 text-gray-600">
          {puzzle.description}
        </p>

        <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-5 sm:mb-6">
          <div className="p-2.5 sm:p-4 bg-brand-yellow border-[3px] sm:border-4 border-black rounded-xl sm:rounded-2xl">
            <span className="block text-[9px] sm:text-[10px] font-black uppercase text-gray-600 mb-0.5 sm:mb-1">
              PBS
            </span>
            <span className="text-2xl sm:text-3xl font-black tabular-nums">{gamePbs}</span>
            <span className="text-[10px] sm:text-[11px] font-bold text-gray-600 block">
              Melhor {bestPbs}
            </span>
          </div>

          <div
            className={`p-2.5 sm:p-4 border-[3px] sm:border-4 border-black rounded-xl sm:rounded-2xl ${tier.bgClass} ${tier.textClass}`}
          >
            <span className="block text-[9px] sm:text-[10px] font-black uppercase opacity-75 mb-0.5 sm:mb-1">
              Patente
            </span>
            <span className="text-[10px] sm:text-lg font-black uppercase leading-tight block break-words">
              {tier.name}
            </span>
            <span className="text-[10px] sm:text-[11px] font-bold opacity-80 block">
              {tier.medal}
            </span>
          </div>

          <div className="p-2.5 sm:p-4 bg-brand-green/25 border-[3px] sm:border-4 border-black rounded-xl sm:rounded-2xl">
            <span className="block text-[9px] sm:text-[10px] font-black uppercase text-gray-600 mb-0.5 sm:mb-1">
              Nível
            </span>
            <span className="text-2xl sm:text-3xl font-black tabular-nums">Nv. {adaptiveLv}</span>
            <span className="text-[10px] sm:text-[11px] font-bold text-gray-600 block">de 20</span>
          </div>
        </div>

        <div className="mb-4 sm:mb-8 bg-gray-50 border-2 border-black rounded-xl sm:rounded-2xl p-2.5 sm:p-4">
          <div className="flex justify-between gap-2 text-[11px] sm:text-xs font-black uppercase mb-1.5">
            <span>Próxima patente</span>
            <span className="tabular-nums shrink-0">
              {tier.nextMinPbs ? `${gamePbs} / ${tier.nextMinPbs} PBS` : 'Patente máxima'}
            </span>
          </div>
          <div className="h-3 bg-white border-2 border-black rounded-full overflow-hidden">
            <div
              className="h-full bg-brand-blue transition-all"
              style={{ width: `${progressToNext}%` }}
            />
          </div>
        </div>

        <div className="mb-4 sm:mb-8">
          <span className="block text-[10px] font-black uppercase text-gray-600 mb-2">
            Dificuldade
          </span>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {DIFFICULTY_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                onClick={() => onSelectDifficulty(opt.id)}
                className={`min-h-10 py-2 px-2 border-2 sm:border-4 border-black rounded-xl font-black text-[10px] transition-colors ${
                  selectedDifficulty === opt.id
                    ? 'bg-brand-blue text-white shadow-[2px_2px_0_0_#000]'
                    : 'bg-white active:bg-brand-yellow sm:hover:bg-brand-yellow'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row gap-2.5 sm:gap-4">
          <button
            className="flex-1 bg-white border-4 border-black rounded-xl sm:rounded-2xl min-h-12 py-3 sm:py-5 font-black text-xs sm:text-base tracking-wide uppercase shadow-[3px_3px_0_0_#000] sm:shadow-[4px_4px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-[transform,box-shadow] flex items-center justify-center gap-2"
            onClick={onShowTutorial}
          >
            <IconMap.HelpCircle size={18} />
            Como jogar
          </button>
          <button
            className="flex-[2] bg-brand-blue text-white border-4 border-black rounded-xl sm:rounded-2xl min-h-12 py-3 sm:py-5 font-black text-base sm:text-lg tracking-wide uppercase shadow-[3px_3px_0_0_#000] sm:shadow-[4px_4px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-[transform,box-shadow]"
            onClick={onStart}
          >
            Começar treino
          </button>
        </div>
      </div>

      <AnimatePresence>
        {showTutorial && puzzle.tutorial && (
          <TutorialOverlay steps={puzzle.tutorial} onClose={onCloseTutorial} />
        )}
      </AnimatePresence>
    </motion.div>
  )
}
