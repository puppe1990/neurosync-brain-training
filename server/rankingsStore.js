import { createClient } from '@libsql/client'
import { createHash, randomBytes } from 'node:crypto'
import { mkdirSync, readFileSync } from 'node:fs'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { normalizeProfile } from './validate.js'

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SCHEMA_PATH = join(ROOT_DIR, 'schema.sql')
const DEFAULT_DB_PATH = join(ROOT_DIR, 'data', 'neurosync.sqlite')

export function resolveDatabasePath(raw = process.env.DATABASE_PATH) {
  const configured = String(raw || '').trim()
  if (!configured) return DEFAULT_DB_PATH
  const withoutScheme = configured.startsWith('file:')
    ? configured.slice('file:'.length)
    : configured
  return isAbsolute(withoutScheme) ? withoutScheme : resolve(ROOT_DIR, withoutScheme)
}

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex')
}

function toNumber(value, fallback = 0) {
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : fallback
}

function rowToEntry(row, rank) {
  return {
    rank,
    playerId: row.id,
    name: row.name,
    ageGroup: row.age_group,
    pbs: toNumber(row.pbs),
    gamesPlayed: toNumber(row.games_played),
    updatedAt: row.updated_at,
  }
}

function rowToPlayer(row) {
  return {
    id: row.id,
    profile: {
      name: row.name,
      ageGroup: row.age_group,
      education: row.education,
      occupation: row.occupation,
      focusGoal: row.focus_goal,
      publicRanking: Boolean(row.public_ranking),
      calibrated: Boolean(row.calibrated),
    },
    overallPbs: toNumber(row.overall_pbs),
    dailyStreak: toNumber(row.daily_streak),
    sessionsCount: toNumber(row.sessions_count),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function rowToGameRating(row) {
  return {
    puzzleId: row.puzzle_id,
    pbs: toNumber(row.pbs),
    bestPbs: toNumber(row.best_pbs),
    adaptiveLevel: toNumber(row.adaptive_level, 1),
    gamesPlayed: toNumber(row.games_played),
    updatedAt: row.updated_at,
  }
}

export function createRankingsStore({ databasePath, client: providedClient } = {}) {
  const dbPath = databasePath || resolveDatabasePath()
  let client = providedClient ?? null
  let initialized = false

  async function db() {
    if (!client) {
      mkdirSync(dirname(dbPath), { recursive: true })
      client = createClient({ url: `file:${dbPath}` })
    }
    return client
  }

  async function init() {
    if (initialized) return
    const connection = await db()
    await connection.execute('PRAGMA journal_mode = WAL')
    await connection.execute('PRAGMA busy_timeout = 5000')
    await connection.execute('PRAGMA foreign_keys = ON')
    await connection.executeMultiple(readFileSync(SCHEMA_PATH, 'utf8'))
    initialized = true
  }

  async function close() {
    if (client) {
      client.close()
      client = null
    }
    initialized = false
  }

  async function query(sql, args = []) {
    const connection = await db()
    return connection.execute({ sql, args })
  }

  async function createPlayer(rawProfile) {
    await init()
    const profile = normalizeProfile(rawProfile)
    const id = `p_${randomBytes(6).toString('hex')}`
    const token = `ns_${randomBytes(24).toString('hex')}`
    const now = new Date().toISOString()
    await query(
      `INSERT INTO players (
        id, token_hash, name, age_group, education, occupation, focus_goal,
        public_ranking, calibrated, overall_pbs, daily_streak, sessions_count,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, ?, ?)`,
      [
        id,
        hashToken(token),
        profile.name,
        profile.ageGroup,
        profile.education,
        profile.occupation,
        profile.focusGoal,
        profile.publicRanking ? 1 : 0,
        profile.calibrated ? 1 : 0,
        now,
        now,
      ],
    )
    return { id, token, profile }
  }

  async function getPlayerByToken(token) {
    if (!token) return null
    await init()
    const result = await query('SELECT * FROM players WHERE token_hash = ?', [hashToken(token)])
    return result.rows[0] ? rowToPlayer(result.rows[0]) : null
  }

  async function getPlayerState(playerId) {
    await init()
    const result = await query('SELECT * FROM players WHERE id = ?', [playerId])
    const row = result.rows[0]
    if (!row) return null
    const ratings = await query(
      'SELECT * FROM game_ratings WHERE player_id = ? ORDER BY puzzle_id',
      [playerId],
    )
    const gameRatings = {}
    for (const ratingRow of ratings.rows) {
      gameRatings[ratingRow.puzzle_id] = rowToGameRating(ratingRow)
    }
    return { ...rowToPlayer(row), gameRatings }
  }

  async function saveSnapshot(playerId, snapshot) {
    await init()
    const { profile } = snapshot
    const update = await query(
      `UPDATE players SET
        name = ?, age_group = ?, education = ?, occupation = ?, focus_goal = ?,
        public_ranking = ?, calibrated = ?, overall_pbs = ?, daily_streak = ?,
        sessions_count = ?, updated_at = ?
       WHERE id = ?`,
      [
        profile.name,
        profile.ageGroup,
        profile.education,
        profile.occupation,
        profile.focusGoal,
        profile.publicRanking ? 1 : 0,
        profile.calibrated ? 1 : 0,
        snapshot.overallPbs,
        snapshot.dailyStreak,
        snapshot.sessionsCount,
        snapshot.updatedAt,
        playerId,
      ],
    )
    if (update.rowsAffected === 0) throw new Error(`jogador não encontrado: ${playerId}`)
    await query('DELETE FROM game_ratings WHERE player_id = ?', [playerId])
    for (const rating of snapshot.gameRatings) {
      await query(
        `INSERT INTO game_ratings (
          player_id, puzzle_id, pbs, best_pbs, adaptive_level, games_played, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          playerId,
          rating.puzzleId,
          rating.pbs,
          rating.bestPbs,
          rating.adaptiveLevel,
          rating.gamesPlayed,
          rating.updatedAt,
        ],
      )
    }
    for (const session of snapshot.sessions) {
      const { result } = session
      await query(
        `INSERT OR IGNORE INTO sessions (
          id, player_id, puzzle_id, category, difficulty, score, session_pbs,
          accuracy, time_spent, adaptive_level_end, played_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          session.id,
          playerId,
          result.puzzleId,
          result.category,
          result.difficulty,
          result.score,
          result.sessionPbs,
          result.accuracy,
          result.timeSpent,
          result.adaptiveLevelEnd,
          session.playedAt,
          session.createdAt,
        ],
      )
    }
  }

  function ageFilter(ageGroup, alias = '') {
    if (!ageGroup) return { sql: '', args: [] }
    const prefix = alias ? `${alias}.` : ''
    return { sql: ` AND ${prefix}age_group = ?`, args: [ageGroup] }
  }

  async function overallEntries(ageGroup, limit) {
    const filter = ageFilter(ageGroup)
    const result = await query(
      `SELECT id, name, age_group, overall_pbs AS pbs, sessions_count AS games_played, updated_at
       FROM players
       WHERE public_ranking = 1 AND sessions_count > 0${filter.sql}
       ORDER BY overall_pbs DESC, sessions_count DESC, id ASC
       LIMIT ?`,
      [...filter.args, limit],
    )
    return result.rows.map((row, index) => rowToEntry(row, index + 1))
  }

  async function overallTotal(ageGroup) {
    const filter = ageFilter(ageGroup)
    const result = await query(
      `SELECT COUNT(*) AS total FROM players
       WHERE public_ranking = 1 AND sessions_count > 0${filter.sql}`,
      filter.args,
    )
    return toNumber(result.rows[0]?.total)
  }

  async function overallMe(playerId, ageGroup) {
    const filter = ageFilter(ageGroup)
    const result = await query(
      `SELECT id, name, age_group, overall_pbs AS pbs, sessions_count AS games_played, updated_at
       FROM players
       WHERE id = ? AND public_ranking = 1 AND sessions_count > 0${filter.sql}`,
      [playerId, ...filter.args],
    )
    const row = result.rows[0]
    if (!row) return null
    const ahead = await query(
      `SELECT COUNT(*) AS ahead FROM players
       WHERE public_ranking = 1 AND sessions_count > 0${filter.sql}
         AND (
           overall_pbs > ?
           OR (overall_pbs = ? AND sessions_count > ?)
           OR (overall_pbs = ? AND sessions_count = ? AND id < ?)
         )`,
      [...filter.args, row.pbs, row.pbs, row.games_played, row.pbs, row.games_played, row.id],
    )
    return rowToEntry(row, toNumber(ahead.rows[0]?.ahead) + 1)
  }

  async function gameEntries(puzzleId, ageGroup, limit) {
    const filter = ageFilter(ageGroup, 'p')
    const result = await query(
      `SELECT p.id, p.name, p.age_group, g.pbs AS pbs, g.games_played AS games_played, g.updated_at AS updated_at
       FROM game_ratings g
       JOIN players p ON p.id = g.player_id
       WHERE g.puzzle_id = ? AND g.games_played > 0 AND p.public_ranking = 1${filter.sql}
       ORDER BY g.pbs DESC, g.best_pbs DESC, g.games_played DESC, p.id ASC
       LIMIT ?`,
      [puzzleId, ...filter.args, limit],
    )
    return result.rows.map((row, index) => rowToEntry(row, index + 1))
  }

  async function gameTotal(puzzleId, ageGroup) {
    const filter = ageFilter(ageGroup, 'p')
    const result = await query(
      `SELECT COUNT(*) AS total
       FROM game_ratings g
       JOIN players p ON p.id = g.player_id
       WHERE g.puzzle_id = ? AND g.games_played > 0 AND p.public_ranking = 1${filter.sql}`,
      [puzzleId, ...filter.args],
    )
    return toNumber(result.rows[0]?.total)
  }

  async function gameMe(playerId, puzzleId, ageGroup) {
    const filter = ageFilter(ageGroup, 'p')
    const result = await query(
      `SELECT p.id, p.name, p.age_group, g.pbs AS pbs, g.games_played AS games_played, g.updated_at AS updated_at,
              g.best_pbs AS best_pbs
       FROM game_ratings g
       JOIN players p ON p.id = g.player_id
       WHERE g.player_id = ? AND g.puzzle_id = ? AND g.games_played > 0 AND p.public_ranking = 1${filter.sql}`,
      [playerId, puzzleId, ...filter.args],
    )
    const row = result.rows[0]
    if (!row) return null
    const ahead = await query(
      `SELECT COUNT(*) AS ahead
       FROM game_ratings g
       JOIN players p ON p.id = g.player_id
       WHERE g.puzzle_id = ? AND g.games_played > 0 AND p.public_ranking = 1${filter.sql}
         AND (
           g.pbs > ?
           OR (g.pbs = ? AND g.best_pbs > ?)
           OR (g.pbs = ? AND g.best_pbs = ? AND g.games_played > ?)
           OR (g.pbs = ? AND g.best_pbs = ? AND g.games_played = ? AND p.id < ?)
         )`,
      [
        puzzleId,
        ...filter.args,
        row.pbs,
        row.pbs,
        row.best_pbs,
        row.pbs,
        row.best_pbs,
        row.games_played,
        row.pbs,
        row.best_pbs,
        row.games_played,
        row.id,
      ],
    )
    return rowToEntry(row, toNumber(ahead.rows[0]?.ahead) + 1)
  }

  async function getRankings({ board = 'overall', ageGroup = null, limit = 25, playerId = null }) {
    await init()
    const isOverall = board === 'overall'
    const entries = isOverall
      ? await overallEntries(ageGroup, limit)
      : await gameEntries(board, ageGroup, limit)
    const total = isOverall ? await overallTotal(ageGroup) : await gameTotal(board, ageGroup)
    let me = null
    if (playerId) {
      me = isOverall ? await overallMe(playerId, ageGroup) : await gameMe(playerId, board, ageGroup)
    }
    return { board, ageGroup: ageGroup ?? null, limit, total, entries, me }
  }

  return {
    databasePath: dbPath,
    init,
    close,
    createPlayer,
    getPlayerByToken,
    getPlayerState,
    saveSnapshot,
    getRankings,
  }
}
