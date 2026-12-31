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
      {/* Top MDT Telemetry Bar */}
      <header className="mdt-topbar">
        <div className="mdt-brand-group">
          <span className="mdt-title">SYNDICATE WIRE</span>
          <span className="mdt-divider" aria-hidden="true" />
          <span className="mdt-district">{hud.districtLabel}</span>
        </div>

        <div className="mdt-stats-group">
          <div className="mdt-stat" aria-label={`Wanted Heat ${hud.wantedHeat} of 5 (${hud.heatLabel})`}>
            <span className="mdt-label">HEAT</span>
            <span className="heat-stars">
              {heatStars.map((star) => (
                <span
                  key={star}
                  className={star <= hud.wantedHeat ? 'heat-star active' : 'heat-star'}
                >
                  *
                </span>
              ))}
            </span>
            <span className="mdt-heat-text" data-testid="heat-readout">
              {hud.wantedHeat}/5 {hud.heatLabel}
            </span>
          </div>

          <div className="mdt-stat">
            <span className="mdt-label">CASH</span>
            <span className="mdt-value cash" data-testid="cash-readout">${hud.cash.toLocaleString()}</span>
          </div>

          {hud.carriedLoot > 0 && (
            <div className="mdt-stat">
              <span className="mdt-label">WIRE {hud.liveWireMultiplier.toFixed(2)}x</span>
              <span className="mdt-value warn" data-testid="loot-readout">
                ${hud.liveLootValue.toLocaleString()}
              </span>
            </div>
          )}

          <div className="mdt-stat desktop-only">
            <span className="mdt-label">{hud.inVehicle ? 'KM/H' : 'FOOT'}</span>
            <span className="mdt-value">{hud.speedKmh}</span>
          </div>

          <button
            type="button"
            className={hud.telemetryEnabled ? 'mdt-btn active' : 'mdt-btn'}
            onClick={() => {
              store.triggerTelemetryToggle();
              onSyncHud();
            }}
            aria-pressed={hud.telemetryEnabled}
            data-testid="telemetry-toggle"
          >
            <span className="desktop-only">[TAB] AI TELEMETRY {hud.telemetryEnabled ? 'ON' : 'OFF'}</span>
            <span className="mobile-only">AI {hud.telemetryEnabled ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            className="mdt-btn"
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

      {/* Center-Top Event Banner or Interaction Prompt */}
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
              {hud.runStatus === 'WON' ? 'CONTRACT BANKED' : 'APPREHENDED BY METRO PRECINCT'}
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

      {/* AI Telemetry Legend when [TAB] is active */}
      {hud.telemetryEnabled && (
        <aside className="telemetry-panel" data-testid="telemetry-panel" aria-label="Live AI Telemetry Inspector">
          <div className="telemetry-head">AI TELEMETRY INSPECTOR</div>
          <div className="telemetry-row">
            <span>RUMOR EDGES</span>
            <span className="mdt-value warn">{hud.activeRumorCount}</span>
          </div>
          <div className="telemetry-row">
            <span>ACTIVE PURSUIT UNITS</span>
            <span className="mdt-value danger">{hud.pursuitCopCount} / 4</span>
          </div>
          <div className="telemetry-row">
            <span>CONTRACTS CLEARED</span>
            <span className="mdt-value cash">{hud.completedContractCount} / 4</span>
          </div>
          <div className="telemetry-legend">
            <span>AMBER BAR: Suspicion</span>
            <span>GREEN BAR: Trust</span>
            <span>DASHED LINE: Rumor / GOAP Vector</span>
          </div>
        </aside>
      )}

      {/* Bottom MDT Strip: Contract + Scanner + Controls */}
      <footer className="mdt-bottombar">
        <div className="mdt-panel contract-panel">
          <div className="panel-heading">
            <span>ACTIVE CONTRACT</span>
            <span className="panel-meta">
              <span
                className="compass-arrow"
                style={{ transform: `rotate(${hud.targetDirectionDeg}deg)` }}
                aria-hidden="true"
              >
                ^
              </span>{' '}
              {hud.targetLabel} ({hud.targetDistanceM}m)
            </span>
          </div>
          {hud.activeContract ? (
            <div className="contract-body">
              <div className="contract-title">
                {hud.activeContract.title} — ${hud.activeContract.payout.toLocaleString()}
              </div>
              <div className="contract-desc">
                {hud.activeContract.status === 'EXTRACTED'
                  ? `Live Wire ${hud.liveWireMultiplier.toFixed(2)}x ($${hud.liveLootValue.toLocaleString()}). Near Safe House (SW) or Far Heliport (NE, $${hud.farBankLootValue.toLocaleString()}).`
                  : hud.activeContract.description}
              </div>
            </div>
          ) : (
            <div className="contract-body">
              <div className="contract-title">NO ACTIVE CONTRACT</div>
              <div className="contract-desc">
                Drive to an Amber Beacon (North: Pier 9 Ledger) and press [E] to accept.
              </div>
            </div>
          )}
        </div>

        <div className="mdt-panel scanner-panel desktop-only">
          <div className="panel-heading">
            <span>POLICE SCANNER WIRE</span>
            <span className="panel-meta">LIVE DISPATCH</span>
          </div>
          <ul className="scanner-list">
            {hud.scanner.map((msg) => (
              <li key={msg.id} className={`scanner-item ${msg.severity.toLowerCase()}`}>
                <span className="scanner-unit">[{msg.unit}]</span> {msg.text}
              </li>
            ))}
          </ul>
        </div>

        <div className="mdt-panel controls-panel desktop-only">
          <div className="panel-heading">
            <span>CONTROLS</span>
            <span className="panel-meta">TURBO {hud.turbo}%</span>
          </div>
          <div className="controls-grid">
            <span>[W/S] Gas / Brake</span>
            <span>[SPACE] Drift</span>
            <span>[SHIFT] Turbo</span>
            <span>[F] Exit / Enter Car</span>
            <span>[E] Interact / Bribe</span>
            <span>[R] Restart · [TAB] AI</span>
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
