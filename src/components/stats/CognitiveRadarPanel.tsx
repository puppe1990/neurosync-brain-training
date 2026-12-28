/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { COGNITIVE_CATEGORIES } from '../../types'
import { getCohortBenchmarks } from '../../lib/pbs'
import CognitiveRadar from '../CognitiveRadar'

type CohortBenchmarks = ReturnType<typeof getCohortBenchmarks>

interface CognitiveRadarPanelProps {
  categoryScores: Record<string, number>
  cohortBenchmarks: CohortBenchmarks
}

export default function CognitiveRadarPanel({
  categoryScores,
  cohortBenchmarks,
}: CognitiveRadarPanelProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 bg-white border-4 border-black rounded-3xl p-4 sm:p-8 shadow-[5px_5px_0_0_#000] sm:shadow-[8px_8px_0_0_#000]">
      <div className="lg:col-span-5 flex flex-col items-center justify-center">
        <h3 className="text-[11px] sm:text-xs font-black uppercase tracking-wider text-gray-600 mb-3">
          Mapa cognitivo (você vs faixa)
        </h3>
        <CognitiveRadar
          userScores={categoryScores}
          cohortScores={cohortBenchmarks.categories}
          size={270}
        />
      </div>

      <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 content-center">
        {COGNITIVE_CATEGORIES.map((cat) => {
          const score = categoryScores[cat] || 0
          const avg = cohortBenchmarks.categories[cat]
          const diff = score - avg
          return (
            <div key={cat} className="border-2 border-black rounded-2xl p-4 bg-gray-50">
              <div className="flex justify-between items-start mb-2">
                <span className="font-black text-sm uppercase">{cat}</span>
                <span className="font-black text-xl text-brand-blue tabular-nums">{score}</span>
              </div>
              <div className="relative h-2.5 bg-white border border-black rounded-full overflow-hidden mb-1.5">
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-brand-orange z-10"
                  style={{ left: `${avg / 10}%` }}
                />
                <div className="h-full bg-brand-blue" style={{ width: `${score / 10}%` }} />
              </div>
              <div className="flex justify-between text-[11px] font-bold text-gray-500 tabular-nums">
                <span>Média faixa: {avg}</span>
                {score > 0 && (
                  <span className={diff >= 0 ? 'text-green-700' : 'text-red-600'}>
                    {diff >= 0 ? `+${diff}` : diff}
                  </span>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
