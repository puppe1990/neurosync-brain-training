import { mock } from 'bun:test'
import { createElement } from 'react'
import type { ReactNode } from 'react'
import { GlobalRegistrator } from '@happy-dom/global-registrator'
import { computeSessionPbs, createInitialStats } from '../lib/pbs'
import { writeIdentity } from '../lib/rankingsApi'
import type { DuelRoom } from '../lib/duelApi'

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
  }: Record<string, unknown> & { children?: string | number | null | undefined }) {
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

const rtl = await import('@testing-library/react')
const duelModule = await import('./DuelView')

export const { act, cleanup, fireEvent, render, screen, waitFor } = rtl
export const DuelView = duelModule.default
export { writeIdentity }

const originalFetch = globalThis.fetch
const originalEventSource = globalThis.EventSource
const originalShare = Object.getOwnPropertyDescriptor(navigator, 'share')
const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard')

export class FakeEventSource {
  static instances: FakeEventSource[] = []
  url: string
  listeners: Record<string, Array<(event: MessageEvent) => void>> = {}
  onerror: (() => void) | null = null
  closed = false

  constructor(url: string) {
    this.url = url
    FakeEventSource.instances.push(this)
  }

  addEventListener(type: string, listener: (event: MessageEvent) => void) {
    this.listeners[type] = [...(this.listeners[type] ?? []), listener]
  }

  close() {
    this.closed = true
  }

  emitRoom(room: DuelRoom) {
    for (const listener of this.listeners.room ?? []) {
      listener({ data: JSON.stringify({ room }) } as MessageEvent)
    }
  }
}

export function makeStats() {
  const stats = createInitialStats()
  stats.profile = {
    ...stats.profile,
    name: 'Matheus',
    calibrated: true,
    publicRanking: true,
  }
  return stats
}

export function makePlayer(
  playerId: string,
  name: string,
  overrides: Partial<DuelRoom['host']> = {},
): DuelRoom['host'] {
  return {
    playerId,
    name,
    finished: false,
    result: null,
    progress: null,
    ...overrides,
  }
}

export function makeRoom(overrides: Partial<DuelRoom> = {}): DuelRoom {
  return {
    code: 'ABC234',
    gameId: 'math-rush',
    seed: 482913,
    durationSeconds: 60,
    status: 'waiting',
    createdAt: '2026-12-28T22:00:00.000Z',
    expiresAt: '2026-12-29T00:00:00.000Z',
    startedAt: null,
    serverNow: '2026-12-28T22:00:00.000Z',
    host: makePlayer('p_me', 'Matheus'),
    guest: null,
    winnerPlayerId: null,
    isDraw: false,
    ...overrides,
  }
}

export function readyRoom(): DuelRoom {
  return makeRoom({
    status: 'ready',
    host: makePlayer('p_me', 'Matheus'),
    guest: makePlayer('p_guest', 'Lia Vega'),
  })
}

export function startingNowRoom(room = readyRoom()): DuelRoom {
  return {
    ...room,
    status: 'starting',
    startedAt: '2026-12-28T22:00:00.000Z',
    serverNow: '2026-12-28T22:00:00.000Z',
  }
}

export const finishedHostResult = {
  score: 1500,
  accuracy: 0.9,
  sessionPbs: computeSessionPbs('math-rush', 1500, 0.9, 6, 'NORMAL'),
  timeSpentMs: 60000,
  finishedAt: '2026-12-28T22:01:00.000Z',
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

type FetchCall = { url: string; init?: RequestInit }

export function mockFetch(handler: (url: string, init?: RequestInit) => Response) {
  const calls: FetchCall[] = []
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url =
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    calls.push({ url, init })
    return handler(url, init)
  }) as typeof fetch
  return calls
}

export function resetDuelTestEnv() {
  FakeEventSource.instances = []
  globalThis.EventSource = FakeEventSource as unknown as typeof EventSource
}

export function restoreDuelTestEnv() {
  cleanup()
  globalThis.fetch = originalFetch
  if (originalEventSource === undefined) {
    delete (globalThis as { EventSource?: typeof EventSource }).EventSource
  } else {
    globalThis.EventSource = originalEventSource
  }
  localStorage.clear()
  if (originalShare) Object.defineProperty(navigator, 'share', originalShare)
  else delete (navigator as unknown as { share?: unknown }).share
  if (originalClipboard) Object.defineProperty(navigator, 'clipboard', originalClipboard)
}
