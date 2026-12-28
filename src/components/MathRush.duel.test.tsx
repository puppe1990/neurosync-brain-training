import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { mock } from 'bun:test'
import { createElement } from 'react'
import type { ReactNode } from 'react'
import { GlobalRegistrator } from '@happy-dom/global-registrator'
import { createMathQuestion, createSeededRandom, DUEL_LEVEL } from '../lib/mathQuestions'

if (!GlobalRegistrator.isRegistered) {
  GlobalRegistrator.register()
}
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const MOTION_PROPS = new Set([
  'initial',
  'animate',
  'exit',
  'transition',
  'whileHover',
  'whileTap',
  'whileInView',
  'viewport',
  'layout',
  'layoutId',
  'variants',
  'custom',
  'drag',
])

function motionElement(tag: string) {
  return function MotionStub({
    children,
    ...props
  }: Record<string, unknown> & { children?: ReactNode }) {
    const domProps = Object.fromEntries(
      Object.entries(props).filter(([key]) => !MOTION_PROPS.has(key)),
    )
    return createElement(tag, domProps, children)
  }
}

mock.module('motion/react', () => {
  const motionComponents: Record<string, ReturnType<typeof motionElement>> = {}
  return {
    motion: new Proxy(motionComponents, {
      get: (cache, tag: string) => (cache[tag] ??= motionElement(tag)),
    }),
    AnimatePresence: ({ children }: { children?: ReactNode }) => children,
  }
})

mock.module('../lib/audio', () => ({
  audio: {
    playCorrect() {},
    playWrong() {},
    playTick() {},
    playComplete() {},
    playAchievement() {},
    setMusicMode() {},
    setMusicEnabled() {},
  },
}))

const { cleanup, fireEvent, render, screen, waitFor } = await import('@testing-library/react')
const { default: MathRush } = await import('./MathRush')

afterEach(() => cleanup())

test('duel mode uses the fixed level and the shared seeded question sequence', async () => {
  const seed = 482913
  const rng = createSeededRandom(seed)
  const first = createMathQuestion(DUEL_LEVEL, rng)
  const second = createMathQuestion(DUEL_LEVEL, rng)
  const finished: Array<{ score: number; accuracy: number; level?: number }> = []

  render(
    <MathRush
      difficulty="NORMAL"
      initialAdaptiveLevel={3}
      duelSeed={seed}
      onFinish={(score, accuracy, _timeSpent, level) => finished.push({ score, accuracy, level })}
    />,
  )

  assert.ok(screen.getByText('Duelo 1v1'))
  assert.ok(screen.getByText('Nv. 6'))
  assert.ok(screen.getByRole('heading', { name: first.text }))

  for (const digit of String(first.answer)) {
    fireEvent.keyDown(window, { key: digit })
  }

  await waitFor(() => assert.ok(screen.getByRole('heading', { name: second.text })))
  assert.equal(finished.length, 0)
})

test('two duel instances with the same seed start on the same question', () => {
  const seed = 123456
  const first = createMathQuestion(DUEL_LEVEL, createSeededRandom(seed))

  const firstRender = render(
    <MathRush difficulty="NORMAL" initialAdaptiveLevel={12} duelSeed={seed} onFinish={() => {}} />,
  )
  assert.ok(screen.getByRole('heading', { name: first.text }))
  firstRender.unmount()

  render(
    <MathRush difficulty="NORMAL" initialAdaptiveLevel={2} duelSeed={seed} onFinish={() => {}} />,
  )
  assert.ok(screen.getByRole('heading', { name: first.text }))
})

test('duel mode reports live progress after a correct answer', async () => {
  const seed = 482913
  const rng = createSeededRandom(seed)
  const first = createMathQuestion(DUEL_LEVEL, rng)
  const progressEvents: Array<{ solved: number; mistakes: number; score: number }> = []

  render(
    <MathRush
      difficulty="NORMAL"
      initialAdaptiveLevel={DUEL_LEVEL}
      duelSeed={seed}
      onFinish={() => {}}
      onDuelProgress={(progress) => progressEvents.push(progress)}
    />,
  )

  for (const digit of String(first.answer)) {
    fireEvent.keyDown(window, { key: digit })
  }

  await waitFor(() => assert.equal(progressEvents.length, 1))
  assert.deepEqual(progressEvents[0], { solved: 1, mistakes: 0, score: 150 })
})
