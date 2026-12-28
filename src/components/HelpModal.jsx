/** How-to-play modal: explains the rules and the tile colour coding with example tiles. */
function HelpModal({ open, onClose, maxGuesses }) {
  if (!open) return null

  return (
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="modal__close" onClick={onClose} aria-label="Close">
          ×
        </button>

        <h2 id="help-modal-title" className="modal__title">
          How to Play
        </h2>

        <p className="help-intro">
          Guess the London Market Insurance term in {maxGuesses} tries — longer terms get more
          tries. Each guess must be the correct length — after you submit one, the tile colours
          show how close you were.
        </p>

        <div className="help-examples">
          <div className="help-example">
            <span className="help-example__tile help-example__tile--correct">C</span>
            <span className="help-example__text">
              <strong>Correct letter, correct spot.</strong>
            </span>
          </div>
          <div className="help-example">
            <span className="help-example__tile help-example__tile--present">A</span>
            <span className="help-example__text">
              <strong>Correct letter, wrong spot.</strong>
            </span>
          </div>
          <div className="help-example">
            <span className="help-example__tile help-example__tile--absent">X</span>
            <span className="help-example__text">
              <strong>Letter is not in the word.</strong>
            </span>
          </div>
        </div>

        <p className="help-intro">
          Stuck? The 💡 Hint button below the board offers three tiers of help, one at a time: a
          masked clue, then two revealed letters. Any hints you use show up as 💡 in your shared
          result.
        </p>

        <p className="modal__next">A new term is released every day — good luck.</p>
      </div>
    </div>
  )
}

export default HelpModal
