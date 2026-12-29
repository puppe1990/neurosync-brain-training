import test, { afterEach, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import DuelGameStub from './DuelGameStub'
import { computeSessionPbs } from '../lib/pbs'
import {
  act,
  finishedHostResult,
  readyRoom,
  startingNowRoom,
  DuelView,
  FakeEventSource,
  fireEvent,
  jsonResponse,
  makeStats,
  mockFetch,
  render,
  resetDuelTestEnv,
  restoreDuelTestEnv,
  screen,
  waitFor,
  writeIdentity,
} from './duelViewTestKit'

beforeEach(() => {
  resetDuelTestEnv()
})

afterEach(() => {
  restoreDuelTestEnv()
})

test('DuelView starts a synchronized countdown from the server clock', async () => {
  writeIdentity({ id: 'p_me', token: 'ns_tok' })
  const ready = readyRoom()
  const starting = {
    ...ready,
    status: 'starting' as const,
    serverNow: '2026-12-28T22:00:00.000Z',
    startedAt: '2026-12-28T22:00:03.000Z',
  }
  const calls = mockFetch((url) => {
    if (url === '/api/v1/duels') return jsonResponse({ room: ready }, 201)
    if (url === '/api/v1/duels/ABC234/start') return jsonResponse({ room: starting })
    return jsonResponse({ error: 'rota inesperada' }, 404)
  })

  render(<DuelView stats={makeStats()} onExit={() => {}} renderGame={DuelGameStub} />)
  fireEvent.click(screen.getByRole('button', { name: 'Criar sala' }))
  await waitFor(() => assert.ok(screen.getByRole('button', { name: 'Iniciar duelo' })))

  fireEvent.click(screen.getByRole('button', { name: 'Iniciar duelo' }))

  await waitFor(() => assert.ok(screen.getByText('3')))
  assert.equal(screen.queryByTestId('duel-game'), null)
  const startCall = calls.find((call) => call.url === '/api/v1/duels/ABC234/start')
  assert.ok(startCall)
  assert.equal(startCall.init?.method, 'POST')
  const headers = startCall.init?.headers as Record<string, string>
  assert.equal(headers.authorization, 'Bearer ns_tok')
})

test('DuelView starts playing, submits the result and celebrates a win', async () => {
  writeIdentity({ id: 'p_me', token: 'ns_tok' })
  const ready = readyRoom()
  const finished = {
    ...ready,
    status: 'finished' as const,
    host: { ...ready.host, finished: true, result: finishedHostResult },
    guest: {
      ...ready.guest!,
      finished: true,
      result: {
        score: 1300,
        accuracy: 0.85,
        sessionPbs: finishedHostResult.sessionPbs - 30,
        timeSpentMs: 60000,
        finishedAt: '2026-12-28T22:01:03.000Z',
      },
    },
    winnerPlayerId: 'p_me',
  }
  const calls = mockFetch((url) => {
    if (url === '/api/v1/duels') return jsonResponse({ room: ready }, 201)
    if (url === '/api/v1/duels/ABC234/start') return jsonResponse({ room: startingNowRoom(ready) })
    if (url === '/api/v1/duels/ABC234/result') return jsonResponse({ room: finished })
    return jsonResponse({ error: 'rota inesperada' }, 404)
  })

  render(<DuelView stats={makeStats()} onExit={() => {}} renderGame={DuelGameStub} />)
  fireEvent.click(screen.getByRole('button', { name: 'Criar sala' }))
  await waitFor(() => assert.ok(screen.getByRole('button', { name: 'Iniciar duelo' })))
  fireEvent.click(screen.getByRole('button', { name: 'Iniciar duelo' }))

  await waitFor(() => assert.ok(screen.getByTestId('duel-game')))
  const game = screen.getByTestId('duel-game')
  assert.equal(game.getAttribute('data-seed'), '482913')
  assert.ok(screen.getAllByText(/60s/).length >= 1)

  fireEvent.click(screen.getByRole('button', { name: 'Finalizar duelo' }))

  await waitFor(() => assert.ok(screen.getByText('Você venceu!')))
  const resultCall = calls.find((call) => call.url === '/api/v1/duels/ABC234/result')
  assert.ok(resultCall)
  assert.deepEqual(JSON.parse(String(resultCall.init?.body)), {
    score: 1500,
    accuracy: 0.9,
    sessionPbs: finishedHostResult.sessionPbs,
    timeSpentMs: 60000,
  })
  const headers = resultCall.init?.headers as Record<string, string>
  assert.equal(headers.authorization, 'Bearer ns_tok')
})

test('DuelView plays a stroop room and computes session PBS for that game', async () => {
  writeIdentity({ id: 'p_me', token: 'ns_tok' })
  const ready = { ...readyRoom(), gameId: 'stroop-test' }
  const finished = {
    ...ready,
    status: 'finished' as const,
    host: { ...ready.host, finished: true, result: finishedHostResult },
    guest: {
      ...ready.guest!,
      finished: true,
      result: {
        score: 1200,
        accuracy: 0.8,
        sessionPbs: 400,
        timeSpentMs: 60000,
        finishedAt: '2026-12-28T22:01:03.000Z',
      },
    },
    winnerPlayerId: 'p_me',
  }
  const calls = mockFetch((url) => {
    if (url === '/api/v1/duels') return jsonResponse({ room: ready }, 201)
    if (url === '/api/v1/duels/ABC234/start') return jsonResponse({ room: startingNowRoom(ready) })
    if (url === '/api/v1/duels/ABC234/result') return jsonResponse({ room: finished })
    return jsonResponse({ error: 'rota inesperada' }, 404)
  })

  render(<DuelView stats={makeStats()} onExit={() => {}} renderGame={DuelGameStub} />)
  fireEvent.click(screen.getByRole('button', { name: 'Criar sala' }))
  await waitFor(() => assert.ok(screen.getByRole('button', { name: 'Iniciar duelo' })))
  fireEvent.click(screen.getByRole('button', { name: 'Iniciar duelo' }))

  await waitFor(() => assert.ok(screen.getByTestId('duel-game')))
  assert.equal(screen.getByTestId('duel-game').getAttribute('data-game-id'), 'stroop-test')
  fireEvent.click(screen.getByRole('button', { name: 'Finalizar duelo' }))

  await waitFor(() => assert.ok(screen.getByText('Você venceu!')))
  const resultCall = calls.find((call) => call.url === '/api/v1/duels/ABC234/result')
  assert.ok(resultCall)
  assert.deepEqual(JSON.parse(String(resultCall.init?.body)), {
    score: 1500,
    accuracy: 0.9,
    sessionPbs: computeSessionPbs('stroop-test', 1500, 0.9, 6, 'NORMAL'),
    timeSpentMs: 60000,
  })
})

test('DuelView sends live progress and receives opponent progress and finish via SSE', async () => {
  writeIdentity({ id: 'p_me', token: 'ns_tok' })
  const ready = readyRoom()
  const hostLive = {
    ...ready,
    status: 'playing' as const,
    startedAt: '2026-12-28T21:59:52.000Z',
    host: {
      ...ready.host,
      progress: { solved: 3, mistakes: 0, score: 450, updatedAt: '2026-12-28T22:00:20.000Z' },
    },
  }
  const calls = mockFetch((url) => {
    if (url === '/api/v1/duels') return jsonResponse({ room: ready }, 201)
    if (url === '/api/v1/duels/ABC234/start') return jsonResponse({ room: startingNowRoom(ready) })
    if (url === '/api/v1/duels/ABC234/progress') return jsonResponse({ room: hostLive })
    return jsonResponse({ error: 'rota inesperada' }, 404)
  })

  render(<DuelView stats={makeStats()} onExit={() => {}} renderGame={DuelGameStub} />)
  fireEvent.click(screen.getByRole('button', { name: 'Criar sala' }))
  await waitFor(() => assert.ok(screen.getByRole('button', { name: 'Iniciar duelo' })))
  fireEvent.click(screen.getByRole('button', { name: 'Iniciar duelo' }))
  await waitFor(() => assert.ok(screen.getByTestId('duel-game')))

  fireEvent.click(screen.getByRole('button', { name: 'Progresso do duelo' }))
  await waitFor(() => assert.ok(screen.getByText('3 acertos')))
  assert.ok(screen.getByText('450 pts'))
  const progressCall = calls.find((call) => call.url === '/api/v1/duels/ABC234/progress')
  assert.ok(progressCall)
  assert.deepEqual(JSON.parse(String(progressCall.init?.body)), {
    solved: 3,
    mistakes: 0,
    score: 450,
  })

  const source = FakeEventSource.instances.find((instance) =>
    instance.url.endsWith('/ABC234/events'),
  )
  assert.ok(source)
  await act(async () => {
    source.emitRoom({
      ...ready,
      status: 'playing',
      startedAt: '2026-12-28T21:59:52.000Z',
      host: hostLive.host,
      guest: {
        ...ready.guest!,
        progress: { solved: 5, mistakes: 1, score: 750, updatedAt: '2026-12-28T22:00:22.000Z' },
      },
    })
  })
  await waitFor(() => assert.ok(screen.getByText('5 acertos')))
  assert.ok(screen.getByText('750 pts'))

  await act(async () => {
    source.emitRoom({
      ...ready,
      status: 'finished',
      startedAt: '2026-12-28T21:59:52.000Z',
      host: { ...hostLive.host, finished: true, result: finishedHostResult },
      guest: {
        ...ready.guest!,
        finished: true,
        result: {
          score: 1700,
          accuracy: 0.95,
          sessionPbs: 720,
          timeSpentMs: 60000,
          finishedAt: '2026-12-28T22:01:03.000Z',
        },
      },
      winnerPlayerId: 'p_guest',
    })
  })
  await waitFor(() => assert.ok(screen.getByRole('heading', { name: 'Adversário venceu' })))
})

test('DuelView waits for the opponent and refreshes to an opponent win', async () => {
  writeIdentity({ id: 'p_me', token: 'ns_tok' })
  const ready = readyRoom()
  const waiting = {
    ...ready,
    status: 'playing' as const,
    startedAt: '2026-12-28T21:59:52.000Z',
    host: {
      ...ready.host,
      finished: true,
      result: {
        score: 1500,
        accuracy: 0.9,
        sessionPbs: 620,
        timeSpentMs: 60000,
        finishedAt: '2026-12-28T22:01:00.000Z',
      },
      progress: { solved: 8, mistakes: 1, score: 1200, updatedAt: '2026-12-28T22:00:50.000Z' },
    },
    guest: {
      ...ready.guest!,
      progress: { solved: 4, mistakes: 0, score: 600, updatedAt: '2026-12-28T22:00:40.000Z' },
    },
  }
  const finished = {
    ...waiting,
    status: 'finished' as const,
    guest: {
      ...waiting.guest,
      finished: true,
      result: {
        score: 1700,
        accuracy: 0.95,
        sessionPbs: 720,
        timeSpentMs: 60000,
        finishedAt: '2026-12-28T22:02:00.000Z',
      },
    },
    winnerPlayerId: 'p_guest',
  }
  let roomFetches = 0
  mockFetch((url) => {
    if (url === '/api/v1/duels') return jsonResponse({ room: ready }, 201)
    if (url === '/api/v1/duels/ABC234/start') return jsonResponse({ room: startingNowRoom(ready) })
    if (url === '/api/v1/duels/ABC234/result') return jsonResponse({ room: waiting })
    if (url === '/api/v1/duels/ABC234') {
      roomFetches += 1
      return jsonResponse({ room: finished })
    }
    return jsonResponse({ error: 'rota inesperada' }, 404)
  })

  render(<DuelView stats={makeStats()} onExit={() => {}} renderGame={DuelGameStub} />)
  fireEvent.click(screen.getByRole('button', { name: 'Criar sala' }))
  await waitFor(() => assert.ok(screen.getByRole('button', { name: 'Iniciar duelo' })))
  fireEvent.click(screen.getByRole('button', { name: 'Iniciar duelo' }))
  await waitFor(() => assert.ok(screen.getByRole('button', { name: 'Finalizar duelo' })))
  fireEvent.click(screen.getByRole('button', { name: 'Finalizar duelo' }))

  await waitFor(() => assert.ok(screen.getByText(/Aguardando adversário terminar/)))
  assert.ok(screen.getByText('4 acertos'))
  fireEvent.click(screen.getByRole('button', { name: /Atualizar/ }))
  await waitFor(() => assert.ok(screen.getByRole('heading', { name: 'Adversário venceu' })))
  assert.ok(roomFetches >= 1)
})

test('DuelView keeps the pending result and offers retry when submit fails', async () => {
  writeIdentity({ id: 'p_me', token: 'ns_tok' })
  const ready = readyRoom()
  let submitAttempts = 0
  mockFetch((url) => {
    if (url === '/api/v1/duels') return jsonResponse({ room: ready }, 201)
    if (url === '/api/v1/duels/ABC234/start') return jsonResponse({ room: startingNowRoom(ready) })
    if (url === '/api/v1/duels/ABC234/result') {
      submitAttempts += 1
      if (submitAttempts === 1) return jsonResponse({ error: 'falha temporária' }, 500)
      return jsonResponse({
        room: {
          ...ready,
          status: 'finished',
          host: { ...ready.host, finished: true, result: finishedHostResult },
          guest: {
            ...ready.guest!,
            finished: true,
            result: {
              score: 1000,
              accuracy: 0.7,
              sessionPbs: 500,
              timeSpentMs: 60000,
              finishedAt: '2026-12-28T22:01:05.000Z',
            },
          },
          winnerPlayerId: 'p_me',
        },
      })
    }
    return jsonResponse({ error: 'rota inesperada' }, 404)
  })

  render(<DuelView stats={makeStats()} onExit={() => {}} renderGame={DuelGameStub} />)
  fireEvent.click(screen.getByRole('button', { name: 'Criar sala' }))
  await waitFor(() => assert.ok(screen.getByRole('button', { name: 'Iniciar duelo' })))
  fireEvent.click(screen.getByRole('button', { name: 'Iniciar duelo' }))
  await waitFor(() => assert.ok(screen.getByRole('button', { name: 'Finalizar duelo' })))
  fireEvent.click(screen.getByRole('button', { name: 'Finalizar duelo' }))

  await waitFor(() => assert.ok(screen.getByText(/Não foi possível enviar seu resultado/)))
  fireEvent.click(screen.getByRole('button', { name: /Reenviar resultado/ }))
  await waitFor(() => assert.ok(screen.getByText('Você venceu!')))
  assert.equal(submitAttempts, 2)
})
