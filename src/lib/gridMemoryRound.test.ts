import test from 'node:test'
import assert from 'node:assert/strict'
import { createSeededRandom, DUEL_LEVEL } from './mathQuestions'
import { generateGridMemoryRound } from './gridMemoryRound'

function generateRounds(seed: number, level: number, count: number) {
  const rng = createSeededRandom(seed)
  return Array.from({ length: count }, () => generateGridMemoryRound(level, rng))
}

test('seeded grid memory rounds are identical for the same seed', () => {
  const first = generateRounds(482913, DUEL_LEVEL, 10)
  const second = generateRounds(482913, DUEL_LEVEL, 10)
  assert.deepEqual(first, second)
})

test('different seeds produce different grid memory round sequences', () => {
  const first = generateRounds(482913, DUEL_LEVEL, 10)
  const second = generateRounds(123456, DUEL_LEVEL, 10)
  assert.notDeepEqual(first, second)
})

test('grid memory round sizes and timing follow the level table', () => {
  const duelRound = generateRounds(482913, DUEL_LEVEL, 1)[0]
  assert.equal(duelRound.gridSide, 4)
  assert.equal(duelRound.totalCells, 16)
  assert.equal(duelRound.targetCount, 6)
  assert.equal(duelRound.memorizeMs, 2250)
  assert.equal(duelRound.sequence.length, 6)

  const easyRound = generateRounds(482913, 1, 1)[0]
  assert.equal(easyRound.gridSide, 3)
  assert.equal(easyRound.totalCells, 9)
  assert.equal(easyRound.targetCount, 3)

  const hardRound = generateRounds(482913, 12, 1)[0]
  assert.equal(hardRound.gridSide, 5)
  assert.equal(hardRound.totalCells, 25)
  assert.equal(hardRound.targetCount, 10)
  assert.ok(hardRound.memorizeMs >= 900)
})

test('grid memory sequences have unique in-range cell indexes', () => {
  for (const round of generateRounds(987654, DUEL_LEVEL, 20)) {
    assert.equal(new Set(round.sequence).size, round.sequence.length)
    assert.equal(round.sequence.length, round.targetCount)
    for (const cell of round.sequence) {
      assert.ok(Number.isInteger(cell) && cell >= 0 && cell < round.totalCells)
    }
  }
})
