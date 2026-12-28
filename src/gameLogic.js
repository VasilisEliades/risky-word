// Pure game-logic functions for Risky Word, plus small localStorage helpers
// for daily persistence and stats tracking. No backend required — the
// daily word is derived deterministically from the calendar date.
import { WORDS } from './words'

const EPOCH_UTC = Date.UTC(2024, 0, 1) // anchor date for day-numbering

// The highest number of guesses any word length can grant (see
// getMaxGuesses) — used to size the lifetime guess-distribution histogram,
// which must have a fixed bucket range regardless of which day's word
// length produced a given result.
export const MAX_GUESSES_CAP = 8

const STATUS_PRIORITY = { absent: 0, present: 1, correct: 2 }
const SHARE_EMOJI = { correct: '🟩', present: '🟨', absent: '⬜' }

/** yyyy-mm-dd key for the given date, in the browser's local timezone. */
export function dateKey(date = new Date()) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** Number of whole days between the epoch anchor and the given date (UTC-based, DST-safe). */
function daysSinceEpoch(date = new Date()) {
  const utcMidnight = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  return Math.floor((utcMidnight - EPOCH_UTC) / 86400000)
}

/**
 * The word entry ({ word, slot, definition }) assigned to today (or a given
 * date).
 *
 * Each word carries a permanent `slot` number, assigned once when it's
 * added and never reused or renumbered — selection is keyed off that slot,
 * not the word's position in the array. This keeps the scheme append-safe:
 * adding new words (always with the next unused slot number) only ever
 * extends the cycle for dates beyond the current one; it never reshuffles
 * which word a past or in-progress day already showed. If a word is later
 * removed, any date that would have landed on its now-missing slot rolls
 * forward to the next slot that still exists (wrapping around), so a gap
 * never breaks the lookup.
 */
export function getDailyWord(date = new Date(), wordList = WORDS) {
  const slots = [...new Set(wordList.map((entry) => entry.slot))].sort((a, b) => a - b)
  const cycleLength = slots[slots.length - 1] + 1
  const target = ((daysSinceEpoch(date) % cycleLength) + cycleLength) % cycleLength
  const slot = slots.find((s) => s >= target) ?? slots[0]
  return wordList.find((entry) => entry.slot === slot)
}

/** Guess allowance scales with word length: longer terms get more tries. */
export function getMaxGuesses(wordLength) {
  if (wordLength <= 7) return 6
  if (wordLength <= 10) return 7
  return 8
}

/**
 * London Market Insurance word game–style two-pass evaluation, correctly handling repeated letters.
 * `guess` and `answer` must be the same length. Returns an array of
 * 'correct' | 'present' | 'absent', one per letter of `guess`.
 */
export function evaluateGuess(guess, answer) {
  const guessLetters = guess.toUpperCase().split('')
  const answerLetters = answer.toUpperCase().split('')
  const result = new Array(guessLetters.length).fill('absent')
  const answerClaimed = new Array(answerLetters.length).fill(false)

  for (let i = 0; i < guessLetters.length; i++) {
    if (guessLetters[i] === answerLetters[i]) {
      result[i] = 'correct'
      answerClaimed[i] = true
    }
  }

  for (let i = 0; i < guessLetters.length; i++) {
    if (result[i] === 'correct') continue
    const matchIndex = answerLetters.findIndex(
      (letter, j) => !answerClaimed[j] && letter === guessLetters[i],
    )
    if (matchIndex !== -1) {
      result[i] = 'present'
      answerClaimed[matchIndex] = true
    }
  }

  return result
}

/** Best-known status per letter across all submitted guesses, for keyboard colouring. */
export function getKeyboardStatuses(guesses, answer) {
  const statuses = {}
  for (const guess of guesses) {
    const evaluation = evaluateGuess(guess, answer)
    guess.toUpperCase().split('').forEach((letter, i) => {
      const status = evaluation[i]
      if (!statuses[letter] || STATUS_PRIORITY[status] > STATUS_PRIORITY[statuses[letter]]) {
        statuses[letter] = status
      }
    })
  }
  return statuses
}

/** Positions that have come back 'correct' in any guess submitted so far. */
export function getCorrectPositions(guesses, answer) {
  const correct = new Set()
  for (const guess of guesses) {
    evaluateGuess(guess, answer).forEach((status, i) => {
      if (status === 'correct') correct.add(i)
    })
  }
  return correct
}

/**
 * Interleaves the player's typed letters (only the editable slots) with any
 * hint-revealed letters at their fixed positions, producing an array of
 * length `wordLength` — one entry per column, '' where nothing has been
 * typed yet. Callers that need the full guess as a plain string (only valid
 * once every column is filled) should join() the result themselves; joining
 * early would collapse the as-yet-blank columns and shift letters out of
 * place.
 */
export function assembleGuess(typed, lockedPositions, wordLength) {
  const letters = new Array(wordLength).fill(null)
  for (const [pos, letter] of Object.entries(lockedPositions)) {
    letters[Number(pos)] = letter
  }
  let cursor = 0
  for (let i = 0; i < wordLength; i++) {
    if (letters[i] == null) {
      letters[i] = typed[cursor] ?? ''
      cursor++
    }
  }
  return letters
}

/**
 * Masks the Clue hint's text so it can't just hand over the answer: any
 * whole word that exactly matches the target, or shares its first 5
 * letters (catching plurals/derivatives like BROKER/BROKERAGE), is replaced
 * with underscores of the same length.
 */
export function maskDefinition(definition, answer) {
  const answerUpper = answer.toUpperCase()
  const prefix = answerUpper.slice(0, 5)
  return definition.replace(/[A-Za-z]+/g, (word) => {
    const upper = word.toUpperCase()
    const isExactMatch = upper === answerUpper
    const sharesPrefix = upper.length >= 5 && prefix.length >= 5 && upper.slice(0, 5) === prefix
    return isExactMatch || sharesPrefix ? '_'.repeat(word.length) : word
  })
}

function buildEmojiGrid(guesses, answer) {
  return guesses
    .map((guess) => evaluateGuess(guess, answer).map((status) => SHARE_EMOJI[status]).join(''))
    .join('\n')
}

/** Formatted share text: emoji grid plus a short caption, ready to paste anywhere. */
export function shareResult({ guesses, answer, won, hintsUsed = 0, date = new Date() }) {
  const grid = buildEmojiGrid(guesses, answer)
  const maxGuesses = getMaxGuesses(answer.length)
  const scoreLabel = won ? `${guesses.length}/${maxGuesses}` : `X/${maxGuesses}`
  const hintSuffix = hintsUsed > 0 ? ` (used ${hintsUsed} hint${hintsUsed > 1 ? 's' : ''} 💡)` : ''
  const dateLabel = date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
  return [
    `Risky Word 🛡️ — ${answer.length} letters · ${dateLabel}`,
    `Solved in ${scoreLabel} guesses${hintSuffix}`,
    '',
    grid,
    '',
    `Play the London Market Insurance word game 👇`,
    `https://riskyword.com`,
  ].join('\n')
}

// ---------------------------------------------------------------------
// localStorage persistence — daily game state
// ---------------------------------------------------------------------

const STATE_PREFIX = 'riskyword:state:'

/** Load today's in-progress/finished game state, if any was saved. */
export function loadDailyState(key = dateKey()) {
  try {
    const raw = localStorage.getItem(STATE_PREFIX + key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

/**
 * Persist today's game state: { guesses, status, hintsUsed, hintPositions }
 * where status is 'playing' | 'won' | 'lost'. Hints are saved alongside the
 * guesses so a refresh never resets or re-grants them.
 */
export function saveDailyState(state, key = dateKey()) {
  try {
    localStorage.setItem(STATE_PREFIX + key, JSON.stringify(state))
  } catch {
    // localStorage unavailable (private mode, quota, etc.) — fail silently
  }
}

// ---------------------------------------------------------------------
// localStorage persistence — lifetime stats
// ---------------------------------------------------------------------

const STATS_KEY = 'riskyword:stats'

function defaultStats() {
  const guessDistribution = {}
  for (let i = 1; i <= MAX_GUESSES_CAP; i++) guessDistribution[i] = 0

  return {
    currentStreak: 0,
    maxStreak: 0,
    gamesPlayed: 0,
    gamesWon: 0,
    gamesWonWithoutHints: 0,
    guessDistribution,
    lastPlayedDate: null,
  }
}

/** Load lifetime stats, backfilling any fields missing from an older save. */
export function loadStats() {
  const fallback = defaultStats()
  try {
    const raw = localStorage.getItem(STATS_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    return {
      ...fallback,
      ...parsed,
      guessDistribution: { ...fallback.guessDistribution, ...parsed.guessDistribution },
    }
  } catch {
    return fallback
  }
}

function saveStats(stats) {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats))
  } catch {
    // ignore
  }
}

/**
 * Update lifetime stats after today's result. A win increments the current
 * streak (and max streak, if beaten), tallies the guess count used, and —
 * if no hints were used — the no-hint win count; a loss resets the current
 * streak to 0. Idempotent for a given date — calling it twice for the same
 * day does not double-count.
 */
export function recordGameResult(won, guessesTaken, hintsUsed = 0, key = dateKey()) {
  const stats = loadStats()
  if (stats.lastPlayedDate === key) return stats // already recorded today

  stats.gamesPlayed += 1
  if (won) {
    stats.gamesWon += 1
    stats.currentStreak += 1
    stats.maxStreak = Math.max(stats.maxStreak, stats.currentStreak)
    const bucket = Math.min(Math.max(guessesTaken, 1), MAX_GUESSES_CAP)
    stats.guessDistribution[bucket] = (stats.guessDistribution[bucket] ?? 0) + 1
    if (hintsUsed === 0) {
      stats.gamesWonWithoutHints = (stats.gamesWonWithoutHints ?? 0) + 1
    }
  } else {
    stats.currentStreak = 0
  }
  stats.lastPlayedDate = key

  saveStats(stats)
  return stats
}

// ---------------------------------------------------------------------
// Anonymous daily player counter (abacus.jasoncameron.dev — countapi.xyz's
// original host went permanently offline, this is a drop-in replacement
// with the same /get and /hit semantics and response shape)
// ---------------------------------------------------------------------

const COUNTER_BASE = 'https://abacus.jasoncameron.dev'
const COUNTER_NAMESPACE = 'riskyword.com'

/** Read-only fetch of today's play count, for display on page load. Never throws. */
export async function fetchDailyPlayerCount(key = dateKey()) {
  try {
    const res = await fetch(`${COUNTER_BASE}/get/${COUNTER_NAMESPACE}/${key}`)
    if (!res.ok) return null
    const data = await res.json()
    return typeof data.value === 'number' ? data.value : null
  } catch {
    return null
  }
}

const COUNTED_PREFIX = 'riskyword:counted:'

/**
 * Increments today's play count once a game finishes. Never throws.
 * Guards against double-counting the same browser for the same day (e.g. a
 * caller bug, a fast reload, or a retried request) — once this succeeds for
 * a given key, later calls for that key are skipped locally. This can't
 * stop someone from hitting the public counter endpoint directly, outside
 * the app, but it does mean this client never contributes more than one hit
 * per day on its own.
 */
export async function incrementDailyPlayerCount(key = dateKey()) {
  try {
    if (localStorage.getItem(COUNTED_PREFIX + key)) return null

    const res = await fetch(`${COUNTER_BASE}/hit/${COUNTER_NAMESPACE}/${key}`)
    if (!res.ok) return null
    const data = await res.json()
    if (typeof data.value !== 'number') return null

    try {
      localStorage.setItem(COUNTED_PREFIX + key, 'true')
    } catch {
      // ignore — worst case this guard is skipped, not that the hit fails
    }
    return data.value
  } catch {
    return null
  }
}
