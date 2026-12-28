/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

interface AppFooterProps {
  onOpenDuel: () => void
  onOpenRanking: () => void
  onOpenConfig: () => void
}

export default function AppFooter({ onOpenDuel, onOpenRanking, onOpenConfig }: AppFooterProps) {
  return (
    <footer className="hidden md:flex mt-10 max-w-5xl mx-auto w-full flex-row justify-between items-center gap-4 pt-6 border-t-4 border-black/10">
      <div className="flex flex-wrap gap-3">
        <button onClick={onOpenDuel} className="brutalist-button">
          Duelo 1v1
        </button>
        <button onClick={onOpenRanking} className="brutalist-button">
          Ranking
        </button>
        <button onClick={onOpenConfig} className="brutalist-button">
          Config
        </button>
      </div>
      <p className="text-gray-500 font-black uppercase text-[10px] tracking-widest">
        © 2026 NeuroSync Labs · Treinamento cognitivo adaptativo
      </p>
    </footer>
  )
}
