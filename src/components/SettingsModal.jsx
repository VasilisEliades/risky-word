/** Settings modal: currently just the high-contrast mode toggle. */
function SettingsModal({ open, onClose, highContrast, onToggleHighContrast }) {
  if (!open) return null

  return (
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="modal__close" onClick={onClose} aria-label="Close">
          ×
        </button>

        <h2 id="settings-modal-title" className="modal__title">
          Settings
        </h2>

        <div className="settings-row">
          <div>
            <p className="settings-row__label">High contrast mode</p>
            <p className="settings-row__desc">
              Uses orange and blue instead of teal and amber for colour-blind accessibility.
            </p>
          </div>
          <label className="toggle">
            <input
              type="checkbox"
              className="toggle__input"
              checked={highContrast}
              onChange={(e) => onToggleHighContrast(e.target.checked)}
            />
            <span className="toggle__track" aria-hidden="true" />
          </label>
        </div>
      </div>
    </div>
  )
}

export default SettingsModal
