/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react'
import { motion } from 'motion/react'
import { IconMap } from '../icons'
import { UserStats } from '../types'
import CohortComparisonPanel from './CohortComparisonPanel'
import PublicRankingPanel from './PublicRankingPanel'

export type RankingTab = 'public' | 'cohort'

interface RankingModalProps {
  stats: UserStats
  initialTab?: RankingTab
  onClose: () => void
}

const TABS: Array<{ id: RankingTab; label: string }> = [
  { id: 'public', label: 'Ranking Público' },
  { id: 'cohort', label: 'Comparar Faixa' },
]

export default function RankingModal({ stats, initialTab = 'public', onClose }: RankingModalProps) {
  const [tab, setTab] = useState<RankingTab>(initialTab)

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white border-4 border-black rounded-2xl sm:rounded-3xl shadow-[5px_5px_0_0_#000] sm:shadow-[10px_10px_0_0_#000] max-w-2xl w-full p-4 sm:p-8 my-auto"
      >
        <div className="flex items-start justify-between gap-3 mb-3 sm:mb-4">
          <div>
            <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider sm:tracking-widest text-brand-orange block">
              Ranking · SQLite
            </span>
            <h2 className="text-xl sm:text-3xl font-black uppercase tracking-tight leading-tight">
              Ranking & Patentes PBS
            </h2>
          </div>
          <button type="button" onClick={onClose} className="brutalist-button shrink-0">
            Fechar
          </button>
        </div>

        <div className="flex gap-2 mb-4 sm:mb-5" role="tablist" aria-label="Tipo de ranking">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`flex-1 min-h-11 py-2 sm:py-2.5 px-2 sm:px-3 border-[3px] sm:border-4 border-black rounded-xl font-black text-[10px] sm:text-xs uppercase transition-colors inline-flex items-center justify-center gap-1.5 ${
                tab === item.id
                  ? 'bg-brand-blue text-white shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] -translate-y-0.5'
                  : 'bg-white hover:bg-brand-yellow'
              }`}
            >
              {item.id === 'public' ? (
                <IconMap.Trophy size={14} />
              ) : (
                <IconMap.BarChart3 size={14} />
              )}
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'public' ? <PublicRankingPanel /> : <CohortComparisonPanel stats={stats} />}
      </motion.div>
    </div>
  )
}
