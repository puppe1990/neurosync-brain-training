import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { mock } from 'bun:test'
import { createElement } from 'react'
import type { ReactNode } from 'react'
import { GlobalRegistrator } from '@happy-dom/global-registrator'
import { createSeededRandom } from '../lib/mathQuestions'
import { generateNeuralReactTrial } from '../lib/neuralReactTrial'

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
const { default: NeuralReact } = await import('./NeuralReact')

afterEach(() => cleanup())

function findFastReadySeed(): number {
  for (let seed = 1; seed < 20_000; seed++) {
    const trial = generateNeuralReactTrial(6, createSeededRandom(seed))
    if (!trial.isDecoy && trial.delayMs < 1150) return seed
  }
  throw new Error('no fast ready seed found')
}

test('duel neural react reports a mistake on early click and keeps level 6', async () => {
  const progressEvents: Array<{ solved: number; mistakes: number; score: number }> = []

  render(
    <NeuralReact
      initialAdaptiveLevel={12}
      duelSeed={482913}
      onFinish={() => {}}
      onDuelProgress={(progress) => progressEvents.push(progress)}
    />,
  )

  assert.ok(screen.getByText('Duelo 1v1'))
  assert.ok(screen.getByText('Nv. 6'))
  assert.ok(screen.getByText('60s'))
  fireEvent.click(screen.getByRole('button'))

  await waitFor(() => assert.equal(progressEvents.length, 1))
  assert.deepEqual(progressEvents[0], { solved: 0, mistakes: 1, score: 0 })
  assert.ok(screen.getByText('Nv. 6'))
})

test('duel neural react scores a valid reaction and reports progress', async () => {
  const seed = findFastReadySeed()
  const progressEvents: Array<{ solved: number; mistakes: number; score: number }> = []

  render(
    <NeuralReact
      initialAdaptiveLevel={2}
      duelSeed={seed}
      onFinish={() => {}}
      onDuelProgress={(progress) => progressEvents.push(progress)}
    />,
  )

  await waitFor(() => assert.ok(screen.getByText('CLIQUE AGORA!')), { timeout: 3000 })
  fireEvent.click(screen.getByRole('button'))

  await waitFor(() => assert.equal(progressEvents.length, 1))
  assert.equal(progressEvents[0].solved, 1)
  assert.equal(progressEvents[0].mistakes, 0)
  assert.ok(progressEvents[0].score >= 900 && progressEvents[0].score <= 1000)
  assert.ok(screen.getByText('Nv. 6'))
})
