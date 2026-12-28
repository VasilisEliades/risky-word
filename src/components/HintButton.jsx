const MAX_HINTS = 3

/** Lightbulb button that escalates through the three hint tiers, one per click. */
function HintButton({ hintsUsed, onUseHint, disabled }) {
  return (
    <button
      type="button"
      className="hint-button"
      onClick={onUseHint}
      disabled={disabled || hintsUsed >= MAX_HINTS}
    >
      <span aria-hidden="true">💡</span> Hint ({hintsUsed}/{MAX_HINTS})
    </button>
  )
}

export default HintButton
