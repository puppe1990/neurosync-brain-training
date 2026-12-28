/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Difficulty } from '../types'

export interface MathQuestion {
  text: string
  answer: number
}

export type RandomSource = () => number

// Both duel players answer the same fixed-level sequence, so neither gets
// harder or easier questions based on their own adaptive progress.
export const DUEL_LEVEL = 6

/**
 * Deterministic LCG so the daily challenge draws the same arithmetic sequence
 * for every player on the same calendar day.
 */
export function createSeededRandom(seed: number): RandomSource {
  let state = seed
  return () => {
    state = (state * 9301 + 49297) % 233280
    return state / 233280
  }
}

function randomInt(rng: RandomSource, maxExclusive: number): number {
  return Math.floor(rng() * maxExclusive)
}

function createTwoStepQuestion(level: number, rng: RandomSource): MathQuestion {
  const x = randomInt(rng, 6 + Math.floor(level / 2)) + 2
  const y = randomInt(rng, 8) + 2
  const z = randomInt(rng, 9) + 1
  if (rng() < 0.5) {
    return { text: `${x} × ${y} + ${z}`, answer: x * y + z }
  }
  const product = x * y
  const subtract = Math.min(product - 1, z)
  return { text: `${x} × ${y} - ${subtract}`, answer: product - subtract }
}

function createDivisionQuestion(level: number, rng: RandomSource): MathQuestion {
  const quotient = randomInt(rng, 5 + Math.floor(level / 2)) + 2
  const divisor = randomInt(rng, 4 + Math.floor(level / 3)) + 2
  return { text: `${quotient * divisor} ÷ ${divisor}`, answer: quotient }
}

function createMultiplicationQuestion(level: number, rng: RandomSource): MathQuestion {
  const a = randomInt(rng, 6 + Math.floor(level * 0.8)) + 2
  const b = randomInt(rng, 5 + Math.floor(level * 0.5)) + 2
  return { text: `${a} × ${b}`, answer: a * b }
}

function createAddSubtractQuestion(level: number, op: '+' | '-', rng: RandomSource): MathQuestion {
  const maxNum = 15 + level * 8
  let a = randomInt(rng, maxNum) + 2
  let b = randomInt(rng, maxNum) + 2
  if (op === '-' && b > a && level < 8) {
    ;[a, b] = [b, a]
  }
  return { text: `${a} ${op} ${b}`, answer: op === '+' ? a + b : a - b }
}

/**
 * Draws one arithmetic challenge at the given adaptive level (1..20).
 * Levels 3+ add multiplication, 6+ division, and 11+ two-step expressions.
 */
export function createMathQuestion(level: number, rng: RandomSource = Math.random): MathQuestion {
  const ops: Array<'+' | '-' | '*' | '/'> = ['+', '-']
  if (level >= 3) ops.push('*')
  if (level >= 6) ops.push('/')
  const op = ops[randomInt(rng, ops.length)]

  if (level >= 11 && rng() < 0.35) return createTwoStepQuestion(level, rng)
  if (op === '/') return createDivisionQuestion(level, rng)
  if (op === '*') return createMultiplicationQuestion(level, rng)
  return createAddSubtractQuestion(level, op, rng)
}

export function getMathRushSeconds(difficulty: Difficulty, isDaily: boolean): number {
  if (isDaily) return 60
  if (difficulty === 'EASY') return 45
  if (difficulty === 'HARD') return 30
  if (difficulty === 'CHAMPION') return 25
  return 40
}
