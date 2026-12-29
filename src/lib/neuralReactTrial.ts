/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { RandomSource } from './mathQuestions'

export interface NeuralReactTrial {
  delayMs: number
  isDecoy: boolean
}

export function generateNeuralReactTrial(level: number, rng: RandomSource): NeuralReactTrial {
  const delayMs = Math.max(800, 1100 + rng() * Math.max(1200, 2800 - level * 70))
  const isDecoy = level >= 4 ? rng() < 0.35 : false
  return { delayMs, isDecoy }
}

export function reactionScore(reactionTimes: number[]): number {
  if (reactionTimes.length === 0) return 0
  const average = reactionTimes.reduce((sum, time) => sum + time, 0) / reactionTimes.length
  return Math.max(100, Math.floor(1000 - average))
}
