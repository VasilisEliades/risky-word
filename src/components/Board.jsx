import Tile from './Tile'
import { evaluateGuess } from '../gameLogic'

const TILE_FLIP_STAGGER_MS = 220
const LONG_WORD_THRESHOLD = 8
const VERY_LONG_WORD_THRESHOLD = 10

/**
 * The guess grid. `wordLength` rows are sized responsively via the
 * --tile-w custom property so 5-letter and 13-letter answers both fit
 * comfortably on mobile widths without horizontal scrolling. Words longer
 * than LONG_WORD_THRESHOLD get a smaller gap and a lower minimum tile size;
 * words longer than VERY_LONG_WORD_THRESHOLD (11+ letters) shrink further
 * still, since even the LONG_WORD_THRESHOLD floor can overflow a 13-wide
 * row on the narrowest phone screens (~320px).
 *
 * `lockedPositions` ({ [column]: letter }) are hint-revealed letters: they
 * show on every not-yet-submitted row (the active one and any still ahead)
 * in a distinct "locked" style, since the player never has to type them.
 */
function Board({
  wordLength,
  maxGuesses,
  guesses,
  currentGuess,
  answer,
  animatingRow,
  shakeRow,
  activeRow,
  lockedPositions = {},
}) {
  const isLong = wordLength > LONG_WORD_THRESHOLD
  const isVeryLong = wordLength > VERY_LONG_WORD_THRESHOLD
  const gap = isVeryLong ? 3 : isLong ? 4 : 6
  const minTile = isVeryLong ? 16 : isLong ? 20 : 26
  const maxTile = isLong ? 46 : 58
  // 32px accounts for .app__main's horizontal padding (16px each side).
  const availableWidth = `(100vw - 32px - ${(wordLength - 1) * gap}px)`

  const boardStyle = {
    '--word-length': wordLength,
    '--tile-gap': `${gap}px`,
    '--tile-w': `clamp(${minTile}px, calc(${availableWidth} / ${wordLength}), ${maxTile}px)`,
  }

  const rows = Array.from({ length: maxGuesses }, (_, r) => {
    if (r < guesses.length) {
      const guess = guesses[r]
      return { letters: guess.split(''), statuses: evaluateGuess(guess, answer) }
    }

    // Active row (currentGuess already has locked letters interleaved by
    // the caller) or a future, untouched row — either way, overlay the
    // locked hint letters at their fixed columns.
    const base = r === guesses.length ? currentGuess : []
    const letters = []
    const statuses = []
    for (let c = 0; c < wordLength; c++) {
      if (lockedPositions[c]) {
        letters.push(lockedPositions[c])
        statuses.push('locked')
      } else {
        letters.push(base[c] ?? '')
        statuses.push('empty')
      }
    }
    return { letters, statuses }
  })

  return (
    <div className="board" style={boardStyle}>
      {rows.map((row, r) => (
        <div
          key={r}
          className={[
            'board-row',
            shakeRow === r && 'board-row--shake',
            activeRow === r && 'board-row--active',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {Array.from({ length: wordLength }, (_, c) => {
            const letter = row.letters[c] ?? ''
            const status = row.statuses[c] ?? 'empty'
            return (
              <Tile
                key={c}
                letter={letter}
                status={status}
                animate={animatingRow === r}
                delay={c * TILE_FLIP_STAGGER_MS}
              />
            )
          })}
        </div>
      ))}
    </div>
  )
}

export default Board
