/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { motion } from 'motion/react'
import type { Difficulty, GameRating, PuzzleConfig } from '../types'
import { resolveStartAdaptiveLevel } from '../lib/pbs'
import MathRush from '../components/MathRush'
import GridMemory from '../components/GridMemory'
import StroopTest from '../components/StroopTest'
import ShapeStack from '../components/ShapeStack'
import PatternPursuit from '../components/PatternPursuit'
import NeuralReact from '../components/NeuralReact'
import TimeAttack from '../components/TimeAttack'

interface TrainingViewProps {
  puzzle: PuzzleConfig
  difficulty: Difficulty
  rating: GameRating | undefined
  isDailyChallenge: boolean
  dailySeed: number
  circuit: { index: number; total: number } | null
  onLiveProgress: (startLevel: number, info: { adaptiveLevel: number; streak?: number }) => void
  onFinish: (
    score: number,
    accuracy: number,
    timeSpent: number,
    finalAdaptiveLevel?: number,
  ) => void
  onCancel: () => void
}

function renderPuzzleGame(
  puzzleId: string,
  difficulty: Difficulty,
  startLevel: number,
  isDailyChallenge: boolean,
  dailySeed: number,
  onLiveProgress: (info: { adaptiveLevel: number; streak?: number }) => void,
  onFinish: (score: number, accuracy: number, timeSpent: number, finalLevel?: number) => void,
) {
  const shared = {
    difficulty,
    initialAdaptiveLevel: startLevel,
    onLiveProgress,
    onFinish,
  }
  switch (puzzleId) {
    case 'math-rush':
      return (
        <MathRush
          {...shared}
          isDaily={isDailyChallenge}
          seed={isDailyChallenge ? dailySeed : undefined}
        />
      )
    case 'grid-memory':
      return <GridMemory {...shared} />
    case 'stroop-test':
      return <StroopTest {...shared} />
    case 'shape-stack':
      return <ShapeStack {...shared} />
    case 'pattern-pursuit':
      return <PatternPursuit {...shared} />
    case 'neural-react':
      return <NeuralReact {...shared} />
    case 'time-attack':
      return <TimeAttack {...shared} />
    default:
      return null
  }
}

export default function TrainingView({
  puzzle,
  difficulty,
  rating,
  isDailyChallenge,
  dailySeed,
  circuit,
  onLiveProgress,
  onFinish,
  onCancel,
}: TrainingViewProps) {
  const startLevel = resolveStartAdaptiveLevel(difficulty, rating)
  const liveCallback = (info: { adaptiveLevel: number; streak?: number }) =>
    onLiveProgress(startLevel, info)

  return (
    <motion.div
      key={`active-puzzle-${puzzle.id}-${circuit?.index ?? 0}`}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 1.03 }}
      transition={{ type: 'spring', damping: 20, stiffness: 200 }}
      className="w-full"
    >
      {circuit && (
        <div className="mb-3 sm:mb-4 bg-gray-900 text-white border-4 border-black rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
          <span className="font-black uppercase text-[11px] sm:text-xs text-orange-400">
            Copa Bio-Sensorial · Circuito Adaptativo
          </span>
          <span className="font-black text-[11px] sm:text-xs uppercase tabular-nums">
            Etapa {circuit.index + 1} de {circuit.total}: {puzzle.name}
          </span>
        </div>
      )}

      <div className="bg-white border-4 border-black rounded-2xl sm:rounded-3xl shadow-[5px_5px_0_0_#000] sm:shadow-[8px_8px_0_0_#000] p-4 sm:p-8 mb-3 sm:mb-4">
        {renderPuzzleGame(
          puzzle.id,
          difficulty,
          startLevel,
          isDailyChallenge,
          dailySeed,
          liveCallback,
          onFinish,
        )}
      </div>

      <button onClick={onCancel} className="brutalist-button w-full sm:w-auto">
        Cancelar
      </button>
    </motion.div>
  )
}
