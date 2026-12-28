import { useState } from 'react'
import { MAX_GUESSES_CAP, shareResult } from '../gameLogic'

/**
 * Stats modal: doubles as the end-of-game result screen (opened
 * automatically on win/loss) and the anytime "view my stats" screen
 * (opened from the header icon). The answer/definition reveal and share
 * box only appear once today's game is actually finished, so opening
 * it mid-game never spoils the word.
 */
function StatsModal({ open, onClose, status, guesses, wordEntry, stats, maxGuesses, hintsUsed }) {
  const [copyState, setCopyState] = useState('idle') // idle | copied | error

  if (!open) return null

  const finished = status === 'won' || status === 'lost'
  const won = status === 'won'
  const winPct = stats.gamesPlayed > 0 ? Math.round((stats.gamesWon / stats.gamesPlayed) * 100) : 0
  const maxCount = Math.max(1, ...Object.values(stats.guessDistribution))
  const shareText = finished ? shareResult({ guesses, answer: wordEntry.word, won, hintsUsed }) : ''

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(shareText)
      setCopyState('copied')
      setTimeout(() => setCopyState('idle'), 2000)
    } catch {
      setCopyState('error')
    }
  }

  return (
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="stats-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="modal__close" onClick={onClose} aria-label="Close">
          ×
        </button>

        {finished ? (
          <>
            <p className="modal__eyebrow">{won ? 'Risk placed' : 'Risk declined'}</p>
            <h2 id="stats-modal-title" className="modal__title">
              {won ? 'You got it!' : 'Out of guesses'}
            </h2>
            {won ? (
              <p className="modal__lede">
                Solved in <strong>{guesses.length}</strong> of {maxGuesses} guesses.
              </p>
            ) : (
              <p className="modal__lede">The answer was:</p>
            )}
            <div className="modal__answer">
              <span className="modal__answer-word">{wordEntry.word}</span>
              <span className="modal__answer-def">{wordEntry.definition}</span>
            </div>
          </>
        ) : (
          <h2 id="stats-modal-title" className="modal__title">
            Statistics
          </h2>
        )}

        <div className="stats-grid">
          <div className="stats-grid__box">
            <span className="stats-grid__value">{stats.gamesPlayed}</span>
            <span className="stats-grid__label">Played</span>
          </div>
          <div className="stats-grid__box">
            <span className="stats-grid__value">{winPct}</span>
            <span className="stats-grid__label">Win %</span>
          </div>
          <div className="stats-grid__box">
            <span className="stats-grid__value">{stats.currentStreak}</span>
            <span className="stats-grid__label">Current Streak</span>
          </div>
          <div className="stats-grid__box">
            <span className="stats-grid__value">{stats.maxStreak}</span>
            <span className="stats-grid__label">Max Streak</span>
          </div>
          <div className="stats-grid__box">
            <span className="stats-grid__value">{stats.gamesWonWithoutHints}</span>
            <span className="stats-grid__label">No-hint Wins</span>
          </div>
        </div>

        <div className="dist-chart">
          <p className="dist-chart__title">Guess Distribution</p>
          {Array.from({ length: MAX_GUESSES_CAP }, (_, i) => i + 1).map((n) => {
            const count = stats.guessDistribution[n] ?? 0
            const isCurrent = won && guesses.length === n
            const widthPct = count > 0 ? Math.max((count / maxCount) * 100, 8) : 4
            return (
              <div className="dist-chart__row" key={n}>
                <span className="dist-chart__label">{n}</span>
                <div className="dist-chart__track">
                  <div
                    className={`dist-chart__bar${isCurrent ? ' dist-chart__bar--current' : ''}`}
                    style={{ width: `${widthPct}%` }}
                  >
                    <span className="dist-chart__count">{count}</span>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {finished ? (
          <>
            <label className="share-box">
              <span className="share-box__label">Your result — copy and paste it anywhere</span>
              <textarea
                className="share-box__text"
                value={shareText}
                readOnly
                rows={shareText.split('\n').length}
                onFocus={(e) => e.target.select()}
              />
            </label>
            <button type="button" className="modal__share" onClick={handleCopy}>
              <span aria-hidden="true">📋</span> {copyState === 'copied' ? 'Copied!' : 'Copy result'}
            </button>
            {copyState === 'error' && (
              <p className="modal__copy-note modal__copy-note--error">
                Couldn’t copy automatically — tap the box above, select all, and copy it manually.
              </p>
            )}
            <p className="modal__next">Come back tomorrow for the next risk.</p>
          </>
        ) : (
          <p className="modal__next">Finish today’s word to share your result.</p>
        )}
      </div>
    </div>
  )
}

export default StatsModal
