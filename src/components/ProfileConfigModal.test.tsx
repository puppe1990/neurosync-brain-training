import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { mock } from 'bun:test'
import { act, createElement } from 'react'
import type { ReactNode } from 'react'
import { GlobalRegistrator } from '@happy-dom/global-registrator'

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

const { cleanup, fireEvent, render, screen } = await import('@testing-library/react')
const { default: ProfileConfigModal } = await import('./ProfileConfigModal')
const { DEFAULT_PROFILE } = await import('../lib/pbs')
import type { UserProfile } from '../types'

afterEach(() => cleanup())

function renderModal(onSave: (profile: UserProfile) => void) {
  return render(
    <ProfileConfigModal
      profile={{ ...DEFAULT_PROFILE, publicRanking: true }}
      onSave={onSave}
      onRecalibrate={() => {}}
      onResetAll={() => {}}
      onClose={() => {}}
    />,
  )
}

test('ProfileConfigModal toggles public ranking off and saves it on the profile', async () => {
  const saved: UserProfile[] = []
  renderModal((updated) => {
    saved.push(updated)
  })

  const toggle = screen.getByRole('switch', { name: /Aparecer no ranking público/ })
  assert.equal(toggle.getAttribute('aria-checked'), 'true')

  await act(async () => {
    fireEvent.click(toggle)
  })
  assert.equal(toggle.getAttribute('aria-checked'), 'false')

  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Salvar Alterações' }))
  })
  assert.equal(saved[0]?.publicRanking, false)
  assert.equal(saved[0]?.name, DEFAULT_PROFILE.name)
})

test('ProfileConfigModal keeps the switch on when the profile is public', async () => {
  const saved: UserProfile[] = []
  renderModal((updated) => {
    saved.push(updated)
  })

  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Salvar Alterações' }))
  })
  assert.equal(saved[0]?.publicRanking, true)
})
