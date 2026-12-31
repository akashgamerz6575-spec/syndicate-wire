import type { GameStore, HudSnapshot } from '../state/gameStore.ts';

interface HudOverlayProps {
  hud: HudSnapshot;
  store: GameStore;
  onSyncHud: () => void;
}

export function HudOverlay({ hud, store, onSyncHud }: HudOverlayProps) {
  const heatStars = [1, 2, 3, 4, 5];

  return (
    <>
      {/* Top Bar: Left Mission Goal Pill + Right Status/Actions */}
      <header className="hud-topbar">
        <div className="mission-pill">
          <div className="mission-step">{hud.missionStep}</div>
          <div className="mission-target">
            <span
              className="compass-arrow"
              style={{ transform: `rotate(${hud.targetDirectionDeg}deg)` }}
              aria-hidden="true"
            >
              ^
            </span>
            <span>
              {hud.targetLabel} · <strong>{hud.targetDistanceM}m</strong>
            </span>
            {hud.carriedLoot > 0 && (
              <span className="wire-badge" data-testid="loot-readout">
                WIRE {hud.liveWireMultiplier.toFixed(2)}x · ${hud.liveLootValue.toLocaleString()}
              </span>
            )}
          </div>
        </div>

        <div className="top-status-cluster">
          <div className="stat-pill" aria-label={`Wanted Heat ${hud.wantedHeat} of 5 (${hud.heatLabel})`}>
            <span className="heat-stars" aria-hidden="true">
              {heatStars.map((star) => (
                <span
                  key={star}
                  className={star <= hud.wantedHeat ? 'heat-star active' : 'heat-star'}
                >
                  *
                </span>
              ))}
            </span>
            <span className="stat-heat" data-testid="heat-readout">
              {hud.wantedHeat}/5 {hud.heatLabel}
            </span>
          </div>

          <div className="stat-pill">
            <span className="stat-cash" data-testid="cash-readout">
              ${hud.cash.toLocaleString()}
            </span>
          </div>

          <button
            type="button"
            className={hud.telemetryEnabled ? 'hud-btn active' : 'hud-btn'}
            onClick={() => {
              store.triggerTelemetryToggle();
              onSyncHud();
            }}
            aria-pressed={hud.telemetryEnabled}
            data-testid="telemetry-toggle"
          >
            <span className="desktop-only">[TAB] AI {hud.telemetryEnabled ? 'ON' : 'OFF'}</span>
            <span className="mobile-only">AI {hud.telemetryEnabled ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            className="hud-btn"
            onClick={() => {
              store.toggleMute();
              onSyncHud();
            }}
            aria-pressed={hud.muted}
          >
            <span className="desktop-only">{hud.muted ? '[M] MUTED' : '[M] AUDIO'}</span>
            <span className="mobile-only">{hud.muted ? 'MUTED' : 'AUDIO'}</span>
          </button>
        </div>
      </header>

      {/* Center-Top Event Toast */}
      {hud.lastEventBanner && (
        <div className="event-banner" role="status">
          {hud.lastEventBanner}
        </div>
      )}

      {/* Win / Bust Result Overlay */}
      {hud.runStatus !== 'PLAYING' && hud.lastRunSummary && (
        <div className="result-overlay" role="dialog" aria-modal="true" data-testid="result-overlay">
          <div className={`result-card ${hud.runStatus.toLowerCase()}`}>
            <div className="result-kicker">
              {hud.runStatus === 'WON' ? 'CONTRACT BANKED' : 'APPREHENDED BY POLICE'}
            </div>
            <h2 className="result-title">
              {hud.runStatus === 'WON' ? 'ESCAPE CLEAN' : 'BUSTED'}
            </h2>
            <div className="result-grid">
              <div>
                <span className="result-label">CONTRACT</span>
                <span className="result-val">{hud.lastRunSummary.contractTitle}</span>
              </div>
              <div>
                <span className="result-label">{hud.runStatus === 'WON' ? 'BANKED' : 'SEIZED'}</span>
                <span className="result-val">${hud.lastRunSummary.payout.toLocaleString()}</span>
              </div>
              <div>
                <span className="result-label">TIME</span>
                <span className="result-val">{hud.lastRunSummary.elapsedSec}s</span>
              </div>
              <div>
                <span className="result-label">PEAK HEAT</span>
                <span className="result-val">{hud.lastRunSummary.peakHeat}/5</span>
              </div>
            </div>
            <button
              type="button"
              className="result-restart-btn"
              data-testid="restart-btn"
              onClick={() => {
                store.reset();
                onSyncHud();
              }}
            >
              [R] NEW RUN
            </button>
          </div>
        </div>
      )}

      {/* Contextual Action Prompt */}
      {hud.activePrompt && (
        <div className="prompt-bar" role="status">
          <button
            type="button"
            className="prompt-action-btn"
            onClick={() => {
              if (hud.activePrompt?.kind === 'VEHICLE') {
                store.triggerVehicleToggle();
              } else {
                store.triggerInteract();
              }
              onSyncHud();
            }}
          >
            <span className="prompt-main">{hud.activePrompt.label}</span>
            <span className="prompt-sub">{hud.activePrompt.sublabel}</span>
          </button>
        </div>
      )}

      {/* [TAB] AI Telemetry Panel */}
      {hud.telemetryEnabled && (
        <aside className="telemetry-panel" data-testid="telemetry-panel" aria-label="Live AI Telemetry Inspector">
          <div className="telemetry-head">AI TELEMETRY</div>
          <div className="telemetry-row">
            <span>RUMOR EDGES</span>
            <span className="val-warn">{hud.activeRumorCount}</span>
          </div>
          <div className="telemetry-row">
            <span>PURSUIT UNITS</span>
            <span className="val-danger">{hud.pursuitCopCount} / 4</span>
          </div>
          <div className="telemetry-row">
            <span>CONTRACTS</span>
            <span className="val-ok">{hud.completedContractCount} / 4</span>
          </div>
        </aside>
      )}

      {/* Clean Corner Bottom HUD (Desktop) + Touch Controls (Mobile) */}
      <footer className="hud-bottom">
        <div className="controls-pill desktop-only">
          <span>WASD Drive</span>
          <span>·</span>
          <span>SPACE Drift</span>
          <span>·</span>
          <span>SHIFT Turbo</span>
          <span>·</span>
          <span>E Action</span>
          <span>·</span>
          <span>F Car</span>
          <span>·</span>
          <span>R Reset</span>
        </div>

        <div className="speedo-cluster desktop-only">
          <div className="speedo-readout">
            <span className="speedo-num">{hud.speedKmh}</span>
            <span className="speedo-unit">{hud.inVehicle ? `KM/H · G${hud.gear}` : 'ON FOOT'}</span>
          </div>
          <div
            className="turbo-track"
            role="progressbar"
            aria-valuenow={hud.turbo}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Turbo"
          >
            <div className="turbo-fill" style={{ width: `${hud.turbo}%` }} />
          </div>
        </div>

        {/* Mobile Touch Controls */}
        <div className="mobile-controls" aria-label="Touch Controls">
          <div className="touch-pad">
            <button
              type="button"
              className="touch-btn"
              onPointerDown={() => store.setTouchControl('left', true)}
              onPointerUp={() => store.setTouchControl('left', false)}
              onPointerLeave={() => store.setTouchControl('left', false)}
            >
              LEFT
            </button>
            <button
              type="button"
              className="touch-btn"
              onPointerDown={() => store.setTouchControl('right', true)}
              onPointerUp={() => store.setTouchControl('right', false)}
              onPointerLeave={() => store.setTouchControl('right', false)}
            >
              RIGHT
            </button>
          </div>
          <div className="touch-actions">
            <button
              type="button"
              className="touch-btn"
              onPointerDown={() => store.setTouchControl('up', true)}
              onPointerUp={() => store.setTouchControl('up', false)}
              onPointerLeave={() => store.setTouchControl('up', false)}
            >
              GAS
            </button>
            <button
              type="button"
              className="touch-btn"
              onPointerDown={() => store.setTouchControl('down', true)}
              onPointerUp={() => store.setTouchControl('down', false)}
              onPointerLeave={() => store.setTouchControl('down', false)}
            >
              BRK
            </button>
            <button
              type="button"
              className="touch-btn accent"
              onPointerDown={() => store.setTouchControl('turbo', true)}
              onPointerUp={() => store.setTouchControl('turbo', false)}
              onPointerLeave={() => store.setTouchControl('turbo', false)}
            >
              TURBO
            </button>
            <button
              type="button"
              className="touch-btn accent"
              onPointerDown={() => store.setTouchControl('handbrake', true)}
              onPointerUp={() => store.setTouchControl('handbrake', false)}
              onPointerLeave={() => store.setTouchControl('handbrake', false)}
            >
              DRIFT
            </button>
            <button
              type="button"
              className="touch-btn"
              onClick={() => store.triggerInteract()}
            >
              ACT
            </button>
            <button
              type="button"
              className="touch-btn"
              onClick={() => store.triggerVehicleToggle()}
            >
              CAR
            </button>
          </div>
        </div>
      </footer>
    </>
  );
}
