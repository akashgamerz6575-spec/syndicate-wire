import { clamp, dist } from './physics.ts';
import type { NPC, RumorEdge } from './types.ts';

export interface RumorPropagationResult {
  newDispatches: Array<{ unit: string; text: string; severity: 'INFO' | 'WARN' | 'ALERT' }>;
}

export function propagateRumors(
  npcs: NPC[],
  rumorEdges: RumorEdge[],
  simTime: number,
  dt: number,
): RumorPropagationResult {
  // Decay existing visual rumor edges
  for (let i = rumorEdges.length - 1; i >= 0; i--) {
    const edge = rumorEdges[i];
    if (!edge) continue;
    edge.ttl -= dt;
    if (edge.ttl <= 0) {
      rumorEdges.splice(i, 1);
    }
  }

  const newDispatches: RumorPropagationResult['newDispatches'] = [];

  for (const src of npcs) {
    if (src.memory.bribedUntil > simTime) continue;
    if (src.memory.suspicion < 0.48 || !src.memory.lastSeenPos) continue;

    // Informants with high trust suppress rumors instead of snitching
    if (src.role === 'INFORMANT' && src.memory.trust >= 0.55) continue;

    const maxRange = src.role === 'COP' || src.role === 'GUARD' ? 760 : 320;
    const channel: RumorEdge['channel'] =
      src.role === 'COP' || src.role === 'GUARD' ? 'RADIO' : 'PROXIMITY';

    for (const dst of npcs) {
      if (dst.id === src.id) continue;
      if (dst.memory.bribedUntil > simTime) continue;
      if (dst.role === 'INFORMANT' && dst.memory.trust >= 0.55) continue;

      const d = dist(src, dst);
      if (d > maxRange) continue;

      // Avoid spamming the exact same edge every frame
      const alreadyActive = rumorEdges.some(
        (e) => e.fromNpcId === src.id && e.toNpcId === dst.id && e.ttl > 0.35,
      );
      if (alreadyActive) continue;

      const boost = src.memory.suspicion * (channel === 'RADIO' ? 0.55 : 0.42);
      if (dst.memory.suspicion < src.memory.suspicion - 0.12 || !dst.memory.lastSeenPos) {
        dst.memory.suspicion = clamp(Math.max(dst.memory.suspicion, boost), 0, 1);
        dst.memory.lastSeenPos = { ...src.memory.lastSeenPos };
        dst.memory.lastSeenVehicleColor = src.memory.lastSeenVehicleColor;
        dst.memory.lastSeenAt = simTime;

        rumorEdges.push({
          id: `rumor-${src.id}-${dst.id}-${Math.round(simTime * 10)}`,
          fromNpcId: src.id,
          toNpcId: dst.id,
          channel,
          intensity: clamp(src.memory.suspicion, 0.2, 1),
          ttl: 1.4,
          payload: {
            suspicionBoost: boost,
            reportedPos: { ...src.memory.lastSeenPos },
            reportedVehicleColor: src.memory.lastSeenVehicleColor,
          },
        });

        if (dst.role === 'COP' && src.role !== 'COP') {
          newDispatches.push({
            unit: dst.name,
            text: `${src.role} ${src.name} flagged suspect near (${Math.round(src.memory.lastSeenPos.x)}, ${Math.round(src.memory.lastSeenPos.y)})${src.memory.lastSeenVehicleColor ? ` [${src.memory.lastSeenVehicleColor} VEHICLE]` : ''}`,
            severity: src.memory.suspicion > 0.75 ? 'ALERT' : 'WARN',
          });
        }
      }
    }
  }

  return { newDispatches };
}
