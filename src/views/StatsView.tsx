/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { motion } from 'motion/react'
import { IconMap } from '../icons'
import type { UserStats } from '../types'
import { getCohortBenchmarks, getRankForPbs } from '../lib/pbs'
import PbsEvolutionChart from '../components/PbsEvolutionChart'
import type { RankingTab } from '../components/RankingModal'
import AchievementsPanel from '../components/stats/AchievementsPanel'
import CognitiveRadarPanel from '../components/stats/CognitiveRadarPanel'
import GameRankingPanel from '../components/stats/GameRankingPanel'
import SessionHistoryPanel from '../components/stats/SessionHistoryPanel'
import StatsSummaryCards from '../components/stats/StatsSummaryCards'

type CohortBenchmarks = ReturnType<typeof getCohortBenchmarks>
type RankInfo = ReturnType<typeof getRankForPbs>

interface StatsViewProps {
  stats: UserStats
  categoryScores: Record<string, number>
  cohortBenchmarks: CohortBenchmarks
  cohortPercentile: number
  overallRank: RankInfo
  pdfExported: boolean
  onBack: () => void
  onCalibrate: () => void
  onOpenRanking: (tab: RankingTab) => void
  onExportPdf: () => void
}

export default function StatsView({
  stats,
  categoryScores,
  cohortBenchmarks,
  cohortPercentile,
  overallRank,
  pdfExported,
  onBack,
  onCalibrate,
  onOpenRanking,
  onExportPdf,
}: StatsViewProps) {
  return (
    <motion.div
      key="stats"
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -24 }}
      transition={{ type: 'spring', damping: 25, stiffness: 300 }}
      className="max-w-5xl mx-auto w-full space-y-5 sm:space-y-8"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <button
            onClick={onBack}
            className="brutalist-button w-11 shrink-0"
            style={{ paddingInline: 0 }}
            aria-label="Voltar ao menu"
          >
            <IconMap.ChevronLeft size={16} />
          </button>
          <div className="min-w-0">
            <h2 className="text-2xl sm:text-4xl font-black tracking-tight uppercase leading-none truncate">
              Neuro Perfil
            </h2>
            <p className="text-[11px] sm:text-xs font-bold text-gray-600 mt-1 truncate">
              {stats.profile.name} · {cohortBenchmarks.label} · {stats.profile.occupation}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-3 w-full sm:w-auto">
          <button onClick={onCalibrate} className="brutalist-button w-full sm:w-auto">
            Calibrar
          </button>
          <button
            onClick={() => onOpenRanking('public')}
            className="brutalist-button w-full sm:w-auto"
          >
            Ranking público
          </button>
          <button
            onClick={() => onOpenRanking('cohort')}
            className="brutalist-button w-full sm:w-auto"
          >
            Comparar faixa
          </button>
          <button
            onClick={onExportPdf}
            className={`min-h-11 border-4 border-black rounded-xl px-3 py-2 font-black uppercase text-[11px] shadow-[3px_3px_0_0_#000] sm:shadow-[4px_4px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-[transform,box-shadow] inline-flex items-center justify-center gap-1.5 w-full sm:w-auto whitespace-nowrap ${
              pdfExported ? 'bg-brand-green text-black' : 'bg-brand-gold text-black'
            }`}
          >
            <IconMap.FileDown size={14} />
            <span>{pdfExported ? 'PDF exportado' : 'Exportar PDF'}</span>
          </button>
        </div>
      </div>

      <StatsSummaryCards
        stats={stats}
        overallRank={overallRank}
        cohortPercentile={cohortPercentile}
        cohortBenchmarks={cohortBenchmarks}
      />

      <PbsEvolutionChart
        sessions={stats.sessions}
        currentOverallPbs={stats.overallPbs}
        cohortOverallAvg={cohortBenchmarks.overallAvg}
        cohortLabel={cohortBenchmarks.label}
        gameRatings={stats.gameRatings}
      />

      <CognitiveRadarPanel categoryScores={categoryScores} cohortBenchmarks={cohortBenchmarks} />

      <GameRankingPanel gameRatings={stats.gameRatings} />

      <AchievementsPanel unlockedAchievements={stats.unlockedAchievements} />

      <SessionHistoryPanel sessions={stats.sessions} />
    </motion.div>
  )
}
