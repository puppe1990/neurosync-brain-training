import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { mock } from 'bun:test'
import { createElement } from 'react'
import type { ReactNode } from 'react'
import { GlobalRegistrator } from '@happy-dom/global-registrator'
import { createSeededRandom, DUEL_LEVEL } from '../lib/mathQuestions'
import { generatePatternGrid } from '../lib/patternPursuitGrid'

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
const { default: PatternPursuit } = await import('./PatternPursuit')

afterEach(() => cleanup())

test('duel pattern pursuit uses fixed level 6, seeded grid and reports progress', async () => {
  const seed = 482913
  const round = generatePatternGrid(DUEL_LEVEL, createSeededRandom(seed))
  const progressEvents: Array<{ solved: number; mistakes: number; score: number }> = []

  render(
    <PatternPursuit
      difficulty="HARD"
      initialAdaptiveLevel={12}
      duelSeed={seed}
      onFinish={() => {}}
      onDuelProgress={(progress) => progressEvents.push(progress)}
    />,
  )

  assert.ok(screen.getByText('Duelo 1v1'))
  assert.ok(screen.getByText('Nv. 6 · 4×4'))
  const cells = screen.getAllByRole('button')
  assert.equal(cells.length, 16)
  fireEvent.click(cells[round.targetIndex])

  await waitFor(() => assert.equal(progressEvents.length, 1))
  assert.deepEqual(progressEvents[0], { solved: 1, mistakes: 0, score: 45 })
})

test('duel pattern pursuit penalizes wrong cells and keeps the level fixed', async () => {
  const seed = 482913
  const round = generatePatternGrid(DUEL_LEVEL, createSeededRandom(seed))
  const wrongIndex = Array.from({ length: 16 }, (_, index) => index).find(
    (index) => index !== round.targetIndex,
  )
  assert.ok(wrongIndex !== undefined)
  const progressEvents: Array<{ solved: number; mistakes: number; score: number }> = []

  render(
    <PatternPursuit
      difficulty="NORMAL"
      initialAdaptiveLevel={2}
      duelSeed={seed}
      onFinish={() => {}}
      onDuelProgress={(progress) => progressEvents.push(progress)}
    />,
  )

  const cells = screen.getAllByRole('button')
  fireEvent.click(cells[wrongIndex])
  await waitFor(() => assert.equal(progressEvents.length, 1))
  assert.deepEqual(progressEvents[0], { solved: 0, mistakes: 1, score: 0 })
  assert.ok(screen.getByText('Nv. 6 · 4×4'))

  fireEvent.click(cells[round.targetIndex])
  await waitFor(() => assert.equal(progressEvents.length, 2))
  assert.deepEqual(progressEvents[1], { solved: 1, mistakes: 1, score: 45 })
})
