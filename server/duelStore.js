/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { randomInt } from 'node:crypto'
import { DuelError } from './errors.js'
import {
  DUEL_COUNTDOWN_MS,
  DUEL_DURATION_SECONDS,
  DUEL_GAME_IDS,
  DUEL_ROOM_TTL_MS,
  determineDuelWinner,
  generateDuelCode,
  normalizeDuelCode,
} from './duelRules.js'

function toNumber(value, fallback = 0) {
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : fallback
}

export function createDuelStore({ query, ensureReady, now }) {
  function nowIso() {
    return new Date(now()).toISOString()
  }

  async function getDuelRow(code) {
    const result = await query(
      `SELECT r.*, host.name AS host_name, guest.name AS guest_name
       FROM duel_rooms r
       JOIN players host ON host.id = r.host_player_id
       LEFT JOIN players guest ON guest.id = r.guest_player_id
       WHERE r.code = ?`,
      [code],
    )
    return result.rows[0] ?? null
  }

  function rowToDuelResult(row) {
    if (!row) return null
    return {
      score: toNumber(row.score),
      accuracy: toNumber(row.accuracy),
      sessionPbs: toNumber(row.session_pbs),
      timeSpentMs: toNumber(row.time_spent_ms),
      finishedAt: row.finished_at,
    }
  }

  function rowToDuelProgress(row) {
    if (!row) return null
    return {
      solved: toNumber(row.solved),
      mistakes: toNumber(row.mistakes),
      score: toNumber(row.score),
      updatedAt: row.updated_at,
    }
  }

  async function getDuel(code) {
    await ensureReady()
    const row = await getDuelRow(code)
    if (!row) return null
    const current = now()
    const serverNow = new Date(current).toISOString()
    const results = await query('SELECT * FROM duel_results WHERE code = ?', [code])
    const resultsByPlayer = new Map(
      results.rows.map((resultRow) => [resultRow.player_id, rowToDuelResult(resultRow)]),
    )
    const progressRows = await query('SELECT * FROM duel_progress WHERE code = ?', [code])
    const progressByPlayer = new Map(
      progressRows.rows.map((progressRow) => [
        progressRow.player_id,
        rowToDuelProgress(progressRow),
      ]),
    )
    const hostResult = resultsByPlayer.get(row.host_player_id) ?? null
    const guestResult = row.guest_player_id
      ? (resultsByPlayer.get(row.guest_player_id) ?? null)
      : null
    let status = 'waiting'
    let winnerPlayerId = null
    let isDraw = false
    if (hostResult && guestResult) {
      status = 'finished'
      const outcome = determineDuelWinner(
        row.host_player_id,
        hostResult,
        row.guest_player_id,
        guestResult,
      )
      winnerPlayerId = outcome.winnerPlayerId
      isDraw = outcome.isDraw
    } else if (current > Date.parse(row.expires_at)) {
      status = 'expired'
    } else if (row.started_at) {
      status = current < Date.parse(row.started_at) ? 'starting' : 'playing'
    } else if (row.guest_player_id) {
      status = 'ready'
    }
    return {
      code: row.code,
      gameId: row.game_id,
      seed: toNumber(row.seed),
      durationSeconds: toNumber(row.duration_seconds),
      status,
      createdAt: row.created_at,
      expiresAt: row.expires_at,
      startedAt: row.started_at ?? null,
      serverNow,
      host: {
        playerId: row.host_player_id,
        name: row.host_name,
        finished: Boolean(hostResult),
        result: hostResult,
        progress: progressByPlayer.get(row.host_player_id) ?? null,
      },
      guest: row.guest_player_id
        ? {
            playerId: row.guest_player_id,
            name: row.guest_name,
            finished: Boolean(guestResult),
            result: guestResult,
            progress: progressByPlayer.get(row.guest_player_id) ?? null,
          }
        : null,
      winnerPlayerId,
      isDraw,
    }
  }

  async function createDuel({ hostPlayerId, gameId = 'math-rush', seed } = {}) {
    await ensureReady()
    if (!DUEL_GAME_IDS.includes(gameId)) {
      throw new DuelError(400, `jogo não suportado no duelo: "${gameId}"`)
    }
    const current = now()
    await query('DELETE FROM duel_rooms WHERE expires_at < ?', [new Date(current).toISOString()])
    const createdAt = new Date(current).toISOString()
    const expiresAt = new Date(current + DUEL_ROOM_TTL_MS).toISOString()
    const roomSeed = seed ?? randomInt(100000, 1000000)
    for (let attempt = 0; attempt < 10; attempt++) {
      const code = generateDuelCode()
      const inserted = await query(
        `INSERT OR IGNORE INTO duel_rooms (
          code, game_id, seed, duration_seconds, host_player_id, guest_player_id, created_at, expires_at
        ) VALUES (?, ?, ?, ?, ?, NULL, ?, ?)`,
        [code, gameId, roomSeed, DUEL_DURATION_SECONDS, hostPlayerId, createdAt, expiresAt],
      )
      if (inserted.rowsAffected > 0) return getDuel(code)
    }
    throw new Error('não foi possível gerar um código de sala único')
  }

  async function joinDuel(rawCode, guestPlayerId) {
    await ensureReady()
    const code = normalizeDuelCode(rawCode)
    const row = code ? await getDuelRow(code) : null
    if (!row) throw new DuelError(404, `sala não encontrada: ${rawCode}`)
    if (row.guest_player_id === guestPlayerId) return getDuel(code)
    if (row.host_player_id === guestPlayerId) {
      throw new DuelError(409, 'você não pode entrar na própria sala')
    }
    if (now() > Date.parse(row.expires_at)) throw new DuelError(410, `sala expirada: ${code}`)
    if (row.guest_player_id) throw new DuelError(409, `sala cheia: ${code}`)
    await query(
      'UPDATE duel_rooms SET guest_player_id = ? WHERE code = ? AND guest_player_id IS NULL',
      [guestPlayerId, code],
    )
    return getDuel(code)
  }

  async function submitDuelResult(rawCode, playerId, result) {
    await ensureReady()
    const code = normalizeDuelCode(rawCode)
    const row = code ? await getDuelRow(code) : null
    if (!row) throw new DuelError(404, `sala não encontrada: ${rawCode}`)
    if (row.host_player_id !== playerId && row.guest_player_id !== playerId) {
      throw new DuelError(403, `jogador ${playerId} não participa da sala ${code}`)
    }
    const existing = await query(
      'SELECT 1 AS found FROM duel_results WHERE code = ? AND player_id = ?',
      [code, playerId],
    )
    if (existing.rows.length > 0) {
      throw new DuelError(409, `resultado já enviado para a sala ${code}`)
    }
    if (now() > Date.parse(row.expires_at)) {
      throw new DuelError(410, `sala expirada: ${code}`)
    }
    await query(
      `INSERT INTO duel_results (
        code, player_id, score, accuracy, session_pbs, time_spent_ms, finished_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        code,
        playerId,
        result.score,
        result.accuracy,
        result.sessionPbs,
        result.timeSpentMs,
        nowIso(),
      ],
    )
    return getDuel(code)
  }

  async function startDuel(rawCode, playerId) {
    await ensureReady()
    const code = normalizeDuelCode(rawCode)
    const row = code ? await getDuelRow(code) : null
    if (!row) throw new DuelError(404, `sala não encontrada: ${rawCode}`)
    if (row.host_player_id !== playerId && row.guest_player_id !== playerId) {
      throw new DuelError(403, `jogador ${playerId} não participa da sala ${code}`)
    }
    const current = now()
    if (current > Date.parse(row.expires_at)) {
      throw new DuelError(410, `sala expirada: ${code}`)
    }
    if (row.started_at) return getDuel(code)
    if (!row.guest_player_id) {
      throw new DuelError(409, 'aguardando adversário entrar para começar')
    }
    const startedAt = new Date(current + DUEL_COUNTDOWN_MS).toISOString()
    await query('UPDATE duel_rooms SET started_at = ? WHERE code = ? AND started_at IS NULL', [
      startedAt,
      code,
    ])
    return getDuel(code)
  }

  async function updateDuelProgress(rawCode, playerId, progress) {
    await ensureReady()
    const code = normalizeDuelCode(rawCode)
    const row = code ? await getDuelRow(code) : null
    if (!row) throw new DuelError(404, `sala não encontrada: ${rawCode}`)
    if (row.host_player_id !== playerId && row.guest_player_id !== playerId) {
      throw new DuelError(403, `jogador ${playerId} não participa da sala ${code}`)
    }
    const current = now()
    if (current > Date.parse(row.expires_at)) {
      throw new DuelError(410, `sala expirada: ${code}`)
    }
    if (!row.started_at || current < Date.parse(row.started_at)) {
      throw new DuelError(409, `duelo ainda não começou: ${code}`)
    }
    const finished = await query('SELECT COUNT(*) AS total FROM duel_results WHERE code = ?', [
      code,
    ])
    if (toNumber(finished.rows[0]?.total) >= 2) {
      throw new DuelError(409, `duelo já encerrado: ${code}`)
    }
    await query(
      `INSERT INTO duel_progress (code, player_id, solved, mistakes, score, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(code, player_id) DO UPDATE SET
         solved = excluded.solved,
         mistakes = excluded.mistakes,
         score = excluded.score,
         updated_at = excluded.updated_at`,
      [
        code,
        playerId,
        progress.solved,
        progress.mistakes,
        progress.score,
        new Date(current).toISOString(),
      ],
    )
    return getDuel(code)
  }

  return {
    createDuel,
    getDuel,
    joinDuel,
    submitDuelResult,
    startDuel,
    updateDuelProgress,
  }
}
