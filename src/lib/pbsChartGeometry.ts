/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface ChartLayout {
  width: number
  height: number
  pad: { top: number; right: number; bottom: number; left: number }
  plotW: number
  plotH: number
}

export const GAME_COLORS: Record<string, string> = {
  OVERALL: '#2563eb',
  'math-rush': '#ef4444',
  'grid-memory': '#16a34a',
  'stroop-test': '#eab308',
  'shape-stack': '#f97316',
  'pattern-pursuit': '#2563eb',
  'neural-react': '#9333ea',
  'time-attack': '#dc2626',
}

export function makeLayout(compact: boolean): ChartLayout {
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

export const COMPACT_LAYOUT = makeLayout(true)
export const WIDE_LAYOUT = makeLayout(false)

export function chartX(layout: ChartLayout, idx: number, total: number): number {
  if (total <= 1) return layout.pad.left + layout.plotW / 2
  return layout.pad.left + (idx / (total - 1)) * layout.plotW
}

export function chartY(layout: ChartLayout, value: number): number {
  const clamped = Math.max(0, Math.min(1000, value))
  return layout.pad.top + layout.plotH - (clamped / 1000) * layout.plotH
}
