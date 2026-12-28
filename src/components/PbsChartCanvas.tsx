/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { motion } from 'motion/react'
import type { ChartPoint } from '../lib/pbsChartSeries'
import type { ChartLayout } from '../lib/pbsChartGeometry'
import { chartX, chartY } from '../lib/pbsChartGeometry'

interface PbsChartCanvasProps {
  points: ChartPoint[]
  layout: ChartLayout
  compact: boolean
  activeIdx: number | null
  activeColor: string
  selectedMetric: string
  selectedPuzzleName: string
  granularity: string
  range: string
  cohortOverallAvg: number
  cohortLabel: string
  linePath: string
  areaPath: string
  onHover: (idx: number | null) => void
}

const GRID_TICKS = [0, 250, 500, 750, 1000]

function shouldShowXLabel(compact: boolean, idx: number, total: number): boolean {
  if (total <= (compact ? 4 : 8)) return true
  if (idx === 0 || idx === total - 1) return true
  return idx % Math.ceil(total / (compact ? 4 : 6)) === 0
}

export default function PbsChartCanvas({
  points,
  layout,
  compact,
  activeIdx,
  activeColor,
  selectedMetric,
  selectedPuzzleName,
  granularity,
  range,
  cohortOverallAvg,
  cohortLabel,
  linePath,
  areaPath,
  onHover,
}: PbsChartCanvasProps) {
  const { width, height, pad, plotW, plotH } = layout
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-auto select-none"
      role="img"
      aria-label={`Gráfico de evolução do ${selectedPuzzleName}`}
      onMouseLeave={() => onHover(null)}
    >
      <defs>
        <linearGradient id={`pbsAreaGrad-${selectedMetric}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={activeColor} stopOpacity="0.28" />
          <stop offset="100%" stopColor={activeColor} stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {GRID_TICKS.map((tick) => {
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
            fontSize={10}
            className="fill-brand-orange font-black uppercase"
          >
            {compact ? `Média ${cohortOverallAvg}` : `Média ${cohortLabel}: ${cohortOverallAvg}`}
          </text>
        </g>
      )}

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

      {points.map((point, idx) => {
        const x = chartX(layout, idx, points.length)
        const y = chartY(layout, point.pbs)
        const isActive = idx === activeIdx
        return (
          <g key={point.key}>
            {shouldShowXLabel(compact, idx, points.length) && (
              <text
                x={x}
                y={height - 10}
                textAnchor="middle"
                fontSize={10}
                className={`tabular-nums ${
                  isActive ? 'fill-black font-black' : 'fill-gray-500 font-bold'
                }`}
              >
                {point.label}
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

      {points.map((point, idx) => {
        const colWidth = points.length > 1 ? plotW / (points.length - 1) : plotW
        const xCenter = chartX(layout, idx, points.length)
        const rectX = Math.max(pad.left, xCenter - colWidth / 2)
        const rectW = Math.min(width - pad.right - rectX, colWidth)
        return (
          <rect
            key={`hit-${point.key}`}
            x={rectX}
            y={pad.top}
            width={Math.max(12, rectW)}
            height={plotH + 20}
            fill="transparent"
            className="cursor-pointer"
            onMouseEnter={() => onHover(idx)}
            onClick={() => onHover(idx)}
          />
        )
      })}
    </svg>
  )
}
