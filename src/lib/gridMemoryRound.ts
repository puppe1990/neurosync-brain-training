/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { RandomSource } from './mathQuestions'

export interface GridMemoryRound {
  gridSide: number
  totalCells: number
  targetCount: number
  sequence: number[]
  memorizeMs: number
}

export function generateGridMemoryRound(level: number, rng: RandomSource): GridMemoryRound {
  const gridSide = level <= 2 ? 3 : level <= 10 ? 4 : 5
  const totalCells = gridSide * gridSide
  const targetCount = Math.min(totalCells - 2, Math.max(3, 2 + Math.ceil(level * 0.6)))
  const sequence: number[] = []
  while (sequence.length < targetCount) {
    const cellIndex = Math.floor(rng() * totalCells)
    if (!sequence.includes(cellIndex)) sequence.push(cellIndex)
  }
  const memorizeMs = Math.max(900, 2100 - level * 55 + targetCount * 80)
  return { gridSide, totalCells, targetCount, sequence, memorizeMs }
}
