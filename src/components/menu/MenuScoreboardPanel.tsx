/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { motion } from 'motion/react'
import { COGNITIVE_CATEGORIES, type UserStats } from '../../types'
import { getCohortBenchmarks, getRankForPbs } from '../../lib/pbs'
import { SHORT_CATEGORY_LABELS } from './gamePresentation'

type CohortBenchmarks = ReturnType<typeof getCohortBenchmarks>
type RankInfo = ReturnType<typeof getRankForPbs>

interface MenuScoreboardPanelProps {
  stats: UserStats
  categoryScores: Record<string, number>
  cohortBenchmarks: CohortBenchmarks
  cohortPercentile: number
  overallRank: RankInfo
  isChallengeDoneToday: boolean
  onPlayDaily: () => void
  onCalibrate: () => void
  onViewStats: () => void
}

export default function MenuScoreboardPanel({
  stats,
  categoryScores,
  cohortBenchmarks,
  cohortPercentile,
  overallRank,
  isChallengeDoneToday,
  onPlayDaily,
  onCalibrate,
  onViewStats,
}: MenuScoreboardPanelProps) {
  return (
    <motion.div
      variants={{
        initial: { opacity: 0, x: -24 },
        animate: { opacity: 1, x: 0 },
        exit: { opacity: 0, x: -16, transition: { duration: 0.18 } },
      }}
      className="md:col-span-4 flex flex-col gap-6"
    >
      <div className="bg-brand-blue border-4 border-black p-5 sm:p-6 rounded-3xl shadow-[5px_5px_0_0_#000] sm:shadow-[8px_8px_0_0_#000] relative overflow-hidden flex flex-col text-white">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-[11px] font-black uppercase tracking-wider text-blue-100 block">
              Peak Brain Score
            </span>
            <div className="flex items-baseline gap-1 sm:gap-1.5 mt-1 whitespace-nowrap">
              <span className="text-5xl sm:text-5xl font-black italic tabular-nums leading-none">
                {stats.overallPbs}
              </span>
              <span className="text-xs sm:text-sm font-black text-blue-100">/ 1000</span>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1 sm:gap-1.5 shrink-0">
            <span className="bg-brand-gold text-black border-2 border-black px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg text-[9px] sm:text-[10px] font-black uppercase">
              {overallRank.tier.name}
            </span>
            <span className="text-[11px] font-bold text-blue-100 tabular-nums">
              Sequência {stats.dailyStreak}d
            </span>
          </div>
        </div>

        <p className="text-xs font-bold text-blue-100 mt-3 mb-4">
          {stats.overallPbs > 0
            ? `Média da faixa ${stats.profile.ageGroup}: ${cohortBenchmarks.overallAvg} · Top ${100 - cohortPercentile + 1}%`
            : 'Jogue os desafios para calcular seu PBS pela média dos jogos.'}
        </p>

        <div className="bg-white text-gray-900 border-2 border-black p-3 rounded-xl mb-4 shadow-[3px_3px_0_0_rgba(0,0,0,0.25)]">
          <p className="text-[11px] font-black uppercase text-brand-orange mb-0.5">
            Desafio de hoje · Neural Prime
          </p>
          <p className="text-[13px] sm:text-sm font-bold leading-snug">
            {isChallengeDoneToday
              ? 'Desafio diário concluído. Sua sequência foi registrada.'
              : 'Partida cronometrada com semente diária para elevar seu PBS.'}
          </p>
        </div>

        <div className="flex flex-col gap-2 mt-auto">
          <button
            disabled={isChallengeDoneToday}
            onClick={onPlayDaily}
            className={`w-full border-4 border-black rounded-xl min-h-12 px-4 py-3 font-black uppercase text-sm transition-[transform,box-shadow] ${
              isChallengeDoneToday
                ? 'bg-white/95 text-blue-950 border-blue-950 cursor-not-allowed'
                : 'bg-brand-gold text-black shadow-[4px_4px_0_0_#000] active:translate-y-[2px] active:shadow-none'
            }`}
          >
            {isChallengeDoneToday ? 'Desafio concluído' : 'Jogar desafio diário'}
          </button>

          {!stats.profile.calibrated && (
            <button
              onClick={onCalibrate}
              className="w-full bg-white text-gray-900 border-4 border-black rounded-xl min-h-11 py-2.5 font-black text-xs uppercase shadow-[3px_3px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-[transform,box-shadow]"
            >
              Calibrar nível inicial
            </button>
          )}
        </div>
      </div>

      <div className="bg-white border-4 border-black p-4 sm:p-5 rounded-3xl shadow-[4px_4px_0_0_#000] sm:shadow-[6px_6px_0_0_#000]">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-black uppercase text-[11px] sm:text-xs text-gray-600 tracking-wider">
            6 áreas cognitivas
          </h3>
          <button
            onClick={onViewStats}
            className="text-[11px] sm:text-xs font-black uppercase text-brand-blue underline underline-offset-4"
          >
            Ver radar
          </button>
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-1">
          {COGNITIVE_CATEGORIES.map((cat) => {
            const val = categoryScores[cat] || 0
            const cohortVal = cohortBenchmarks.categories[cat]
            return (
              <div key={cat} className="min-w-0">
                <div className="flex justify-between items-baseline gap-1.5 text-[11px] font-black mb-1">
                  <span className="truncate md:hidden">{SHORT_CATEGORY_LABELS[cat] ?? cat}</span>
                  <span className="truncate hidden md:inline">{cat}</span>
                  <span className="tabular-nums text-gray-700 shrink-0">
                    {val > 0 ? val : '—'}{' '}
                    <span className="text-[10px] text-gray-500 font-bold">/{cohortVal}</span>
                  </span>
                </div>
                <div className="relative h-2 bg-gray-100 border-2 border-black rounded-full overflow-hidden">
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-brand-orange z-10"
                    style={{ left: `${cohortVal / 10}%` }}
                    title={`Média da faixa: ${cohortVal}`}
                  />
                  <div
                    className="h-full bg-brand-blue transition-all duration-300"
                    style={{ width: `${val / 10}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </motion.div>
  )
}
