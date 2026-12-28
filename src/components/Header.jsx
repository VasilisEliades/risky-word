import logoMark from '../assets/logo.svg?no-inline'

/** Top bar: wordmark on the left, streak + help/stats/settings icons on the right. */
function Header({ streak, onHelpClick, onStatsClick, onSettingsClick }) {
  return (
    <header className="header">
      <div className="header__brand">
        <img className="header__mark" src={logoMark} alt="" width="28" height="28" />
        <h1 className="header__title">Risky Word</h1>
      </div>

      <div className="header__actions">
        <span className="header__streak" title="Current streak">
          <span className="header__streak-flame" aria-hidden="true">
            🔥
          </span>
          <span className="header__streak-count">{streak}</span>
        </span>

        <button
          type="button"
          className="header__icon-btn"
          onClick={onHelpClick}
          aria-label="How to play"
          title="How to play"
        >
          ❓
        </button>

        <button
          type="button"
          className="header__icon-btn"
          onClick={onStatsClick}
          aria-label="Statistics"
          title="Statistics"
        >
          📊
        </button>

        <button
          type="button"
          className="header__icon-btn"
          onClick={onSettingsClick}
          aria-label="Settings"
          title="Settings"
        >
          ⚙️
        </button>
      </div>
    </header>
  )
}

export default Header
