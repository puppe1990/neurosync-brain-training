import { randomBytes } from 'node:crypto'
import { DUEL_GAME_IDS } from './duelGames.js'

export { DUEL_GAME_IDS }
export const DUEL_DURATION_SECONDS = 60
export const DUEL_ROOM_TTL_MS = 2 * 60 * 60 * 1000
export const DUEL_COUNTDOWN_MS = 3000
export const DUEL_CODE_LENGTH = 6

// No 0/O/1/I so the code can be read aloud or typed without confusion.
const DUEL_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const DUEL_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{6}$/

export function generateDuelCode(bytes = randomBytes(DUEL_CODE_LENGTH)) {
  let code = ''
  for (let index = 0; index < DUEL_CODE_LENGTH; index++) {
    code += DUEL_CODE_ALPHABET[bytes[index] % DUEL_CODE_ALPHABET.length]
  }
  return code
}

export function normalizeDuelCode(raw) {
  const code = String(raw ?? '')
    .trim()
    .toUpperCase()
  return DUEL_CODE_PATTERN.test(code) ? code : null
}

function compareNumber(a, b) {
  return a - b
}

/**
 * Head-to-head ranking: higher session PBS wins; ties fall back to accuracy,
 * then raw score, then faster time. Identical results are a draw.
 */
export function determineDuelWinner(hostPlayerId, hostResult, guestPlayerId, guestResult) {
  const checks = [
    compareNumber(guestResult.sessionPbs, hostResult.sessionPbs),
    compareNumber(guestResult.accuracy, hostResult.accuracy),
    compareNumber(guestResult.score, hostResult.score),
    compareNumber(hostResult.timeSpentMs, guestResult.timeSpentMs),
  ]
  const decisive = checks.find((value) => value !== 0)
  if (decisive === undefined) return { winnerPlayerId: null, isDraw: true }
  return { winnerPlayerId: decisive > 0 ? guestPlayerId : hostPlayerId, isDraw: false }
}
