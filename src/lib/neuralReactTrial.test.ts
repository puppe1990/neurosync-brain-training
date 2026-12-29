import test from 'node:test'
import assert from 'node:assert/strict'
import { createSeededRandom } from './mathQuestions'
import { generateNeuralReactTrial, reactionScore } from './neuralReactTrial'

function generateTrials(seed: number, level: number, count: number) {
  const rng = createSeededRandom(seed)
  return Array.from({ length: count }, () => generateNeuralReactTrial(level, rng))
}

test('seeded neural react trials are identical for the same seed', () => {
  assert.deepEqual(generateTrials(482913, 6, 12), generateTrials(482913, 6, 12))
})

test('different seeds produce different neural react trials', () => {
  assert.notDeepEqual(generateTrials(482913, 6, 12), generateTrials(123456, 6, 12))
})

test('neural react trials respect level delay and decoy rules', () => {
  for (const trial of generateTrials(482913, 6, 40)) {
    assert.ok(trial.delayMs >= 800 && trial.delayMs <= 3480)
    assert.equal(typeof trial.isDecoy, 'boolean')
  }
  for (const trial of generateTrials(482913, 3, 20)) {
    assert.equal(trial.isDecoy, false)
  }
  assert.ok(generateTrials(482913, 6, 40).some((trial) => trial.isDecoy))
})

test('reaction score averages the attempts with a floor of 100', () => {
  assert.equal(reactionScore([]), 0)
  assert.equal(reactionScore([300, 400]), 650)
  assert.equal(reactionScore([900, 900]), 100)
  assert.equal(reactionScore([1200, 1300]), 100)
})
