/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { IconMap } from '../../icons'
import { ACHIEVEMENTS } from '../../lib/pbs'

interface AchievementsPanelProps {
  unlockedAchievements: string[]
}

export default function AchievementsPanel({ unlockedAchievements }: AchievementsPanelProps) {
  return (
    <div className="bg-white border-4 border-black rounded-3xl p-4 sm:p-8 shadow-[5px_5px_0_0_#000] sm:shadow-[8px_8px_0_0_#000]">
      <h3 className="text-[11px] sm:text-xs font-black uppercase tracking-wider text-gray-600 mb-3 sm:mb-4">
        Conquistas cognitivas ({unlockedAchievements.length}/{ACHIEVEMENTS.length})
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {ACHIEVEMENTS.map((ach) => {
          const unlocked = unlockedAchievements.includes(ach.id)
          return (
            <div
              key={ach.id}
              className={`border-2 border-black rounded-2xl p-4 flex items-start gap-3 ${
                unlocked ? 'bg-brand-green/25' : 'bg-gray-100 opacity-60'
              }`}
            >
              <IconMap.Award
                size={22}
                className={`shrink-0 mt-0.5 ${unlocked ? 'text-brand-blue' : 'text-gray-400'}`}
              />
              <div>
                <p className="font-black text-sm uppercase">{ach.title}</p>
                <p className="text-xs font-bold text-gray-600 mt-0.5">{ach.description}</p>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
