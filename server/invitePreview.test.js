import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildDuelOgSvg, buildInviteMeta, renderInviteHtml } from './invitePreview.js'

const template = readFileSync(new URL('../index.html', import.meta.url), 'utf8')

function makeRoom(overrides = {}) {
  return {
    code: 'ABC234',
    gameId: 'math-rush',
    seed: 482913,
    durationSeconds: 60,
    status: 'ready',
    createdAt: '2026-12-28T22:00:00.000Z',
    expiresAt: '2026-12-29T00:00:00.000Z',
    startedAt: null,
    serverNow: '2026-12-28T22:00:00.000Z',
    host: {
      playerId: 'p_host',
      name: 'Lia Vega',
      finished: false,
      result: null,
      progress: null,
    },
    guest: null,
    winnerPlayerId: null,
    isDraw: false,
    ...overrides,
  }
}

test('buildInviteMeta writes an invite title, description, url and custom image', () => {
  const meta = buildInviteMeta(makeRoom(), 'https://neurosync.example')
  assert.equal(meta.title, 'Lia Vega te desafiou no NeuroSync')
  assert.equal(
    meta.description,
    'Duelo 1v1 em tempo real de Cálculo Rápido (60s). Entre na sala ABC234 e jogue agora.',
  )
  assert.equal(meta.url, 'https://neurosync.example/?duelo=ABC234')
  assert.equal(meta.image, 'https://neurosync.example/og/duel/ABC234.png')
  assert.match(meta.imageAlt, /Lia Vega/)
})

test('buildInviteMeta switches to neutral copy for finished and expired rooms', () => {
  const finished = buildInviteMeta(makeRoom({ status: 'finished' }), 'https://neurosync.example')
  assert.equal(finished.title, 'Duelo de Cálculo Rápido no NeuroSync · ABC234')
  assert.match(finished.description, /Sala ABC234/)
  const expired = buildInviteMeta(makeRoom({ status: 'expired' }), 'https://neurosync.example')
  assert.equal(expired.title, finished.title)
})

test('buildInviteMeta uses the stroop game name and neutral copy when finished', () => {
  const meta = buildInviteMeta(makeRoom({ gameId: 'stroop-test' }), 'https://neurosync.example')
  assert.equal(
    meta.description,
    'Duelo 1v1 em tempo real de Conflito de Cores (60s). Entre na sala ABC234 e jogue agora.',
  )
  assert.match(meta.imageAlt, /Conflito de Cores/)
  const finished = buildInviteMeta(
    makeRoom({ gameId: 'stroop-test', status: 'finished' }),
    'https://neurosync.example',
  )
  assert.equal(finished.title, 'Duelo de Conflito de Cores no NeuroSync · ABC234')
})

test('buildInviteMeta and OG use grid-memory copy', () => {
  const room = makeRoom({ gameId: 'grid-memory' })
  const meta = buildInviteMeta(room, 'https://neurosync.example')
  assert.equal(
    meta.description,
    'Duelo 1v1 em tempo real de Memória Visual (60s). Entre na sala ABC234 e jogue agora.',
  )
  assert.match(meta.imageAlt, /Memória Visual/)
  const finished = buildInviteMeta({ ...room, status: 'finished' }, 'https://neurosync.example')
  assert.equal(finished.title, 'Duelo de Memória Visual no NeuroSync · ABC234')
  const svg = buildDuelOgSvg(room, { iconHref: 'data:image/png;base64,AAAA' })
  assert.match(svg, /MEMÓRIA VISUAL/)
  assert.match(svg, /Mesma sequência de padrões/)
  assert.match(svg, /Duelo 1v1 em tempo real de Memória Visual\./)
})

test('buildInviteMeta and OG use shape-stack copy', () => {
  const room = makeRoom({ gameId: 'shape-stack' })
  const meta = buildInviteMeta(room, 'https://neurosync.example')
  assert.equal(
    meta.description,
    'Duelo 1v1 em tempo real de Rotação Mental (60s). Entre na sala ABC234 e jogue agora.',
  )
  assert.match(meta.imageAlt, /Rotação Mental/)
  const finished = buildInviteMeta({ ...room, status: 'finished' }, 'https://neurosync.example')
  assert.equal(finished.title, 'Duelo de Rotação Mental no NeuroSync · ABC234')
  const svg = buildDuelOgSvg(room, { iconHref: 'data:image/png;base64,AAAA' })
  assert.match(svg, /ROTAÇÃO MENTAL/)
  assert.match(svg, /Mesma sequência de grades/)
  assert.match(svg, /Duelo 1v1 em tempo real de Rotação Mental\./)
})

test('buildInviteMeta and OG use pattern-pursuit copy', () => {
  const room = makeRoom({ gameId: 'pattern-pursuit' })
  const meta = buildInviteMeta(room, 'https://neurosync.example')
  assert.equal(
    meta.description,
    'Duelo 1v1 em tempo real de Pattern Pursuit (60s). Entre na sala ABC234 e jogue agora.',
  )
  assert.match(meta.imageAlt, /Pattern Pursuit/)
  const finished = buildInviteMeta({ ...room, status: 'finished' }, 'https://neurosync.example')
  assert.equal(finished.title, 'Duelo de Pattern Pursuit no NeuroSync · ABC234')
  const svg = buildDuelOgSvg(room, { iconHref: 'data:image/png;base64,AAAA' })
  assert.match(svg, /PATTERN PURSUIT/)
  assert.match(svg, /Mesma sequência de grades/)
  assert.match(svg, /Duelo 1v1 em tempo real de Pattern Pursuit\./)
})

test('buildInviteMeta and OG use neural-react copy', () => {
  const room = makeRoom({ gameId: 'neural-react' })
  const meta = buildInviteMeta(room, 'https://neurosync.example')
  assert.equal(
    meta.description,
    'Duelo 1v1 em tempo real de Neural React (60s). Entre na sala ABC234 e jogue agora.',
  )
  assert.match(meta.imageAlt, /Neural React/)
  const finished = buildInviteMeta({ ...room, status: 'finished' }, 'https://neurosync.example')
  assert.equal(finished.title, 'Duelo de Neural React no NeuroSync · ABC234')
  const svg = buildDuelOgSvg(room, { iconHref: 'data:image/png;base64,AAAA' })
  assert.match(svg, /NEURAL REACT/)
  assert.match(svg, /Mesma sequência de estímulos/)
  assert.match(svg, /Duelo 1v1 em tempo real de Neural React\./)
})

test('buildInviteMeta and OG use time-attack copy', () => {
  const room = makeRoom({ gameId: 'time-attack' })
  const meta = buildInviteMeta(room, 'https://neurosync.example')
  assert.equal(
    meta.description,
    'Duelo 1v1 em tempo real de Time Attack (60s). Entre na sala ABC234 e jogue agora.',
  )
  assert.match(meta.imageAlt, /Time Attack/)
  const finished = buildInviteMeta({ ...room, status: 'finished' }, 'https://neurosync.example')
  assert.equal(finished.title, 'Duelo de Time Attack no NeuroSync · ABC234')
  const svg = buildDuelOgSvg(room, { iconHref: 'data:image/png;base64,AAAA' })
  assert.match(svg, /TIME ATTACK/)
  assert.match(svg, /Mesma sequência de desafios/)
  assert.match(svg, /Duelo 1v1 em tempo real de Time Attack\./)
})

test('renderInviteHtml replaces title, Open Graph and Twitter tags with the invite preview', () => {
  const html = renderInviteHtml(template, makeRoom(), 'https://neurosync.example')
  assert.match(html, /<title>Lia Vega te desafiou no NeuroSync<\/title>/)
  assert.match(html, /property="og:title" content="Lia Vega te desafiou no NeuroSync"/)
  assert.match(html, /property="og:url" content="https:\/\/neurosync\.example\/\?duelo=ABC234"/)
  assert.match(
    html,
    /property="og:image" content="https:\/\/neurosync\.example\/og\/duel\/ABC234\.png"/,
  )
  assert.match(html, /property="og:image:alt"[\s\S]*?Lia Vega/)
  assert.match(html, /name="twitter:title" content="Lia Vega te desafiou no NeuroSync"/)
  assert.match(
    html,
    /name="twitter:image" content="https:\/\/neurosync\.example\/og\/duel\/ABC234\.png"/,
  )
  assert.doesNotMatch(html, /neurosync-brain-training\.sites\.gestaobem\.com\/og\.jpg/)
})

test('renderInviteHtml escapes quotes and markup from player names', () => {
  const room = makeRoom({
    host: { ...makeRoom().host, name: 'Lia "Fox" <Lua> & Cia' },
  })
  const html = renderInviteHtml(template, room, 'https://neurosync.example')
  assert.match(html, /Lia &quot;Fox&quot; &lt;Lua&gt; &amp; Cia te desafiou no NeuroSync/)
  assert.doesNotMatch(html, /<Lua>/)
})

test('renderInviteHtml returns the default template when there is no room', () => {
  assert.equal(renderInviteHtml(template, null, 'https://neurosync.example'), template)
})

test('buildDuelOgSvg renders a branded invite with host, code, mode and icon', () => {
  const room = makeRoom({ host: { ...makeRoom().host, name: 'Lia & Cia' } })
  const svg = buildDuelOgSvg(room, { iconHref: 'data:image/png;base64,AAAA' })
  assert.match(svg, /<svg[^>]*width="1200"[^>]*height="630"/)
  assert.match(svg, /LIA &amp; CIA/)
  assert.match(svg, /TE DESAFIOU/)
  assert.match(svg, /ABC234/)
  assert.match(svg, /60S/)
  assert.match(svg, /CÁLCULO RÁPIDO/)
  assert.match(svg, /data:image\/png;base64,AAAA/)
  assert.match(svg, /NEUROSYNC/)
})

test('buildDuelOgSvg renders stroop rooms and falls back to math for unknown games', () => {
  const svg = buildDuelOgSvg(makeRoom({ gameId: 'stroop-test' }), {
    iconHref: 'data:image/png;base64,AAAA',
  })
  assert.match(svg, /CONFLITO DE CORES/)
  assert.match(svg, /Mesma sequência de cores/)
  assert.doesNotMatch(svg, /CÁLCULO RÁPIDO/)

  const fallback = buildDuelOgSvg(makeRoom({ gameId: 'chess' }), {
    iconHref: 'data:image/png;base64,AAAA',
  })
  assert.match(fallback, /CÁLCULO RÁPIDO/)
})

test('buildDuelOgSvg handles finished rooms with a neutral headline', () => {
  const svg = buildDuelOgSvg(makeRoom({ status: 'finished' }), {
    iconHref: 'data:image/png;base64,AAAA',
  })
  assert.match(svg, /SALA ENCERRADA/)
  assert.doesNotMatch(svg, /TE DESAFIOU/)
})

test('buildDuelOgSvg truncates very long names', () => {
  const longName = 'Nome Muito Comprido Que Não Cabe No Card'
  const svg = buildDuelOgSvg(makeRoom({ host: { ...makeRoom().host, name: longName } }), {
    iconHref: 'data:image/png;base64,AAAA',
  })
  assert.doesNotMatch(svg, new RegExp(longName.toUpperCase()))
  assert.match(svg, /…/)
})
