/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GameRating, PUZZLES } from '../types'
import type { ChartGranularity, ChartRange } from '../lib/pbsChartSeries'

interface PbsChartControlsProps {
  selectedMetric: string
  granularity: ChartGranularity
  range: ChartRange
  periodDelta: number | null
  selectedPuzzleName: string
  gameRatings: Record<string, GameRating>
  onSelectMetric: (metric: string) => void
  onSelectGranularity: (granularity: ChartGranularity) => void
  onSelectRange: (range: ChartRange) => void
}

const RANGE_OPTIONS: ChartRange[] = ['7D', '30D', 'ALL']

function segmentClass(active: boolean, activeClass: string): string {
  return `px-2.5 sm:px-3 py-1.5 text-[10px] sm:text-xs font-black uppercase rounded-lg transition-colors whitespace-nowrap shrink-0 ${
    active ? activeClass : 'text-gray-700 hover:text-black'
  }`
}

export default function PbsChartControls({
  selectedMetric,
  granularity,
  range,
  periodDelta,
  selectedPuzzleName,
  gameRatings,
  onSelectMetric,
  onSelectGranularity,
  onSelectRange,
}: PbsChartControlsProps) {
  return (
    <>
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4 mb-4 sm:mb-5">
        <div>
          <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-gray-600 block mb-1">
            Evolução temporal · {selectedPuzzleName}
          </span>
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <h3 className="text-lg sm:text-2xl font-black uppercase tracking-tight leading-tight">
              Curva de Peak Brain Score
            </h3>
            {periodDelta !== null && (
              <span
                className={`text-xs sm:text-sm font-black tabular-nums ${
                  periodDelta >= 0 ? 'text-green-700' : 'text-red-600'
                }`}
              >
                {periodDelta >= 0 ? `+${periodDelta}` : periodDelta} no período
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-gray-100 border-2 border-black rounded-xl">
            <button
              onClick={() => onSelectGranularity('DAY')}
              className={segmentClass(granularity === 'DAY', 'bg-black text-white')}
            >
              Por Dia
            </button>
            <button
              onClick={() => onSelectGranularity('SESSION')}
              className={segmentClass(granularity === 'SESSION', 'bg-black text-white')}
            >
              Por Sessão
            </button>
          </div>

          <div className="flex items-center gap-1 p-1 bg-gray-100 border-2 border-black rounded-xl">
            {RANGE_OPTIONS.map((option) => (
              <button
                key={option}
                onClick={() => onSelectRange(option)}
                className={segmentClass(range === option, 'bg-brand-blue text-white')}
              >
                {option === 'ALL' ? 'Tudo' : option}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex gap-2 mb-5 sm:mb-6 overflow-x-auto no-scrollbar -mx-1 px-1 pb-1 sm:flex-wrap sm:overflow-visible">
        <button
          onClick={() => onSelectMetric('OVERALL')}
          className={`px-3 py-1.5 border-2 border-black rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-black uppercase transition-colors whitespace-nowrap shrink-0 ${
            selectedMetric === 'OVERALL'
              ? 'bg-brand-blue text-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]'
              : 'bg-white text-gray-800 hover:bg-brand-yellow'
          }`}
        >
          PBS Geral
        </button>

        {PUZZLES.map((puzzle) => {
          const isSelected = selectedMetric === puzzle.id
          const hasData = (gameRatings[puzzle.id]?.gamesPlayed || 0) > 0
          return (
            <button
              key={puzzle.id}
              onClick={() => onSelectMetric(puzzle.id)}
              className={`px-3 py-1.5 border-2 border-black rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-black uppercase transition-colors whitespace-nowrap shrink-0 ${
                isSelected
                  ? 'bg-black text-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]'
                  : hasData
                    ? 'bg-white text-gray-800 hover:bg-brand-yellow'
                    : 'bg-gray-50 text-gray-400 hover:text-gray-700'
              }`}
            >
              {puzzle.name}
            </button>
          )
        })}
      </div>
    </>
  )
}
