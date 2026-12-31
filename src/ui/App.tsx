import { useCallback, useEffect, useRef, useState } from 'react';
import { GameStore, type HudSnapshot } from '../state/gameStore.ts';
import { GameCanvas } from './GameCanvas.tsx';
import { HudOverlay } from './HudOverlay.tsx';

export function App() {
  const storeRef = useRef<GameStore | null>(null);
  if (!storeRef.current) {
    storeRef.current = new GameStore();
  }
  const store = storeRef.current;

  const [hud, setHud] = useState<HudSnapshot>(() => store.getHudSnapshot());

  const syncHud = useCallback(() => {
    setHud(store.getHudSnapshot());
  }, [store]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
        e.preventDefault();
      }
      store.handleKeyDown(e.code);
      if (e.code === 'Tab' || e.code === 'KeyM' || e.code === 'KeyR') {
        syncHud();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      store.handleKeyUp(e.code);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [store, syncHud]);

  return (
    <main className="app-shell" data-testid="workspace">
      <GameCanvas store={store} onHudTick={syncHud} />
      <HudOverlay hud={hud} store={store} onSyncHud={syncHud} />
    </main>
  );
}

export default App;
