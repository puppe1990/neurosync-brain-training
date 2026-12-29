import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { mock } from 'bun:test'
import { createElement } from 'react'
import type { ReactNode } from 'react'
import { GlobalRegistrator } from '@happy-dom/global-registrator'
import { createSeededRandom, DUEL_LEVEL } from '../lib/mathQuestions'
import { createRotationChallenge } from '../lib/shapeGrid'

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
const { default: ShapeStack } = await import('./ShapeStack')

afterEach(() => cleanup())

function firstRound(seed: number) {
  return createRotationChallenge(DUEL_LEVEL, createSeededRandom(seed))
}

test('duel shape stack uses fixed level 6, seeded challenge and reports progress', async () => {
  const seed = 482913
  const round = firstRound(seed)
  const progressEvents: Array<{ solved: number; mistakes: number; score: number }> = []

  render(
    <ShapeStack
      difficulty="HARD"
      initialAdaptiveLevel={12}
      duelSeed={seed}
      onFinish={() => {}}
      onDuelProgress={(progress) => progressEvents.push(progress)}
    />,
  )

  assert.ok(screen.getByText('Duelo 1v1'))
  assert.ok(screen.getByText('Nv. 6 · 4×4'))
  fireEvent.click(screen.getByRole('button', { name: round.isSame ? 'SIM' : 'NÃO' }))

  await waitFor(() => assert.equal(progressEvents.length, 1))
  assert.deepEqual(progressEvents[0], { solved: 1, mistakes: 0, score: 27 })
})

test('duel shape stack reports a mistake without adapting the level', async () => {
  const seed = 482913
  const round = firstRound(seed)
  const progressEvents: Array<{ solved: number; mistakes: number; score: number }> = []

  render(
    <ShapeStack
      difficulty="NORMAL"
      initialAdaptiveLevel={2}
      duelSeed={seed}
      onFinish={() => {}}
      onDuelProgress={(progress) => progressEvents.push(progress)}
    />,
  )

  assert.ok(screen.getByText('Nv. 6 · 4×4'))
  fireEvent.click(screen.getByRole('button', { name: round.isSame ? 'NÃO' : 'SIM' }))

  await waitFor(() => assert.equal(progressEvents.length, 1))
  assert.deepEqual(progressEvents[0], { solved: 0, mistakes: 1, score: 0 })
  assert.ok(screen.getByText('Nv. 6 · 4×4'))
})
