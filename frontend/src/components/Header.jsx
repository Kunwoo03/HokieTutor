export default function Header({ currentStep, onGoToStep, onSync, onOpenImport }) {
  return (
    <header className="app-header">
      <div className="header-content">
        <div className="brand-row">
          <div className="logo-mark">VT</div>
          <div className="brand-text">
            <h1 className="app-title">
              HokieTutor <span className="badge badge-accent">Web Application</span>
            </h1>
            <p className="app-subtitle">
              Intelligent Tutoring &amp; Study Plan Scheduler for Virginia Tech
            </p>
          </div>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn btn-sm btn-outline-light"
            id="btn-import-canvas-json"
            title="Import Canvas data JSON exported by the Chrome extension"
            onClick={onOpenImport}
          >
            📂 Import Extension Data
          </button>
          <button
            type="button"
            className="btn btn-sm btn-orange"
            id="btn-sync-extension"
            title="Simulate live sync from Canvas extension"
            onClick={onSync}
          >
            ⚡ Sync with Canvas
          </button>
        </div>
      </div>

      <nav className="step-indicator" aria-label="Setup Navigation Steps">
        <button
          type="button"
          className={`step-btn ${currentStep === 1 ? "active" : ""}`}
          id="step-nav-1"
          data-step="1"
          onClick={() => onGoToStep(1)}
        >
          <span className="step-num">1</span>
          <span className="step-label">Course Goals</span>
        </button>
        <div className="step-divider" />
        <button
          type="button"
          className={`step-btn ${currentStep === 2 ? "active" : ""}`}
          id="step-nav-2"
          data-step="2"
          onClick={() => onGoToStep(2)}
        >
          <span className="step-num">2</span>
          <span className="step-label">Weekly Availability</span>
        </button>
        <div className="step-divider" />
        <button
          type="button"
          className={`step-btn ${currentStep === 3 ? "active" : ""}`}
          id="step-nav-3"
          data-step="3"
          onClick={() => onGoToStep(3)}
        >
          <span className="step-num">3</span>
          <span className="step-label">AI Study Schedule</span>
        </button>
      </nav>
    </header>
  );
}