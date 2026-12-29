import test from 'node:test'
import assert from 'node:assert/strict'
import { createSeededRandom, DUEL_LEVEL } from './mathQuestions'
import { generateTimeAttackChallenge, type TimeAttackChallenge } from './timeAttackChallenge'

function generateSequence(seed: number, level: number, count: number): TimeAttackChallenge[] {
  const rng = createSeededRandom(seed)
  const sequence: TimeAttackChallenge[] = []
  let previousKind: 'ARROWS' | 'NUMBERS' | undefined
  for (let index = 1; index <= count; index++) {
    const challenge = generateTimeAttackChallenge(level, index, rng, previousKind)
    sequence.push(challenge)
    previousKind = challenge.kind
  }
  return sequence
}

test('seeded time attack challenges are identical for the same seed', () => {
  assert.deepEqual(
    generateSequence(482913, DUEL_LEVEL, 10),
    generateSequence(482913, DUEL_LEVEL, 10),
  )
})

test('different seeds produce different time attack sequences', () => {
  assert.notDeepEqual(
    generateSequence(482913, DUEL_LEVEL, 10),
    generateSequence(123456, DUEL_LEVEL, 10),
  )
})

test('level 6 alternates arrows of 4 and numbers of 5 in the 1..50 range', () => {
  const sequence = generateSequence(482913, DUEL_LEVEL, 6)
  assert.deepEqual(
    sequence.map((challenge) => challenge.kind),
    ['ARROWS', 'NUMBERS', 'ARROWS', 'NUMBERS', 'ARROWS', 'NUMBERS'],
  )
  for (const challenge of sequence) {
    if (challenge.kind === 'ARROWS') {
      assert.equal(challenge.sequence.length, 4)
      assert.equal(challenge.stepIndex, 0)
      for (const direction of challenge.sequence) {
        assert.ok(['UP', 'RIGHT', 'DOWN', 'LEFT'].includes(direction))
      }
      continue
    }
    assert.equal(challenge.tiles.length, 5)
    assert.equal(new Set(challenge.tiles).size, 5)
    for (const tile of challenge.tiles) assert.ok(tile >= 1 && tile <= 50)
    const sorted = [...challenge.tiles].sort((a, b) => (challenge.descending ? b - a : a - b))
    assert.deepEqual(challenge.expectedOrder, sorted)
  }
})

test('low-level numbers never descend and follow smaller sizes', () => {
  const sequence = generateSequence(482913, 3, 4)
  assert.equal(sequence[0].kind, 'ARROWS')
  assert.equal(sequence[0].kind === 'ARROWS' && sequence[0].sequence.length, 3)
  const numbers = sequence[1]
  assert.equal(numbers.kind, 'NUMBERS')
  if (numbers.kind !== 'NUMBERS') return
  assert.equal(numbers.tiles.length, 4)
  assert.equal(numbers.descending, false)
  for (const tile of numbers.tiles) assert.ok(tile >= 1 && tile <= 35)
})
