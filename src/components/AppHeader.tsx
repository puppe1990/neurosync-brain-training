/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { IconMap } from '../icons'
import type { UserStats, View } from '../types'

interface AppHeaderProps {
  stats: UserStats
  currentView: View
  musicEnabled: boolean
  onGoHome: () => void
  onOpenConfig: () => void
  onToggleMusic: () => void
  onOpenStats: () => void
}

export default function AppHeader({
  stats,
  currentView,
  musicEnabled,
  onGoHome,
  onOpenConfig,
  onToggleMusic,
  onOpenStats,
}: AppHeaderProps) {
  return (
    <header className="flex items-center justify-between gap-2 sm:gap-3 mb-5 sm:mb-10 max-w-5xl mx-auto w-full">
      <button
        type="button"
        className="flex items-center gap-2 sm:gap-4 min-w-0 text-left"
        onClick={onGoHome}
        aria-label="Voltar ao início"
      >
        <span className="bg-brand-blue w-9 h-9 sm:w-14 sm:h-14 border-[3px] sm:border-4 border-black rounded-lg sm:rounded-2xl flex items-center justify-center shadow-[3px_3px_0_0_#000] sm:shadow-[4px_4px_0_0_#000] shrink-0">
          <IconMap.Brain size={20} className="text-white sm:hidden" />
          <IconMap.Brain size={28} className="text-white hidden sm:block" />
        </span>
        <span className="min-w-0">
          <span className="block text-xl sm:text-4xl font-black text-gray-900 tracking-tight uppercase leading-none truncate">
            NeuroSync
          </span>
          <span className="block text-[10px] sm:text-xs font-bold text-gray-500 mt-1 truncate">
            {stats.profile.name} · Faixa {stats.profile.ageGroup}
          </span>
        </span>
      </button>

      <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
        <button
          type="button"
          onClick={onOpenConfig}
          aria-label="Configurações"
          className="sm:hidden w-9 h-9 bg-white border-[3px] border-black rounded-lg flex items-center justify-center shadow-[3px_3px_0_0_#000] active:translate-y-[2px] active:shadow-none text-gray-700"
        >
          <IconMap.Settings size={16} />
        </button>

        <button
          type="button"
          onClick={onToggleMusic}
          aria-label={musicEnabled ? 'Desativar som' : 'Ativar som'}
          className={`w-9 h-9 sm:w-12 sm:h-12 bg-white border-[3px] sm:border-4 border-black rounded-lg sm:rounded-xl flex items-center justify-center shadow-[3px_3px_0_0_#000] sm:shadow-[4px_4px_0_0_#000] active:translate-y-[2px] active:shadow-none transition-colors ${
            musicEnabled ? 'text-brand-orange' : 'text-gray-500'
          }`}
        >
          {musicEnabled ? <IconMap.Volume2 size={16} /> : <IconMap.VolumeX size={16} />}
        </button>

        <button
          type="button"
          onClick={onOpenStats}
          className={`hidden sm:flex items-center gap-4 bg-white border-4 border-black py-2 px-5 rounded-full shadow-[4px_4px_0_0_#000] hover:-translate-y-0.5 transition-[transform,box-shadow] ${
            currentView === 'STATS' ? 'ring-2 ring-brand-orange' : ''
          }`}
        >
          <span className="text-left leading-tight">
            <span className="block text-[10px] font-black uppercase text-gray-500">
              Peak Brain Score
            </span>
            <span className="text-lg font-black tabular-nums text-brand-blue">
              {stats.overallPbs} <span className="text-xs text-gray-400">/ 1000</span>
            </span>
          </span>
          <span className="h-7 w-0.5 bg-black/15" />
          <span className="text-right leading-tight">
            <span className="block text-[10px] font-black uppercase text-gray-500">Streak</span>
            <span className="text-lg font-black tabular-nums">{stats.dailyStreak}d</span>
          </span>
        </button>
      </div>
    </header>
  )
}
