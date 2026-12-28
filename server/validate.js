import {
  AGE_GROUPS,
  BOARDS,
  DEFAULT_PLAYER_NAME,
  DIFFICULTIES,
  EDUCATIONS,
  FOCUS_GOALS,
  OCCUPATIONS,
  PUZZLE_IDS,
} from './constants.js'

export class ValidationError extends Error {
  constructor(message) {
    super(message)
    this.name = 'ValidationError'
    this.status = 400
  }
}

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function clampInteger(value, min, max, fallback = 0) {
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return fallback
  return Math.max(min, Math.min(max, Math.round(numeric)))
}

function clampNumber(value, min, max, fallback = 0) {
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return fallback
  return Math.max(min, Math.min(max, numeric))
}

function stripControlChars(value) {
  let clean = ''
  for (const char of String(value ?? '')) {
    const code = char.charCodeAt(0)
    clean += code < 32 || code === 127 ? ' ' : char
  }
  return clean
}

function cleanText(value, maxLength) {
  return stripControlChars(value).replace(/\s+/g, ' ').trim().slice(0, maxLength)
}

function pickOption(value, options, fallback) {
  return options.includes(value) ? value : fallback
}

export function normalizeProfile(raw) {
  const input = isRecord(raw) ? raw : {}
  const name = cleanText(input.name, 28) || DEFAULT_PLAYER_NAME
  return {
    name,
    ageGroup: pickOption(input.ageGroup, AGE_GROUPS, AGE_GROUPS[1]),
    education: pickOption(input.education, EDUCATIONS, EDUCATIONS[1]),
    occupation: pickOption(input.occupation, OCCUPATIONS, OCCUPATIONS[0]),
    focusGoal: pickOption(input.focusGoal, FOCUS_GOALS, FOCUS_GOALS[3]),
    publicRanking: input.publicRanking !== false,
    calibrated: input.calibrated === true,
  }
}

function normalizeGameRating(puzzleId, raw, now) {
  if (!isRecord(raw)) return null
  const gamesPlayed = clampInteger(raw.gamesPlayed, 0, 1_000_000)
  const pbs = clampInteger(raw.pbs, 0, 1000)
  if (gamesPlayed === 0 && pbs === 0) return null
  return {
    puzzleId,
    pbs,
    bestPbs: Math.max(pbs, clampInteger(raw.bestPbs, 0, 1000)),
    adaptiveLevel: clampInteger(raw.adaptiveLevel, 1, 20, 1),
    gamesPlayed,
    updatedAt: now,
  }
}

function normalizeGameRatings(raw, now) {
  const input = isRecord(raw) ? raw : {}
  return PUZZLE_IDS.map((puzzleId) => normalizeGameRating(puzzleId, input[puzzleId], now)).filter(
    Boolean,
  )
}

function normalizeSessionResult(raw) {
  if (!isRecord(raw)) return null
  return {
    puzzleId: pickOption(raw.puzzleId, PUZZLE_IDS, null),
    category: cleanText(raw.category, 60) || 'Foco',
    difficulty: pickOption(raw.difficulty, DIFFICULTIES, 'ADAPTIVE'),
    score: clampInteger(raw.score, 0, 10_000_000),
    sessionPbs: clampInteger(raw.sessionPbs, 0, 1000),
    accuracy: clampNumber(raw.accuracy, 0, 1),
    timeSpent: clampInteger(raw.timeSpent, 0, 86_400_000),
    adaptiveLevelEnd: clampInteger(raw.adaptiveLevelEnd, 1, 20, 1),
  }
}

function normalizeSession(raw, now) {
  if (!isRecord(raw)) return null
  const id = cleanText(raw.id, 64)
  const playedAt = cleanText(raw.timestamp, 40)
  if (!id || !playedAt || Number.isNaN(Date.parse(playedAt))) return null
  const result = normalizeSessionResult(raw.result)
  if (!result || !result.puzzleId) return null
  return { id, playedAt, result, createdAt: now }
}

export function normalizeSnapshot(raw) {
  if (!isRecord(raw)) throw new ValidationError('corpo da requisição deve ser um objeto JSON')
  const now = new Date().toISOString()
  const sessions = Array.isArray(raw.sessions)
    ? raw.sessions
        .slice(-100)
        .map((entry) => normalizeSession(entry, now))
        .filter(Boolean)
    : []
  return {
    profile: normalizeProfile(raw.profile),
    overallPbs: clampInteger(raw.overallPbs, 0, 1000),
    dailyStreak: clampInteger(raw.dailyStreak, 0, 100_000),
    sessionsCount: clampInteger(raw.sessionsCount, 0, 1_000_000),
    gameRatings: normalizeGameRatings(raw.gameRatings, now),
    sessions,
    updatedAt: now,
  }
}

export function normalizeBoard(raw) {
  const board = typeof raw === 'string' && raw !== '' ? raw : 'overall'
  if (!BOARDS.includes(board)) {
    throw new ValidationError(`board inválido: "${board}" (esperado: ${BOARDS.join(', ')})`)
  }
  return board
}

export function normalizeAgeGroup(raw) {
  if (raw === undefined || raw === null || raw === '' || raw === 'ALL') return null
  if (!AGE_GROUPS.includes(raw)) {
    throw new ValidationError(
      `faixa etária inválida: "${raw}" (esperado: ${AGE_GROUPS.join(', ')} ou ausente)`,
    )
  }
  return raw
}

export function normalizeLimit(raw) {
  if (raw === undefined || raw === null || raw === '') return 25
  return clampInteger(raw, 1, 100, 25)
}

export function normalizePlayerId(raw) {
  const id = cleanText(raw, 64)
  return id || null
}

export function normalizeDuelResult(raw) {
  if (!isRecord(raw)) throw new ValidationError('corpo do resultado deve ser um objeto JSON')
  return {
    score: clampInteger(raw.score, 0, 1_000_000),
    accuracy: clampNumber(raw.accuracy, 0, 1),
    sessionPbs: clampInteger(raw.sessionPbs, 0, 1000),
    timeSpentMs: clampInteger(raw.timeSpentMs, 0, 600_000),
  }
}

export function normalizeDuelProgress(raw) {
  if (!isRecord(raw)) throw new ValidationError('corpo do progresso deve ser um objeto JSON')
  return {
    solved: clampInteger(raw.solved, 0, 10_000),
    mistakes: clampInteger(raw.mistakes, 0, 10_000),
    score: clampInteger(raw.score, 0, 1_000_000),
  }
}
