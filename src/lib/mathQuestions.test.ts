import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createMathQuestion,
  createSeededRandom,
  getMathRushSeconds,
  type MathQuestion,
  type RandomSource,
} from './mathQuestions'

function constantRng(value: number): RandomSource {
  return () => value
}

function evaluateExpression(text: string): number {
  const expression = text.replace(/×/g, '*').replace(/÷/g, '/')
  return Number(Function(`"use strict"; return (${expression})`)())
}

function assertAnswerMatches(question: MathQuestion): void {
  assert.equal(
    evaluateExpression(question.text),
    question.answer,
    `${question.text} should equal ${question.answer}`,
  )
}

test('seeded random is deterministic for the same seed', () => {
  const a = createSeededRandom(20261228)
  const b = createSeededRandom(20261228)
  assert.deepEqual([a(), a(), a(), a()], [b(), b(), b(), b()])
})

test('seeded random produces different sequences for different seeds', () => {
  assert.notEqual(createSeededRandom(20261228)(), createSeededRandom(20261229)())
})

test('seeded random stays in the unit interval', () => {
  const rng = createSeededRandom(7)
  for (let i = 0; i < 200; i++) {
    const value = rng()
    assert.ok(value >= 0 && value < 1, `out of range: ${value}`)
  }
})

test('every generated question matches its displayed expression', () => {
  const rng = createSeededRandom(42)
  for (let level = 1; level <= 20; level++) {
    for (let i = 0; i < 40; i++) {
      assertAnswerMatches(createMathQuestion(level, rng))
    }
  }
})

test('subtraction only yields negatives from level 8 onward', () => {
  const rng = createSeededRandom(99)
  for (let level = 1; level <= 7; level++) {
    for (let i = 0; i < 100; i++) {
      const question = createMathQuestion(level, rng)
      const isPlainSubtraction =
        question.text.includes(' - ') &&
        !question.text.includes('×') &&
        !question.text.includes('÷')
      if (isPlainSubtraction) {
        assert.ok(question.answer >= 0, `${question.text} = ${question.answer} at level ${level}`)
      }
    }
  }
})

test('multiplication appears from level 3 and division from level 6', () => {
  const lowTexts = Array.from(
    { length: 200 },
    () => createMathQuestion(2, createSeededRandom(3)).text,
  )
  assert.ok(lowTexts.every((text) => !text.includes('×') && !text.includes('÷')))

  const midTexts = Array.from({ length: 30 }, () => createMathQuestion(5, constantRng(0.8)).text)
  assert.ok(midTexts.some((text) => text.includes('×')))
  assert.ok(midTexts.every((text) => !text.includes('÷')))

  const highTexts = [
    ...Array.from({ length: 30 }, () => createMathQuestion(9, constantRng(0.6)).text),
    ...Array.from({ length: 30 }, () => createMathQuestion(9, constantRng(0.8)).text),
  ]
  assert.ok(highTexts.some((text) => text.includes('÷')))
  assert.ok(highTexts.some((text) => text.includes('×')))
})

test('division questions always divide evenly', () => {
  const rng = createSeededRandom(11)
  const texts = Array.from({ length: 400 }, () => createMathQuestion(8, rng).text).filter((text) =>
    text.includes('÷'),
  )
  assert.ok(texts.length > 0)
  for (const text of texts) {
    const [dividend, divisor] = text.split(' ÷ ').map(Number)
    assert.equal(dividend % divisor, 0, text)
  }
})

test('high levels can produce two-step multiplication expressions', () => {
  const rng = createSeededRandom(12)
  const questions = Array.from({ length: 500 }, () => createMathQuestion(15, rng))
  const twoStep = questions.filter(
    ({ text }) => text.includes('×') && (text.includes(' + ') || text.includes(' - ')),
  )
  assert.ok(twoStep.length > 0, 'no two-step question generated')
  for (const question of twoStep) {
    assertAnswerMatches(question)
  }
})

test('two-step subtraction never goes negative', () => {
  const rng = createSeededRandom(101)
  for (let i = 0; i < 500; i++) {
    const question = createMathQuestion(20, rng)
    if (question.text.includes('×') && question.text.includes(' - ')) {
      assert.ok(question.answer >= 0, question.text)
    }
  }
})

test('constant rng drives operation selection deterministically', () => {
  const question = createMathQuestion(6, constantRng(0.6))
  assert.equal(question.text, '8 × 6')
  assert.equal(question.answer, 48)
})

test('daily mode always gets the 60 second clock', () => {
  assert.equal(getMathRushSeconds('ADAPTIVE', false), 40)
  assert.equal(getMathRushSeconds('EASY', false), 45)
  assert.equal(getMathRushSeconds('HARD', false), 30)
  assert.equal(getMathRushSeconds('CHAMPION', false), 25)
  assert.equal(getMathRushSeconds('ADAPTIVE', true), 60)
  assert.equal(getMathRushSeconds('CHAMPION', true), 60)
})
