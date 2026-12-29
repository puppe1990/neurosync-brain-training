import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { mock } from 'bun:test'
import { createElement } from 'react'
import type { ReactNode } from 'react'
import { GlobalRegistrator } from '@happy-dom/global-registrator'
import { createSeededRandom, DUEL_LEVEL } from '../lib/mathQuestions'
import { generateStroopChallenge } from '../lib/stroopChallenge'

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
const { default: StroopTest } = await import('./StroopTest')

afterEach(() => cleanup())

function firstDuelChallenge(seed: number) {
  return generateStroopChallenge(DUEL_LEVEL, createSeededRandom(seed), 1)
}

function secondDuelChallenge(seed: number) {
  const rng = createSeededRandom(seed)
  generateStroopChallenge(DUEL_LEVEL, rng, 1)
  return generateStroopChallenge(DUEL_LEVEL, rng, 2)
}

test('duel stroop uses fixed level 6 and identical seeded challenges', () => {
  const seed = 482913
  const first = firstDuelChallenge(seed)

  const firstRender = render(
    <StroopTest difficulty="HARD" initialAdaptiveLevel={12} duelSeed={seed} onFinish={() => {}} />,
  )
  assert.ok(screen.getByText('Duelo 1v1'))
  assert.ok(screen.getByText('Nv. 6'))
  assert.ok(screen.getByRole('heading', { name: first.challenge.text }))
  firstRender.unmount()

  render(
    <StroopTest difficulty="EASY" initialAdaptiveLevel={2} duelSeed={seed} onFinish={() => {}} />,
  )
  assert.ok(screen.getByRole('heading', { name: first.challenge.text }))
  const labels = screen
    .getAllByRole('button')
    .map((button) => button.textContent?.trim())
    .filter((label) => label && label !== 'REENVIAR RESULTADO')
  assert.deepEqual(
    labels,
    first.buttonOrder.map((color) => color.name),
  )
})

test('duel stroop reports progress on correct answers and advances the seeded challenge', async () => {
  const seed = 482913
  const first = firstDuelChallenge(seed)
  const second = secondDuelChallenge(seed)
  const progressEvents: Array<{ solved: number; mistakes: number; score: number }> = []

  render(
    <StroopTest
      difficulty="NORMAL"
      initialAdaptiveLevel={DUEL_LEVEL}
      duelSeed={seed}
      onFinish={() => {}}
      onDuelProgress={(progress) => progressEvents.push(progress)}
    />,
  )

  const correctColor = first.buttonOrder.find((color) => color.id === first.challenge.correctId)
  assert.ok(correctColor)
  fireEvent.click(screen.getByRole('button', { name: correctColor.name }))

  await waitFor(() => assert.equal(progressEvents.length, 1))
  assert.deepEqual(progressEvents[0], { solved: 1, mistakes: 0, score: 16 })
  await waitFor(() => assert.ok(screen.getByRole('heading', { name: second.challenge.text })))
})

test('duel stroop reports mistakes and keeps the fixed level', async () => {
  const seed = 482913
  const first = firstDuelChallenge(seed)
  const progressEvents: Array<{ solved: number; mistakes: number; score: number }> = []

  render(
    <StroopTest
      difficulty="NORMAL"
      initialAdaptiveLevel={DUEL_LEVEL}
      duelSeed={seed}
      onFinish={() => {}}
      onDuelProgress={(progress) => progressEvents.push(progress)}
    />,
  )

  const wrongColor = first.buttonOrder.find((color) => color.id !== first.challenge.correctId)
  assert.ok(wrongColor)
  fireEvent.click(screen.getByRole('button', { name: wrongColor.name }))

  await waitFor(() => assert.equal(progressEvents.length, 1))
  assert.deepEqual(progressEvents[0], { solved: 0, mistakes: 1, score: 0 })
  assert.ok(screen.getByText('Nv. 6'))
})
