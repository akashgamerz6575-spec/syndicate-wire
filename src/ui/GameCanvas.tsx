import { useEffect, useRef } from 'react';
import type { GameState, NPC, VehicleColor } from '../domain/types.ts';
import type { GameStore } from '../state/gameStore.ts';

interface GameCanvasProps {
  store: GameStore;
  onHudTick: () => void;
}

const VEHICLE_PALETTE: Record<VehicleColor, { body: string; trim: string }> = {
  AMBER: { body: '#F59E0B', trim: '#FEF3C7' },
  COBALT: { body: '#38BDF8', trim: '#E0F2FE' },
  CRIMSON: { body: '#EF4444', trim: '#FEE2E2' },
  OBSIDIAN: { body: '#1E293B', trim: '#94A3B8' },
};

function drawMinimap(ctx: CanvasRenderingContext2D, state: GameState, w: number): void {
  if (w < 500) return;
  const mapW = 160;
  const mapH = 120;
  const mx = w - mapW - 14;
  const my = 56;
  const sx = mapW / state.city.width;
  const sy = mapH / state.city.height;

  ctx.save();
  ctx.fillStyle = 'rgba(11, 14, 20, 0.9)';
  ctx.strokeStyle = '#263044';
  ctx.lineWidth = 1;
  ctx.fillRect(mx, my, mapW, mapH);
  ctx.strokeRect(mx, my, mapW, mapH);

  // District quadrant dividers
  ctx.strokeStyle = '#1E293B';
  ctx.beginPath();
  ctx.moveTo(mx + mapW / 2, my);
  ctx.lineTo(mx + mapW / 2, my + mapH);
  ctx.moveTo(mx, my + mapH / 2);
  ctx.lineTo(mx + mapW, my + mapH / 2);
  ctx.stroke();

  // Buildings
  ctx.fillStyle = '#1A2130';
  for (const b of state.city.buildings) {
    ctx.fillRect(mx + b.x * sx, my + b.y * sy, b.w * sx, b.h * sy);
  }

  // Safe house
  ctx.fillStyle = '#10B981';
  ctx.beginPath();
  ctx.arc(mx + state.city.safeHouse.x * sx, my + state.city.safeHouse.y * sy, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Contracts
  for (const c of state.contracts) {
    if (c.status === 'COMPLETED') continue;
    const pos = c.status === 'ACTIVE' ? c.objectivePos : c.pickupPos;
    ctx.fillStyle = c.status === 'ACTIVE' ? '#38BDF8' : '#F59E0B';
    ctx.fillRect(mx + pos.x * sx - 2.5, my + pos.y * sy - 2.5, 5, 5);
  }

  // Cops
  for (const npc of state.npcs) {
    if (npc.role !== 'COP') continue;
    ctx.fillStyle = npc.goap.goal === 'PATROL' ? '#60A5FA' : '#EF4444';
    ctx.beginPath();
    ctx.arc(mx + npc.x * sx, my + npc.y * sy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Player
  ctx.fillStyle = '#F1F5F9';
  ctx.beginPath();
  ctx.arc(mx + state.player.x * sx, my + state.player.y * sy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTelemetryOverlay(ctx: CanvasRenderingContext2D, state: GameState): void {
  // 1. Rumor propagation edges
  for (const edge of state.rumorEdges) {
    const from = state.npcs.find((n) => n.id === edge.fromNpcId);
    const to = state.npcs.find((n) => n.id === edge.toNpcId);
    if (!from || !to) continue;

    ctx.save();
    ctx.strokeStyle =
      edge.channel === 'RADIO'
        ? `rgba(239, 68, 68, ${Math.min(1, edge.ttl)})`
        : `rgba(245, 158, 11, ${Math.min(1, edge.ttl)})`;
    ctx.lineWidth = edge.channel === 'RADIO' ? 2.2 : 1.6;
    ctx.setLineDash([6, 5]);
    ctx.lineDashOffset = -state.simTime * 36;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();

    const midX = (from.x + to.x) / 2;
    const midY = (from.y + to.y) / 2;
    ctx.fillStyle = '#0B0E14';
    ctx.fillRect(midX - 24, midY - 7, 48, 13);
    ctx.fillStyle = edge.channel === 'RADIO' ? '#FCA5A5' : '#FDE68A';
    ctx.font = '600 9px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(edge.channel, midX, midY + 3);
    ctx.restore();
  }

  // 2. GOAP intercept vectors & NPC Memory Vector bars
  for (const npc of state.npcs) {
    if (npc.role === 'COP') {
      ctx.save();
      const goalColor =
        npc.goap.goal === 'PURSUIT'
          ? '#EF4444'
          : npc.goap.goal === 'FLANK' || npc.goap.goal === 'ROADBLOCK'
            ? '#F59E0B'
            : npc.goap.goal === 'INVESTIGATE'
              ? '#38BDF8'
              : '#64748B';

      ctx.strokeStyle = goalColor;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(npc.x, npc.y);
      ctx.lineTo(npc.goap.targetPos.x, npc.goap.targetPos.y);
      ctx.stroke();

      ctx.fillStyle = goalColor;
      ctx.beginPath();
      ctx.arc(npc.goap.targetPos.x, npc.goap.targetPos.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Memory vector HUD tag above NPC
    drawNpcTelemetryTag(ctx, npc);
  }
}

function drawNpcTelemetryTag(ctx: CanvasRenderingContext2D, npc: NPC): void {
  const bx = npc.x - 36;
  const by = npc.y - 42;
  ctx.save();
  ctx.fillStyle = 'rgba(11, 14, 20, 0.88)';
  ctx.strokeStyle = '#263044';
  ctx.lineWidth = 1;
  ctx.fillRect(bx, by, 72, 24);
  ctx.strokeRect(bx, by, 72, 24);

  ctx.font = '600 8px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#E2E8F0';
  ctx.textAlign = 'left';
  const label = npc.role === 'COP' ? `${npc.name}:${npc.goap.goal}` : `${npc.name}`;
  ctx.fillText(label.slice(0, 14), bx + 3, by + 9);

  // Suspicion bar (amber/red)
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(bx + 3, by + 13, 66, 3);
  ctx.fillStyle = npc.memory.suspicion > 0.6 ? '#EF4444' : '#F59E0B';
  ctx.fillRect(bx + 3, by + 13, 66 * npc.memory.suspicion, 3);

  // Trust bar (emerald)
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(bx + 3, by + 18, 66, 3);
  ctx.fillStyle = '#10B981';
  ctx.fillRect(bx + 3, by + 18, 66 * npc.memory.trust, 3);
  ctx.restore();
}

export function GameCanvas({ store, onHudTick }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let lastTime = performance.now();
    let hudTimer = 0;
    let camX = store.state.player.x;
    let camY = store.state.player.y;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      store.step(dt);
      hudTimer += dt;
      if (hudTimer >= 0.065) {
        hudTimer = 0;
        onHudTick();
      }

      const state = store.state;
      const viewW = canvas.clientWidth;
      const viewH = canvas.clientHeight;

      // Smooth camera with velocity lookahead
      const targetCamX = state.player.x + state.player.vx * 0.22;
      const targetCamY = state.player.y + state.player.vy * 0.22;
      camX += (targetCamX - camX) * Math.min(1, dt * 7.5);
      camY += (targetCamY - camY) * Math.min(1, dt * 7.5);

      ctx.fillStyle = '#0B0E14';
      ctx.fillRect(0, 0, viewW, viewH);

      ctx.save();
      ctx.translate(viewW / 2 - camX, viewH / 2 - camY);

      // Roads
      ctx.fillStyle = '#131924';
      for (const rx of state.city.roadXs) {
        ctx.fillRect(rx - state.city.roadWidth / 2, 0, state.city.roadWidth, state.city.height);
      }
      for (const ry of state.city.roadYs) {
        ctx.fillRect(0, ry - state.city.roadWidth / 2, state.city.width, state.city.roadWidth);
      }

      // Dashed lane dividers
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([14, 14]);
      for (const rx of state.city.roadXs) {
        ctx.beginPath();
        ctx.moveTo(rx, 0);
        ctx.lineTo(rx, state.city.height);
        ctx.stroke();
      }
      for (const ry of state.city.roadYs) {
        ctx.beginPath();
        ctx.moveTo(0, ry);
        ctx.lineTo(state.city.width, ry);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Skid marks
      for (const s of state.skidMarks) {
        ctx.strokeStyle = `rgba(15, 23, 42, ${s.alpha})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
        ctx.stroke();
      }

      // Safe House pad
      const sh = state.city.safeHouse;
      ctx.save();
      ctx.fillStyle = 'rgba(16, 185, 129, 0.12)';
      ctx.strokeStyle = '#10B981';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sh.x, sh.y, sh.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#10B981';
      ctx.font = '700 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('SAFE HOUSE', sh.x, sh.y + 4);
      ctx.restore();

      // Contract markers
      for (const c of state.contracts) {
        if (c.status === 'COMPLETED') continue;
        const pos = c.status === 'ACTIVE' ? c.objectivePos : c.pickupPos;
        const color = c.status === 'ACTIVE' ? '#38BDF8' : '#F59E0B';
        const pulse = 18 + Math.sin(state.simTime * 5) * 4;

        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, pulse, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 6, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = '600 10px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(c.status === 'ACTIVE' ? `HACK: ${c.title}` : c.title, pos.x, pos.y - 24);
        ctx.restore();
      }

      // Buildings
      for (const b of state.city.buildings) {
        ctx.fillStyle = '#101520';
        ctx.strokeStyle = b.neonColor ?? '#263044';
        ctx.lineWidth = b.neonColor ? 1.5 : 1;
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeRect(b.x, b.y, b.w, b.h);

        // Rooftop inner architectural line
        ctx.strokeStyle = '#1A2233';
        ctx.lineWidth = 1;
        ctx.strokeRect(b.x + 12, b.y + 12, b.w - 24, b.h - 24);

        if (b.label) {
          ctx.fillStyle = b.neonColor ?? '#8B9BB4';
          ctx.font = '600 11px "Barlow Condensed", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 4);
        }
      }

      // NPCs (non-vehicle) & vision cones
      for (const npc of state.npcs) {
        // Vision cone
        ctx.save();
        ctx.fillStyle =
          npc.goap.hasLineOfSight
            ? 'rgba(239, 68, 68, 0.16)'
            : npc.memory.suspicion > 0.4
              ? 'rgba(245, 158, 11, 0.12)'
              : 'rgba(148, 163, 184, 0.06)';
        ctx.beginPath();
        ctx.moveTo(npc.x, npc.y);
        ctx.arc(
          npc.x,
          npc.y,
          npc.visionRange,
          npc.angle - npc.visionFovRad / 2,
          npc.angle + npc.visionFovRad / 2,
        );
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        if (!npc.vehicleId) {
          ctx.save();
          ctx.fillStyle =
            npc.role === 'INFORMANT' ? '#10B981' : npc.role === 'GUARD' ? '#EF4444' : '#94A3B8';
          ctx.beginPath();
          ctx.arc(npc.x, npc.y, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#0B0E14';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.restore();
        }
      }

      // Vehicles
      for (const v of state.vehicles) {
        const pal = VEHICLE_PALETTE[v.color];
        ctx.save();
        ctx.translate(v.x, v.y);
        ctx.rotate(v.angle);

        // Headlight beams
        ctx.fillStyle = 'rgba(254, 243, 199, 0.09)';
        ctx.beginPath();
        ctx.moveTo(16, -7);
        ctx.lineTo(130, -34);
        ctx.lineTo(130, 34);
        ctx.lineTo(16, 7);
        ctx.closePath();
        ctx.fill();

        // Chassis
        ctx.fillStyle = pal.body;
        ctx.strokeStyle = v.occupiedByPlayer ? '#FFFFFF' : pal.trim;
        ctx.lineWidth = v.occupiedByPlayer ? 1.5 : 1;
        ctx.fillRect(-16, -9, 32, 18);
        ctx.strokeRect(-16, -9, 32, 18);

        // Windshield
        ctx.fillStyle = '#0B0E14';
        ctx.fillRect(2, -6, 8, 12);

        // Patrol lightbar
        if (v.kind === 'PATROL') {
          const flash = Math.floor(state.simTime * 8) % 2 === 0;
          ctx.fillStyle = flash ? '#EF4444' : '#38BDF8';
          ctx.fillRect(-2, -7, 4, 7);
          ctx.fillStyle = flash ? '#38BDF8' : '#EF4444';
          ctx.fillRect(-2, 0, 4, 7);
        }

        ctx.restore();
      }

      // On-foot player
      if (!state.player.inVehicleId) {
        ctx.save();
        ctx.fillStyle = '#38BDF8';
        ctx.strokeStyle = '#F1F5F9';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(state.player.x, state.player.y, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // [TAB] AI Telemetry Inspector
      if (state.telemetryEnabled) {
        drawTelemetryOverlay(ctx, state);
      }

      ctx.restore();

      // Minimap in screen space
      drawMinimap(ctx, state, viewW);

      animId = requestAnimationFrame(frame);
    };

    animId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
    };
  }, [store, onHudTick]);

  return (
    <canvas
      ref={canvasRef}
      className="game-canvas"
      aria-label="SYNDICATE WIRE interactive city canvas"
    />
  );
}
