/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { GameRating, PUZZLES, TrainingSession } from '../types'
import { updateGameRating } from '../lib/pbs'
import { IconMap } from '../icons'

interface PbsEvolutionChartProps {
  sessions: TrainingSession[]
  currentOverallPbs: number
  cohortOverallAvg: number
  cohortLabel: string
  gameRatings: Record<string, GameRating>
}

type Granularity = 'DAY' | 'SESSION'
type RangeFilter = '7D' | '30D' | 'ALL'

interface ChartPoint {
  key: string
  label: string
  fullDateLabel: string
  pbs: number
  sessionPbs: number
  delta: number | null
  accuracy: number
  matchesCount: number
}

const GAME_COLORS: Record<string, string> = {
  OVERALL: '#2563eb',
  'math-rush': '#ef4444',
  'grid-memory': '#16a34a',
  'stroop-test': '#eab308',
  'shape-stack': '#f97316',
  'pattern-pursuit': '#2563eb',
  'neural-react': '#9333ea',
  'time-attack': '#dc2626',
}

interface ChartLayout {
  width: number
  height: number
  pad: { top: number; right: number; bottom: number; left: number }
  plotW: number
  plotH: number
}

function makeLayout(compact: boolean): ChartLayout {
  const width = compact ? 360 : 720
  const height = 250
  const pad = compact
    ? { top: 16, right: 12, bottom: 30, left: 34 }
    : { top: 22, right: 24, bottom: 34, left: 44 }
  return {
    width,
    height,
    pad,
    plotW: width - pad.left - pad.right,
    plotH: height - pad.top - pad.bottom,
  }
}

const COMPACT_LAYOUT = makeLayout(true)
const WIDE_LAYOUT = makeLayout(false)

function chartX(layout: ChartLayout, idx: number, total: number): number {
  if (total <= 1) return layout.pad.left + layout.plotW / 2
  return layout.pad.left + (idx / (total - 1)) * layout.plotW
}

function chartY(layout: ChartLayout, value: number): number {
  const clamped = Math.max(0, Math.min(1000, value))
  return layout.pad.top + layout.plotH - (clamped / 1000) * layout.plotH
}

function toLocalDayKey(iso: string): string {
  const d = new Date(iso)
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function formatDayShort(dayKey: string): string {
  const [, m, d] = dayKey.split('-')
  return `${d}/${m}`
}

function formatDayFull(dayKey: string): string {
  const [y, m, d] = dayKey.split('-')
  return `${d}/${m}/${y}`
}

export default function PbsEvolutionChart({
  sessions,
  cohortOverallAvg,
  cohortLabel,
  gameRatings,
}: PbsEvolutionChartProps) {
  const [selectedMetric, setSelectedMetric] = useState<string>('OVERALL')
  const [granularity, setGranularity] = useState<Granularity>('DAY')
  const [range, setRange] = useState<RangeFilter>('30D')
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)

  const points = useMemo<ChartPoint[]>(() => {
    const sorted = [...sessions].sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
    )

    const now = Date.now()
    const cutoffMs =
      range === '7D'
        ? now - 7 * 24 * 60 * 60 * 1000
        : range === '30D'
          ? now - 30 * 24 * 60 * 60 * 1000
          : 0

    // Build sequential timeline for the chosen metric across ALL sessions first so running PBS is accurate
    const rawEntries: {
      timestamp: string
      pbs: number
      sessionPbs: number
      accuracy: number
    }[] = []

    if (selectedMetric === 'OVERALL') {
      for (const s of sorted) {
        const res = s.results[0]
        if (!res) continue
        const pbsVal =
          typeof s.overallPbsAfter === 'number' ? s.overallPbsAfter : (res.sessionPbs ?? 0)
        rawEntries.push({
          timestamp: s.timestamp,
          pbs: pbsVal,
          sessionPbs: res.sessionPbs ?? pbsVal,
          accuracy: res.accuracy ?? 0,
        })
      }
    } else {
      let runningRating: GameRating | undefined = undefined
      for (const s of sorted) {
        for (const res of s.results) {
          if (res.puzzleId !== selectedMetric) continue
          const sPbs = res.sessionPbs ?? 0
          const nextLv = res.adaptiveLevelEnd ?? 3
          runningRating = updateGameRating(runningRating, selectedMetric, sPbs, nextLv)
          rawEntries.push({
            timestamp: s.timestamp,
            pbs: runningRating.pbs,
            sessionPbs: sPbs,
            accuracy: res.accuracy ?? 0,
          })
        }
      }
    }

    const filtered = rawEntries.filter(
      (entry) => cutoffMs === 0 || new Date(entry.timestamp).getTime() >= cutoffMs,
    )

    if (filtered.length === 0) return []

    if (granularity === 'SESSION') {
      return filtered.map((entry, idx) => {
        const d = new Date(entry.timestamp)
        const timeStr = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
        const dayStr = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
        const prevPbs = idx > 0 ? filtered[idx - 1].pbs : null
        return {
          key: `${entry.timestamp}-${idx}`,
          label: `#${idx + 1}`,
          fullDateLabel: `${dayStr} às ${timeStr}`,
          pbs: entry.pbs,
          sessionPbs: entry.sessionPbs,
          delta: prevPbs !== null ? entry.pbs - prevPbs : null,
          accuracy: entry.accuracy,
          matchesCount: 1,
        }
      })
    }

    // Aggregate by calendar day
    const dayMap = new Map<
      string,
      {
        closingPbs: number
        bestSessionPbs: number
        accuracySum: number
        count: number
      }
    >()

    for (const entry of filtered) {
      const dayKey = toLocalDayKey(entry.timestamp)
      const existing = dayMap.get(dayKey)
      if (!existing) {
        dayMap.set(dayKey, {
          closingPbs: entry.pbs,
          bestSessionPbs: entry.sessionPbs,
          accuracySum: entry.accuracy,
          count: 1,
        })
      } else {
        existing.closingPbs = entry.pbs
        existing.bestSessionPbs = Math.max(existing.bestSessionPbs, entry.sessionPbs)
        existing.accuracySum += entry.accuracy
        existing.count += 1
      }
    }

    const dayEntries = Array.from(dayMap.entries())
    return dayEntries.map(([dayKey, agg], idx) => {
      const prevPbs = idx > 0 ? dayEntries[idx - 1][1].closingPbs : null
      return {
        key: dayKey,
        label: formatDayShort(dayKey),
        fullDateLabel: formatDayFull(dayKey),
        pbs: agg.closingPbs,
        sessionPbs: agg.bestSessionPbs,
        delta: prevPbs !== null ? agg.closingPbs - prevPbs : null,
        accuracy: agg.accuracySum / agg.count,
        matchesCount: agg.count,
      }
    })
  }, [sessions, selectedMetric, granularity, range])

  const activeColor = GAME_COLORS[selectedMetric] || '#2563eb'
  const activeIdx =
    hoveredIdx !== null && hoveredIdx < points.length
      ? hoveredIdx
      : points.length > 0
        ? points.length - 1
        : null
  const activePoint = activeIdx !== null ? points[activeIdx] : null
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

  const layout = compact ? COMPACT_LAYOUT : WIDE_LAYOUT
  const { width, height, pad, plotW, plotH } = layout

  const linePath = useMemo(() => {
    if (points.length === 0) return ''
    return points
      .map((pt, idx) => {
        const x = chartX(layout, idx, points.length)
        const y = chartY(layout, pt.pbs)
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`
      })
      .join(' ')
  }, [points, layout])

  const areaPath = useMemo(() => {
    if (points.length < 2) return ''
    const firstX = chartX(layout, 0, points.length)
    const lastX = chartX(layout, points.length - 1, points.length)
    const baseY = layout.pad.top + layout.plotH
    return `${linePath} L ${lastX.toFixed(1)} ${baseY.toFixed(1)} L ${firstX.toFixed(1)} ${baseY.toFixed(1)} Z`
  }, [linePath, points.length, layout])

  const selectedPuzzleName =
    selectedMetric === 'OVERALL'
      ? 'PBS Geral'
      : PUZZLES.find((p) => p.id === selectedMetric)?.name || selectedMetric

  const latestPbs = points.length > 0 ? points[points.length - 1].pbs : 0
  const firstPbs = points.length > 0 ? points[0].pbs : 0
  const periodDelta = points.length >= 2 ? latestPbs - firstPbs : null

  return (
    <div
      ref={containerRef}
      className="bg-white border-4 border-black rounded-2xl sm:rounded-3xl p-4 sm:p-8 shadow-[5px_5px_0_0_#000] sm:shadow-[8px_8px_0_0_#000]"
    >
      {/* Header Row */}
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

        {/* Granularity & Range Segmented Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-gray-100 border-2 border-black rounded-xl">
            <button
              onClick={() => {
                setGranularity('DAY')
                setHoveredIdx(null)
              }}
              className={`px-2.5 sm:px-3 py-1.5 text-[10px] sm:text-xs font-black uppercase rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                granularity === 'DAY' ? 'bg-black text-white' : 'text-gray-700 hover:text-black'
              }`}
            >
              Por Dia
            </button>
            <button
              onClick={() => {
                setGranularity('SESSION')
                setHoveredIdx(null)
              }}
              className={`px-2.5 sm:px-3 py-1.5 text-[10px] sm:text-xs font-black uppercase rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                granularity === 'SESSION' ? 'bg-black text-white' : 'text-gray-700 hover:text-black'
              }`}
            >
              Por Sessão
            </button>
          </div>

          <div className="flex items-center gap-1 p-1 bg-gray-100 border-2 border-black rounded-xl">
            {(['7D', '30D', 'ALL'] as RangeFilter[]).map((r) => (
              <button
                key={r}
                onClick={() => {
                  setRange(r)
                  setHoveredIdx(null)
                }}
                className={`px-2.5 py-1.5 text-[10px] sm:text-xs font-black uppercase rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  range === r ? 'bg-brand-blue text-white' : 'text-gray-700 hover:text-black'
                }`}
              >
                {r === 'ALL' ? 'Tudo' : r}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Series Filter Buttons (Overall + 6 Games) */}
      <div className="flex gap-2 mb-5 sm:mb-6 overflow-x-auto no-scrollbar -mx-1 px-1 pb-1 sm:flex-wrap sm:overflow-visible">
        <button
          onClick={() => {
            setSelectedMetric('OVERALL')
            setHoveredIdx(null)
          }}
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
              onClick={() => {
                setSelectedMetric(puzzle.id)
                setHoveredIdx(null)
              }}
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

      {/* Interactive Readout Strip */}
      {activePoint ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 mb-4 sm:mb-5 bg-brand-yellow/60 border-2 border-black rounded-xl sm:rounded-2xl p-3">
          <div>
            <span className="text-[10px] font-black uppercase text-gray-600 block">
              {granularity === 'DAY' ? 'Data' : 'Sessão'}
            </span>
            <span className="text-sm font-black tabular-nums">{activePoint.fullDateLabel}</span>
          </div>
          <div>
            <span className="text-[10px] font-black uppercase text-gray-600 block">
              {selectedMetric === 'OVERALL' ? 'PBS Geral' : 'PBS do Jogo'}
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-black text-brand-blue tabular-nums">
                {activePoint.pbs}
              </span>
              {activePoint.delta !== null && (
                <span
                  className={`text-xs font-black tabular-nums ${
                    activePoint.delta >= 0 ? 'text-green-700' : 'text-red-600'
                  }`}
                >
                  ({activePoint.delta >= 0 ? '+' : ''}
                  {activePoint.delta})
                </span>
              )}
            </div>
          </div>
          <div>
            <span className="text-[10px] font-black uppercase text-gray-600 block">
              {granularity === 'DAY' ? 'Melhor Partida' : 'PBS da Partida'}
            </span>
            <span className="text-sm font-black tabular-nums">{activePoint.sessionPbs} PBS</span>
          </div>
          <div>
            <span className="text-[10px] font-black uppercase text-gray-600 block">
              Precisão · Partidas
            </span>
            <span className="text-sm font-black tabular-nums">
              {(activePoint.accuracy * 100).toFixed(0)}% · {activePoint.matchesCount}{' '}
              {activePoint.matchesCount === 1 ? 'jogo' : 'jogos'}
            </span>
          </div>
        </div>
      ) : null}

      {/* Chart Canvas or Empty State */}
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
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto select-none"
            role="img"
            aria-label={`Gráfico de evolução do ${selectedPuzzleName}`}
            onMouseLeave={() => setHoveredIdx(null)}
          >
            <defs>
              <linearGradient id={`pbsAreaGrad-${selectedMetric}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={activeColor} stopOpacity="0.28" />
                <stop offset="100%" stopColor={activeColor} stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {/* Horizontal Grid Lines (0, 250, 500, 750, 1000) */}
            {[0, 250, 500, 750, 1000].map((tick) => {
              const y = chartY(layout, tick)
              return (
                <g key={tick}>
                  <line
                    x1={pad.left}
                    y1={y}
                    x2={width - pad.right}
                    y2={y}
                    stroke={tick === 0 ? '#111827' : '#e5e7eb'}
                    strokeWidth={tick === 0 ? 2 : 1.5}
                  />
                  <text
                    x={pad.left - 6}
                    y={y}
                    textAnchor="end"
                    dominantBaseline="middle"
                    fontSize={compact ? 11 : 10}
                    className="fill-gray-500 font-bold tabular-nums"
                  >
                    {tick}
                  </text>
                </g>
              )
            })}

            {/* Cohort Average Reference Line (when viewing Overall PBS) */}
            {selectedMetric === 'OVERALL' && cohortOverallAvg > 0 && (
              <g>
                <line
                  x1={pad.left}
                  y1={chartY(layout, cohortOverallAvg)}
                  x2={width - pad.right}
                  y2={chartY(layout, cohortOverallAvg)}
                  stroke="#f97316"
                  strokeWidth={2}
                  strokeDasharray="6 4"
                />
                <text
                  x={width - pad.right}
                  y={chartY(layout, cohortOverallAvg) - 6}
                  textAnchor="end"
                  fontSize={compact ? 10 : 10}
                  className="fill-brand-orange font-black uppercase"
                >
                  {compact
                    ? `Média ${cohortOverallAvg}`
                    : `Média ${cohortLabel}: ${cohortOverallAvg}`}
                </text>
              </g>
            )}

            {/* Area Fill */}
            {points.length >= 2 && (
              <motion.path
                key={`area-${selectedMetric}-${granularity}-${range}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.25 }}
                d={areaPath}
                fill={`url(#pbsAreaGrad-${selectedMetric})`}
              />
            )}

            {/* Line Path */}
            {points.length >= 2 && (
              <motion.path
                key={`line-${selectedMetric}-${granularity}-${range}`}
                initial={{ pathLength: 0, opacity: 0.5 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 0.45, ease: 'easeOut' }}
                d={linePath}
                fill="none"
                stroke={activeColor}
                strokeWidth={3.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Active Vertical Guide Line */}
            {activeIdx !== null && (
              <line
                x1={chartX(layout, activeIdx, points.length)}
                y1={pad.top}
                x2={chartX(layout, activeIdx, points.length)}
                y2={pad.top + plotH}
                stroke="#111827"
                strokeWidth={1.5}
                strokeDasharray="3 3"
              />
            )}

            {/* Data Nodes & X-Axis Labels */}
            {points.map((pt, idx) => {
              const x = chartX(layout, idx, points.length)
              const y = chartY(layout, pt.pbs)
              const isActive = idx === activeIdx
              const divisions = compact ? 4 : 6
              const showXLabel =
                points.length <= (compact ? 4 : 8) ||
                idx === 0 ||
                idx === points.length - 1 ||
                idx % Math.ceil(points.length / divisions) === 0

              return (
                <g key={pt.key}>
                  {showXLabel && (
                    <text
                      x={x}
                      y={height - 10}
                      textAnchor="middle"
                      fontSize={compact ? 10 : 10}
                      className={`tabular-nums ${
                        isActive ? 'fill-black font-black' : 'fill-gray-500 font-bold'
                      }`}
                    >
                      {pt.label}
                    </text>
                  )}

                  <circle
                    cx={x}
                    cy={y}
                    r={isActive ? (compact ? 6 : 7) : compact ? 3.5 : 4.5}
                    fill={isActive ? '#facc15' : activeColor}
                    stroke="#000000"
                    strokeWidth={isActive ? 3 : 2}
                    className="transition-all duration-150"
                  />
                </g>
              )
            })}

            {/* Full-Column Invisible Hit Targets for Effortless Hover & Tap */}
            {points.map((pt, idx) => {
              const colWidth = points.length > 1 ? plotW / (points.length - 1) : plotW
              const xCenter = chartX(layout, idx, points.length)
              const rectX = Math.max(pad.left, xCenter - colWidth / 2)
              const rectW = Math.min(width - pad.right - rectX, colWidth)
              return (
                <rect
                  key={`hit-${pt.key}`}
                  x={rectX}
                  y={pad.top}
                  width={Math.max(12, rectW)}
                  height={plotH + 20}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onClick={() => setHoveredIdx(idx)}
                />
              )
            })}
          </svg>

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
