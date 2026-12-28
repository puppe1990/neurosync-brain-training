/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ReactNode } from 'react'
import { IconMap } from '../icons'
import type { View } from '../types'

interface MobileNavProps {
  currentView: View
  rankingOpen: boolean
  visible: boolean
  onHome: () => void
  onDuel: () => void
  onRanking: () => void
  onProfile: () => void
}

function MobileNavButton({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean
  icon: ReactNode
  label: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`flex flex-col items-center justify-center gap-1 min-h-14 px-2 py-2 text-[10px] font-black uppercase transition-colors ${
        active ? 'text-brand-blue bg-brand-yellow' : 'text-gray-600 active:bg-gray-100'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  )
}

export default function MobileNav({
  currentView,
  rankingOpen,
  visible,
  onHome,
  onDuel,
  onRanking,
  onProfile,
}: MobileNavProps) {
  if (!visible) return null
  return (
    <nav
      aria-label="Navegação principal"
      className="md:hidden fixed inset-x-0 bottom-0 z-40 bg-white border-t-4 border-black pb-safe"
    >
      <div className="grid grid-cols-4 max-w-lg mx-auto">
        <MobileNavButton
          active={currentView === 'MENU'}
          icon={<IconMap.Home size={20} />}
          label="Início"
          onClick={onHome}
        />
        <MobileNavButton
          active={currentView === 'DUEL'}
          icon={<IconMap.Zap size={20} />}
          label="Duelo"
          onClick={onDuel}
        />
        <MobileNavButton
          active={rankingOpen}
          icon={<IconMap.Trophy size={20} />}
          label="Ranking"
          onClick={onRanking}
        />
        <MobileNavButton
          active={currentView === 'STATS'}
          icon={<IconMap.Activity size={20} />}
          label="Perfil"
          onClick={onProfile}
        />
      </div>
    </nav>
  )
}
