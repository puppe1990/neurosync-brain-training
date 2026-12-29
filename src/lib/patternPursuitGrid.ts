/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { RandomSource } from './mathQuestions'

export const PATTERN_ICONS = [
  'Brain',
  'Calculator',
  'Grid3X3',
  'Palette',
  'RotateCw',
  'Timer',
  'Target',
  'Zap',
  'Search',
  'History',
  'Trophy',
  'Settings',
  'X',
  'Check',
]

export interface PatternPursuitCell {
  icon: string
  isTarget: boolean
}

export interface PatternPursuitRound {
  size: number
  cells: PatternPursuitCell[]
  targetIndex: number
  mainIcon: string
  targetIcon: string
}

export function patternGridSize(level: number): number {
  if (level <= 3) return 3
  if (level <= 8) return 4
  if (level <= 14) return 5
  return 6
}

export function generatePatternGrid(level: number, rng: RandomSource): PatternPursuitRound {
  const size = patternGridSize(level)
  const totalCells = size * size
  const icons = [...PATTERN_ICONS]
  const mainIconIndex = Math.floor(rng() * icons.length)
  const mainIcon = icons[mainIconIndex]
  icons.splice(mainIconIndex, 1)
  const targetIcon = icons[Math.floor(rng() * icons.length)]
  const targetIndex = Math.floor(rng() * totalCells)
  const cells = Array.from({ length: totalCells }, (_, index) => ({
    icon: index === targetIndex ? targetIcon : mainIcon,
    isTarget: index === targetIndex,
  }))
  return { size, cells, targetIndex, mainIcon, targetIcon }
}
