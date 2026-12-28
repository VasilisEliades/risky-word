import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Header from './components/Header'
import Board from './components/Board'
import Keyboard from './components/Keyboard'
import HintButton from './components/HintButton'
import StatsModal from './components/StatsModal'
import HelpModal from './components/HelpModal'
import SettingsModal from './components/SettingsModal'
import {
  dateKey,
  getDailyWord,
  getMaxGuesses,
  getKeyboardStatuses,
  getCorrectPositions,
  assembleGuess,
  maskDefinition,
  loadDailyState,
  saveDailyState,
  loadStats,
  recordGameResult,
  fetchDailyPlayerCount,
  incrementDailyPlayerCount,
} from './gameLogic'
import './App.css'

const TILE_FLIP_STAGGER_MS = 220
const TILE_FLIP_DURATION_MS = 500
const SHAKE_DURATION_MS = 400
const TOAST_DURATION_MS = 1500
const HAS_SEEN_HELP_KEY = 'riskyword:hasSeenHelp'
const HIGH_CONTRAST_KEY = 'riskyword:highContrast'
const MAX_HINTS = 3

function App() {
  const today = useMemo(() => dateKey(), [])
  const wordEntry = useMemo(() => getDailyWord(), [])
  const wordLength = wordEntry.word.length
  const maxGuesses = useMemo(() => getMaxGuesses(wordLength), [wordLength])

  const initial = useMemo(() => loadDailyState(today), [today])

  const [guesses, setGuesses] = useState(initial?.guesses ?? [])
  const [typedGuess, setTypedGuess] = useState('')
  const [gameStatus, setGameStatus] = useState(initial?.status ?? 'playing')
  const [hintsUsed, setHintsUsed] = useState(initial?.hintsUsed ?? 0)
  const [hintPositions, setHintPositions] = useState(initial?.hintPositions ?? [])
  const [animatingRow, setAnimatingRow] = useState(null)
  const [isRevealing, setIsRevealing] = useState(false)
  const [shakeRow, setShakeRow] = useState(null)
  const [toast, setToast] = useState(null)
  const [statsModalOpen, setStatsModalOpen] = useState(initial?.status && initial.status !== 'playing')
  const [helpModalOpen, setHelpModalOpen] = useState(false)
  const [settingsModalOpen, setSettingsModalOpen] = useState(false)
  const [highContrast, setHighContrast] = useState(
    () => localStorage.getItem(HIGH_CONTRAST_KEY) === 'true',
  )
  const [stats, setStats] = useState(() => loadStats())
  const [playerCount, setPlayerCount] = useState(null)

  const toastTimer = useRef(null)
  const shakeTimer = useRef(null)

  const showToast = useCallback((message) => {
    setToast(message)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), TOAST_DURATION_MS)
  }, [])

  const triggerShake = useCallback((rowIndex) => {
    setShakeRow(rowIndex)
    clearTimeout(shakeTimer.current)
    shakeTimer.current = setTimeout(() => setShakeRow(null), SHAKE_DURATION_MS)
  }, [])

  // If the page is reloaded after today's game already finished, make sure
  // it's reflected in lifetime stats (recordGameResult is idempotent per
  // day, so this is a no-op if it was already recorded).
  useEffect(() => {
    if (initial?.status && initial.status !== 'playing') {
      setStats(
        recordGameResult(
          initial.status === 'won',
          initial.guesses.length,
          initial.hintsUsed ?? 0,
          today,
        ),
      )
    }

    try {
      if (!localStorage.getItem(HAS_SEEN_HELP_KEY)) {
        setHelpModalOpen(true)
        localStorage.setItem(HAS_SEEN_HELP_KEY, 'true')
      }
    } catch {
      // localStorage unavailable — just skip the auto-show
    }

    return () => {
      clearTimeout(toastTimer.current)
      clearTimeout(shakeTimer.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    fetchDailyPlayerCount(today).then((count) => {
      if (count != null) setPlayerCount(count)
    })
  }, [today])

  const handleToggleHighContrast = useCallback((value) => {
    setHighContrast(value)
    try {
      localStorage.setItem(HIGH_CONTRAST_KEY, value ? 'true' : 'false')
    } catch {
      // ignore
    }
  }, [])

  // { [column]: letter } for every position a hint has revealed — shown
  // locked/pre-filled on the board and skipped entirely when typing.
  const lockedPositions = useMemo(() => {
    const map = {}
    for (const pos of hintPositions) map[pos] = wordEntry.word[pos]
    return map
  }, [hintPositions, wordEntry.word])

  const editableLength = wordLength - hintPositions.length
  const assembledGuess = useMemo(
    () => assembleGuess(typedGuess, lockedPositions, wordLength),
    [typedGuess, lockedPositions, wordLength],
  )

  const submitGuess = useCallback(() => {
    if (gameStatus !== 'playing' || isRevealing) return

    if (typedGuess.length < editableLength) {
      triggerShake(guesses.length)
      showToast('Not enough letters')
      return
    }

    const fullGuess = assembleGuess(typedGuess, lockedPositions, wordLength).join('')

    if (guesses.includes(fullGuess)) {
      triggerShake(guesses.length)
      showToast('Already guessed')
      return
    }

    const newGuesses = [...guesses, fullGuess]
    const rowIndex = newGuesses.length - 1
    const won = fullGuess === wordEntry.word
    const lost = !won && newGuesses.length >= maxGuesses

    setGuesses(newGuesses)
    setAnimatingRow(rowIndex)
    setIsRevealing(true)

    const revealMs = (wordLength - 1) * TILE_FLIP_STAGGER_MS + TILE_FLIP_DURATION_MS

    setTimeout(() => {
      setAnimatingRow(null)
      setIsRevealing(false)

      const status = won ? 'won' : lost ? 'lost' : 'playing'
      saveDailyState({ guesses: newGuesses, status, hintsUsed, hintPositions }, today)
      setTypedGuess('')

      if (won || lost) {
        setStats(recordGameResult(won, newGuesses.length, hintsUsed, today))
        setGameStatus(status)
        setStatsModalOpen(true)
        incrementDailyPlayerCount(today).then((count) => {
          if (count != null) setPlayerCount(count)
        })
      }
    }, revealMs)
  }, [
    typedGuess,
    editableLength,
    gameStatus,
    guesses,
    isRevealing,
    showToast,
    today,
    triggerShake,
    wordEntry.word,
    wordLength,
    lockedPositions,
    maxGuesses,
    hintsUsed,
    hintPositions,
  ])

  const handleKey = useCallback(
    (key) => {
      if (gameStatus !== 'playing' || isRevealing) return

      if (key === 'ENTER') {
        submitGuess()
      } else if (key === 'BACKSPACE') {
        setTypedGuess((t) => t.slice(0, -1))
      } else if (/^[A-Z]$/.test(key)) {
        setTypedGuess((t) => (t.length < editableLength ? t + key : t))
      }
    },
    [gameStatus, isRevealing, submitGuess, editableLength],
  )

  const handleUseHint = useCallback(() => {
    if (gameStatus !== 'playing' || isRevealing || hintsUsed >= MAX_HINTS) return

    const nextTier = hintsUsed + 1
    let nextPositions = hintPositions
    const correct = getCorrectPositions(guesses, wordEntry.word)

    if (nextTier === 2) {
      // Reveal the first letter — but if the player already guessed it
      // correctly, that would waste the hint on nothing new, so fall back
      // to the lowest-indexed letter they haven't already nailed.
      const taken = new Set([...hintPositions, ...correct])
      let pos = 0
      while (taken.has(pos) && pos < wordLength) pos++
      if (pos < wordLength) nextPositions = [...hintPositions, pos]
    } else if (nextTier === 3) {
      const taken = new Set([...hintPositions, ...correct])
      const pool = []
      for (let i = 0; i < wordLength; i++) {
        if (!taken.has(i)) pool.push(i)
      }
      if (pool.length > 0) {
        const pick = pool[Math.floor(Math.random() * pool.length)]
        nextPositions = [...hintPositions, pick]
      }
    }

    setHintsUsed(nextTier)
    setHintPositions(nextPositions)
    // Using a hint changes which columns are locked, which would otherwise
    // silently shift whatever the player has already typed this row — so
    // the in-progress (unsubmitted) typing is cleared for predictability.
    setTypedGuess('')
    saveDailyState(
      { guesses, status: gameStatus, hintsUsed: nextTier, hintPositions: nextPositions },
      today,
    )
  }, [gameStatus, isRevealing, hintsUsed, hintPositions, guesses, wordEntry.word, wordLength, today])

  const anyModalOpen = statsModalOpen || helpModalOpen || settingsModalOpen

  useEffect(() => {
    if (anyModalOpen) return

    function onKeyDown(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const key = e.key === 'Enter' ? 'ENTER' : e.key === 'Backspace' ? 'BACKSPACE' : e.key.toUpperCase()
      if (key === 'ENTER' || key === 'BACKSPACE' || /^[A-Z]$/.test(key)) {
        e.preventDefault()
        handleKey(key)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleKey, anyModalOpen])

  const keyboardStatuses = useMemo(
    () => getKeyboardStatuses(guesses, wordEntry.word),
    [guesses, wordEntry.word],
  )

  const finished = gameStatus !== 'playing'
  const activeRow = gameStatus === 'playing' ? guesses.length : -1

  return (
    <div className={`app${highContrast ? ' high-contrast' : ''}`}>
      <Header
        streak={stats.currentStreak}
        onHelpClick={() => setHelpModalOpen(true)}
        onStatsClick={() => setStatsModalOpen(true)}
        onSettingsClick={() => setSettingsModalOpen(true)}
      />

      <main className="app__main">
        {guesses.length === 0 && (
          <p className="word-length-hint">{Array(wordLength).fill('_').join(' ')}</p>
        )}

        {hintsUsed >= 1 && (
          <div className="clue-card">
            <p className="clue-card__label">💡 Clue</p>
            <p className="clue-card__text">{maskDefinition(wordEntry.definition, wordEntry.word)}</p>
          </div>
        )}

        <Board
          wordLength={wordLength}
          maxGuesses={maxGuesses}
          guesses={guesses}
          currentGuess={assembledGuess}
          answer={wordEntry.word}
          animatingRow={animatingRow}
          shakeRow={shakeRow}
          activeRow={activeRow}
          lockedPositions={lockedPositions}
        />

        <HintButton hintsUsed={hintsUsed} onUseHint={handleUseHint} disabled={finished || isRevealing} />

        {toast && <div className="toast">{toast}</div>}

        {playerCount != null && (
          <p className="player-count">{playerCount.toLocaleString()} people have played today's word</p>
        )}

        {finished && !statsModalOpen && (
          <button type="button" className="app__result-btn" onClick={() => setStatsModalOpen(true)}>
            View result
          </button>
        )}

        <Keyboard statuses={keyboardStatuses} onKey={handleKey} disabled={finished || isRevealing} />
      </main>

      <StatsModal
        open={statsModalOpen}
        onClose={() => setStatsModalOpen(false)}
        status={gameStatus}
        guesses={guesses}
        wordEntry={wordEntry}
        stats={stats}
        maxGuesses={maxGuesses}
        hintsUsed={hintsUsed}
      />

      <HelpModal
        open={helpModalOpen}
        onClose={() => setHelpModalOpen(false)}
        maxGuesses={maxGuesses}
      />

      <SettingsModal
        open={settingsModalOpen}
        onClose={() => setSettingsModalOpen(false)}
        highContrast={highContrast}
        onToggleHighContrast={handleToggleHighContrast}
      />
    </div>
  )
}

export default App
