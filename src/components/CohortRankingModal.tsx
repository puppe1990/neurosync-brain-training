/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { motion } from 'motion/react'
import { IconMap } from '../icons'
import { COGNITIVE_CATEGORIES, PUZZLES, UserStats } from '../types'
import {
  RANK_TIERS,
  calculateCategoryScores,
  getCohortBenchmarks,
  getCohortPercentile,
  getRankForPbs,
} from '../lib/pbs'

interface CohortRankingModalProps {
  stats: UserStats
  onClose: () => void
}

export default function CohortRankingModal({ stats, onClose }: CohortRankingModalProps) {
  const cohort = getCohortBenchmarks(stats.profile)
  const percentile = getCohortPercentile(stats.overallPbs, cohort.overallAvg)
  const categoryScores = calculateCategoryScores(stats.gameRatings)
  const overallRank = getRankForPbs(stats.overallPbs)

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white border-4 border-black rounded-3xl shadow-[10px_10px_0px_0px_rgba(0,0,0,1)] max-w-2xl w-full p-6 sm:p-8 my-auto"
      >
        <div className="flex items-center justify-between gap-4 mb-6">
          <div>
            <span className="text-xs font-black uppercase tracking-widest text-brand-orange">
              Comparação por Perfil · {cohort.label}
            </span>
            <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-tight">
              Ranking & Patentes PBS
            </h2>
          </div>
          <button onClick={onClose} className="brutalist-button">
            Fechar
          </button>
        </div>

        {/* Summary Banner */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div className="bg-brand-blue text-white border-4 border-black rounded-2xl p-4">
            <span className="text-[10px] font-black uppercase opacity-80 block">Seu PBS Geral</span>
            <span className="text-4xl font-black italic tabular-nums">{stats.overallPbs}</span>
            <span className="text-xs font-bold block mt-1 opacity-90">{overallRank.tier.name}</span>
          </div>
          <div className="bg-brand-yellow border-4 border-black rounded-2xl p-4">
            <span className="text-[10px] font-black uppercase text-gray-600 block">
              Média Faixa {stats.profile.ageGroup}
            </span>
            <span className="text-4xl font-black italic tabular-nums">{cohort.overallAvg}</span>
            <span className="text-xs font-bold block mt-1 text-gray-600">
              Referência populacional
            </span>
          </div>
          <div className="bg-brand-green border-4 border-black rounded-2xl p-4">
            <span className="text-[10px] font-black uppercase text-black/70 block">
              Percentil Estimado
            </span>
            <span className="text-4xl font-black italic tabular-nums">
              {stats.overallPbs > 0 ? `Top ${100 - percentile + 1}%` : '--'}
            </span>
            <span className="text-xs font-bold block mt-1 text-black/80">
              {stats.overallPbs > 0 ? `Acima de ${percentile}% do grupo` : 'Jogue para ranquear'}
            </span>
          </div>
        </div>

        {/* Category Comparison */}
        <div className="mb-6">
          <h3 className="text-xs font-black uppercase tracking-widest text-gray-500 mb-3">
            Comparativo por Categoria (Você vs Média da Faixa)
          </h3>
          <div className="space-y-2.5">
            {COGNITIVE_CATEGORIES.map((cat) => {
              const userVal = categoryScores[cat] || 0
              const avgVal = cohort.categories[cat]
              const diff = userVal - avgVal
              return (
                <div key={cat} className="border-2 border-black rounded-xl p-3 bg-gray-50">
                  <div className="flex justify-between items-center text-xs font-black uppercase mb-1.5">
                    <span>{cat}</span>
                    <div className="flex items-center gap-3 tabular-nums">
                      <span className="text-gray-500">Média: {avgVal}</span>
                      <span className="text-brand-blue">Você: {userVal}</span>
                      {userVal > 0 && (
                        <span className={diff >= 0 ? 'text-green-700' : 'text-red-600'}>
                          {diff >= 0 ? `+${diff}` : diff}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="relative h-2.5 bg-gray-200 rounded-full overflow-hidden border border-black">
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-brand-orange z-10"
                      style={{ left: `${avgVal / 10}%` }}
                      title={`Média: ${avgVal}`}
                    />
                    <div
                      className="h-full bg-brand-blue transition-all"
                      style={{ width: `${userVal / 10}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Game Ranks */}
        <div className="mb-6">
          <h3 className="text-xs font-black uppercase tracking-widest text-gray-500 mb-3">
            Patentes por Jogo
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {PUZZLES.map((puzzle) => {
              const rating = stats.gameRatings[puzzle.id]
              const pbs = rating?.pbs || 0
              const { tier } = getRankForPbs(pbs)
              return (
                <div
                  key={puzzle.id}
                  className="border-2 border-black rounded-xl p-3 flex items-center justify-between bg-white"
                >
                  <div>
                    <p className="font-black text-sm uppercase">{puzzle.name}</p>
                    <p className="text-[11px] font-bold text-gray-500">
                      {rating ? `${tier.name} · Medalha ${tier.medal}` : 'Ainda não jogado'}
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <span className="font-black text-lg text-brand-blue block">{pbs}</span>
                    <span className="text-[10px] font-black uppercase text-gray-400">
                      Nv. {rating?.adaptiveLevel || 3}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Tier Ladder */}
        <div>
          <h3 className="text-xs font-black uppercase tracking-widest text-gray-500 mb-2">
            Escala de Medalhas PBS (0 – 1.000)
          </h3>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {RANK_TIERS.map((tier) => (
              <div
                key={tier.id}
                className={`border-2 border-black rounded-xl p-2 text-center ${tier.bgClass} ${tier.textClass}`}
              >
                <IconMap.Medal size={16} className="mx-auto mb-1" />
                <p className="text-[10px] font-black uppercase leading-tight">{tier.medal}</p>
                <p className="text-[9px] font-bold opacity-80 tabular-nums">{tier.minPbs}+</p>
              </div>
            ))}
          </div>
        </div>
      </motion.div>
    </div>
  )
}
