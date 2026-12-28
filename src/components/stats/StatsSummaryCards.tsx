/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { UserStats } from '../../types'
import { getCohortBenchmarks, getRankForPbs } from '../../lib/pbs'

type CohortBenchmarks = ReturnType<typeof getCohortBenchmarks>
type RankInfo = ReturnType<typeof getRankForPbs>

interface StatsSummaryCardsProps {
  stats: UserStats
  overallRank: RankInfo
  cohortPercentile: number
  cohortBenchmarks: CohortBenchmarks
}

export default function StatsSummaryCards({
  stats,
  overallRank,
  cohortPercentile,
  cohortBenchmarks,
}: StatsSummaryCardsProps) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-6">
      <div className="col-span-2 sm:col-span-1 bg-brand-blue text-white border-4 border-black p-5 sm:p-6 rounded-3xl shadow-[5px_5px_0_0_#000] sm:shadow-[8px_8px_0_0_#000]">
        <span className="text-[11px] sm:text-xs font-black uppercase opacity-85 block mb-1">
          Peak Brain Score (PBS)
        </span>
        <div className="flex items-baseline gap-2">
          <span className="text-5xl sm:text-6xl font-black italic tabular-nums leading-none">
            {stats.overallPbs}
          </span>
          <span className="text-sm font-black opacity-80">/ 1000</span>
        </div>
        <span className="text-[11px] sm:text-xs font-bold block mt-2.5">
          {overallRank.tier.name} · Medalha {overallRank.tier.medal}
        </span>
      </div>

      <div className="bg-brand-gold border-4 border-black p-4 sm:p-6 rounded-2xl sm:rounded-3xl shadow-[4px_4px_0_0_#000] sm:shadow-[8px_8px_0_0_#000]">
        <span className="text-[10px] sm:text-xs font-black uppercase text-gray-800/80 block mb-1 leading-tight">
          Comparação etária
        </span>
        <span className="text-2xl sm:text-5xl font-black italic tabular-nums block leading-tight whitespace-nowrap">
          {stats.overallPbs > 0 ? `Top ${100 - cohortPercentile + 1}%` : '--'}
        </span>
        <span className="text-[10px] sm:text-xs font-bold text-gray-900 block mt-2 leading-snug">
          Média {stats.profile.ageGroup}: {cohortBenchmarks.overallAvg} PBS
        </span>
      </div>

      <div className="bg-brand-red border-4 border-black p-4 sm:p-6 rounded-2xl sm:rounded-3xl shadow-[4px_4px_0_0_#000] sm:shadow-[8px_8px_0_0_#000] text-white">
        <span className="text-[10px] sm:text-xs font-black uppercase opacity-85 block mb-1 leading-tight">
          Sessões & sequência
        </span>
        <span className="text-2xl sm:text-5xl font-black italic tabular-nums block leading-tight whitespace-nowrap">
          {stats.sessions.length} jogos
        </span>
        <span className="text-[10px] sm:text-xs font-bold block mt-2 leading-snug">
          Sequência de {stats.dailyStreak} dias
        </span>
      </div>
    </div>
  )
}
