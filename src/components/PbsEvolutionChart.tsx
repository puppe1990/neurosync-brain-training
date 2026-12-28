/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { GameRating, PUZZLES, TrainingSession } from '../types'
import { buildChartPoints, type ChartGranularity, type ChartRange } from '../lib/pbsChartSeries'
import {
  COMPACT_LAYOUT,
  GAME_COLORS,
  WIDE_LAYOUT,
  chartX,
  chartY,
  type ChartLayout,
} from '../lib/pbsChartGeometry'
import { IconMap } from '../icons'
import PbsChartCanvas from './PbsChartCanvas'
import PbsChartControls from './PbsChartControls'
import PbsChartReadout from './PbsChartReadout'

interface PbsEvolutionChartProps {
  sessions: TrainingSession[]
  currentOverallPbs: number
  cohortOverallAvg: number
  cohortLabel: string
  gameRatings: Record<string, GameRating>
}

function buildLinePath(layout: ChartLayout, points: { pbs: number }[]): string {
  if (points.length === 0) return ''
  return points
    .map((point, idx) => {
      const x = chartX(layout, idx, points.length)
      const y = chartY(layout, point.pbs)
      return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`
    })
    .join(' ')
}

function buildAreaPath(layout: ChartLayout, points: { pbs: number }[], linePath: string): string {
  if (points.length < 2) return ''
  const firstX = chartX(layout, 0, points.length)
  const lastX = chartX(layout, points.length - 1, points.length)
  const baseY = layout.pad.top + layout.plotH
  return `${linePath} L ${lastX.toFixed(1)} ${baseY.toFixed(1)} L ${firstX.toFixed(1)} ${baseY.toFixed(1)} Z`
}

function useCompactLayout(): {
  containerRef: RefObject<HTMLDivElement | null>
  compact: boolean
} {
  const containerRef = useRef<HTMLDivElement>(null)
  const [compact, setCompact] = useState(false)

  useEffect(() => {
    const element = containerRef.current
    if (!element) return
    const update = () => setCompact(element.clientWidth > 0 && element.clientWidth < 480)
    update()
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update)
      return () => window.removeEventListener('resize', update)
    }
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return { containerRef, compact }
}

export default function PbsEvolutionChart({
  sessions,
  cohortOverallAvg,
  cohortLabel,
  gameRatings,
}: PbsEvolutionChartProps) {
  const [selectedMetric, setSelectedMetric] = useState<string>('OVERALL')
  const [granularity, setGranularity] = useState<ChartGranularity>('DAY')
  const [range, setRange] = useState<ChartRange>('30D')
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)
  const { containerRef, compact } = useCompactLayout()

  const points = useMemo(
    () => buildChartPoints({ sessions, metric: selectedMetric, granularity, range }),
    [sessions, selectedMetric, granularity, range],
  )

  const activeColor = GAME_COLORS[selectedMetric] || '#2563eb'
  const activeIdx =
    hoveredIdx !== null && hoveredIdx < points.length
      ? hoveredIdx
      : points.length > 0
        ? points.length - 1
        : null
  const activePoint = activeIdx !== null ? points[activeIdx] : null
  const layout = compact ? COMPACT_LAYOUT : WIDE_LAYOUT
  const linePath = useMemo(() => buildLinePath(layout, points), [layout, points])
  const areaPath = useMemo(
    () => buildAreaPath(layout, points, linePath),
    [layout, points, linePath],
  )

  const selectedPuzzleName =
    selectedMetric === 'OVERALL'
      ? 'PBS Geral'
      : PUZZLES.find((puzzle) => puzzle.id === selectedMetric)?.name || selectedMetric
  const latestPbs = points.length > 0 ? points[points.length - 1].pbs : 0
  const firstPbs = points.length > 0 ? points[0].pbs : 0
  const periodDelta = points.length >= 2 ? latestPbs - firstPbs : null

  const handleSelectMetric = (metric: string) => {
    setSelectedMetric(metric)
    setHoveredIdx(null)
  }
  const handleSelectGranularity = (next: ChartGranularity) => {
    setGranularity(next)
    setHoveredIdx(null)
  }
  const handleSelectRange = (next: ChartRange) => {
    setRange(next)
    setHoveredIdx(null)
  }

  return (
    <div
      ref={containerRef}
      className="bg-white border-4 border-black rounded-2xl sm:rounded-3xl p-4 sm:p-8 shadow-[5px_5px_0_0_#000] sm:shadow-[8px_8px_0_0_#000]"
    >
      <PbsChartControls
        selectedMetric={selectedMetric}
        granularity={granularity}
        range={range}
        periodDelta={periodDelta}
        selectedPuzzleName={selectedPuzzleName}
        gameRatings={gameRatings}
        onSelectMetric={handleSelectMetric}
        onSelectGranularity={handleSelectGranularity}
        onSelectRange={handleSelectRange}
      />

      {activePoint && (
        <PbsChartReadout
          activePoint={activePoint}
          granularity={granularity}
          metric={selectedMetric}
        />
      )}

      {points.length === 0 ? (
        <div className="h-56 border-2 border-dashed border-gray-300 rounded-2xl flex flex-col items-center justify-center text-center p-6 bg-gray-50">
          <IconMap.BarChart3 size={32} className="text-gray-400 mb-2" />
          <p className="font-black uppercase text-sm text-gray-600">
            Sem registros para {selectedPuzzleName} neste período
          </p>
          <p className="text-xs font-bold text-gray-400 mt-1">
            Conclua uma partida para visualizar sua evolução diária de PBS.
          </p>
        </div>
      ) : (
        <div className="w-full overflow-hidden">
          <PbsChartCanvas
            points={points}
            layout={layout}
            compact={compact}
            activeIdx={activeIdx}
            activeColor={activeColor}
            selectedMetric={selectedMetric}
            selectedPuzzleName={selectedPuzzleName}
            granularity={granularity}
            range={range}
            cohortOverallAvg={cohortOverallAvg}
            cohortLabel={cohortLabel}
            linePath={linePath}
            areaPath={areaPath}
            onHover={setHoveredIdx}
          />

          {granularity === 'DAY' && points.length === 1 && (
            <p className="text-center text-xs font-bold text-gray-500 mt-1">
              1 dia registrado até agora — alterne para{' '}
              <button
                onClick={() => setGranularity('SESSION')}
                className="text-brand-blue underline underline-offset-2 font-black"
              >
                Por Sessão
              </button>{' '}
              para acompanhar cada partida de hoje.
            </p>
          )}
        </div>
      )}
    </div>
  )
}
