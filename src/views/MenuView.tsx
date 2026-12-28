/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { motion } from 'motion/react'
import type { PuzzleConfig, UserStats } from '../types'
import { getCohortBenchmarks, getRankForPbs } from '../lib/pbs'
import MenuPuzzleGrid from '../components/menu/MenuPuzzleGrid'
import MenuScoreboardPanel from '../components/menu/MenuScoreboardPanel'

type CohortBenchmarks = ReturnType<typeof getCohortBenchmarks>
type RankInfo = ReturnType<typeof getRankForPbs>

interface MenuViewProps {
  stats: UserStats
  categoryScores: Record<string, number>
  cohortBenchmarks: CohortBenchmarks
  cohortPercentile: number
  overallRank: RankInfo
  isChallengeDoneToday: boolean
  onPlayDaily: () => void
  onCalibrate: () => void
  onViewStats: () => void
  onOpenPuzzle: (puzzle: PuzzleConfig) => void
  onPlayPuzzle: (puzzle: PuzzleConfig) => void
  onStartCircuit: () => void
  onOpenDuel: () => void
}

export default function MenuView({
  stats,
  categoryScores,
  cohortBenchmarks,
  cohortPercentile,
  overallRank,
  isChallengeDoneToday,
  onPlayDaily,
  onCalibrate,
  onViewStats,
  onOpenPuzzle,
  onPlayPuzzle,
  onStartCircuit,
  onOpenDuel,
}: MenuViewProps) {
  return (
    <motion.div
      key="menu"
      initial="initial"
      animate="animate"
      exit="exit"
      variants={{
        initial: { opacity: 0 },
        animate: {
          opacity: 1,
          transition: {
            staggerChildren: 0.08,
            delayChildren: 0.1,
            when: 'beforeChildren',
          },
        },
        exit: {
          opacity: 0,
          transition: {
            staggerChildren: 0.04,
            staggerDirection: -1,
            when: 'afterChildren',
          },
        },
      }}
      className="grid grid-cols-1 md:grid-cols-12 gap-8"
    >
      <MenuScoreboardPanel
        stats={stats}
        categoryScores={categoryScores}
        cohortBenchmarks={cohortBenchmarks}
        cohortPercentile={cohortPercentile}
        overallRank={overallRank}
        isChallengeDoneToday={isChallengeDoneToday}
        onPlayDaily={onPlayDaily}
        onCalibrate={onCalibrate}
        onViewStats={onViewStats}
      />
      <MenuPuzzleGrid
        stats={stats}
        onOpenPuzzle={onOpenPuzzle}
        onPlayPuzzle={onPlayPuzzle}
        onStartCircuit={onStartCircuit}
        onOpenDuel={onOpenDuel}
      />
    </motion.div>
  )
}
