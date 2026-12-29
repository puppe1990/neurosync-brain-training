import test from 'node:test'
import assert from 'node:assert/strict'
import { createSeededRandom, DUEL_LEVEL } from './mathQuestions'
import { generateStroopChallenge, STROOP_COLORS } from './stroopChallenge'

function generateSequence(seed: number, level: number, count: number) {
  const rng = createSeededRandom(seed)
  return Array.from({ length: count }, (_, index) => generateStroopChallenge(level, rng, index + 1))
}

test('seeded stroop challenges are identical for the same seed', () => {
  const first = generateSequence(482913, DUEL_LEVEL, 12)
  const second = generateSequence(482913, DUEL_LEVEL, 12)
  assert.deepEqual(first, second)
})

test('different seeds produce different stroop sequences', () => {
  const first = generateSequence(482913, DUEL_LEVEL, 12)
  const second = generateSequence(123456, DUEL_LEVEL, 12)
  assert.notDeepEqual(first, second)
})

test('level 6 uses all six colors and level 3 uses five', () => {
  const levelSix = generateSequence(482913, 6, 1)[0]
  const levelThree = generateSequence(482913, 3, 1)[0]
  assert.equal(levelSix.buttonOrder.length, 6)
  assert.equal(levelThree.buttonOrder.length, 5)
  assert.deepEqual(
    levelSix.buttonOrder.map((color) => color.id),
    STROOP_COLORS.map((color) => color.id),
  )
})

test('every challenge paints a real color and uses a valid button pool', () => {
  const sequence = generateSequence(987654, DUEL_LEVEL, 40)
  for (const [index, entry] of sequence.entries()) {
    const correct = STROOP_COLORS.find((color) => color.id === entry.challenge.correctId)
    assert.ok(correct)
    assert.equal(entry.challenge.colorHex, correct.hex)
    assert.equal(entry.challenge.id, index + 1)
    assert.ok(STROOP_COLORS.some((color) => color.name === entry.challenge.text))
    assert.ok(entry.buttonOrder.some((color) => color.id === correct.id))
  }
})

test('levels 9+ keep a complete deterministic shuffled button order', () => {
  const first = generateSequence(482913, 9, 5)
  const second = generateSequence(482913, 9, 5)
  assert.deepEqual(first, second)
  for (const entry of first) {
    const ids = entry.buttonOrder.map((color) => color.id)
    assert.equal(new Set(ids).size, 6)
    for (const color of STROOP_COLORS) assert.ok(ids.includes(color.id))
  }
})
