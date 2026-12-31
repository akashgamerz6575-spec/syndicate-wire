import type { Building, CityMap, DistrictId, LandmarkKind, StreetLamp, Vec2 } from './types.ts';

export function getDistrictAt(pos: Vec2): DistrictId {
  if (pos.x < 1200 && pos.y < 900) return 'DOCKS';
  if (pos.x >= 1200 && pos.y < 900) return 'NEON_STRIP';
  if (pos.x < 1200 && pos.y >= 900) return 'FINANCIAL_CORE';
  return 'PRECINCT';
}

export function formatDistrictName(district: DistrictId): string {
  switch (district) {
    case 'DOCKS':
      return 'DOCKS // SECTOR 01';
    case 'NEON_STRIP':
      return 'NEON STRIP // SECTOR 02';
    case 'FINANCIAL_CORE':
      return 'FINANCIAL CORE // SECTOR 03';
    case 'PRECINCT':
      return 'PRECINCT // SECTOR 04';
  }
}

export function createCityMap(): CityMap {
  const width = 2400;
  const height = 1800;
  const roadWidth = 96;
  const roadXs = [150, 450, 750, 1050, 1350, 1650, 1950, 2250];
  const roadYs = [150, 450, 750, 1050, 1350, 1650];

  const buildings: Building[] = [];
  const lamps: StreetLamp[] = [];

  const labels: Record<string, { label: string; neonColor: string; landmarkKind?: LandmarkKind; heightScale?: number }> = {
    '1,1': { label: 'PIER 9 WAREHOUSE', neonColor: '#F59E0B', landmarkKind: 'PIER_9', heightScale: 0.72 },
    '2,1': { label: 'CRANE DEPOT', neonColor: '#38BDF8', landmarkKind: 'CRANE_DEPOT', heightScale: 0.65 },
    '4,1': { label: 'CLUB HELIOS', neonColor: '#F59E0B', landmarkKind: 'CLUB_HELIOS', heightScale: 1.25 },
    '5,1': { label: 'SYNTH ARCADE', neonColor: '#38BDF8', heightScale: 1.1 },
    '1,3': { label: 'APEX TOWER', neonColor: '#38BDF8', landmarkKind: 'APEX_TOWER', heightScale: 1.85 },
    '2,3': { label: 'RESERVE VAULT', neonColor: '#F59E0B', landmarkKind: 'RESERVE_VAULT', heightScale: 1.55 },
    '4,3': { label: 'METRO PRECINCT', neonColor: '#EF4444', landmarkKind: 'METRO_PRECINCT', heightScale: 1.15 },
    '5,3': { label: 'DISPATCH HQ', neonColor: '#EF4444', heightScale: 1.3 },
    '6,2': { label: 'RELAY EXCHANGE', neonColor: '#F59E0B', landmarkKind: 'RELAY_EXCHANGE', heightScale: 1.4 },
    '0,2': { label: 'DRY DOCKS', neonColor: '#38BDF8', landmarkKind: 'DRY_DOCKS', heightScale: 0.6 },
  };

  for (let gx = 0; gx < roadXs.length - 1; gx++) {
    const x0 = roadXs[gx];
    const x1 = roadXs[gx + 1];
    if (x0 === undefined || x1 === undefined) continue;

    for (let gy = 0; gy < roadYs.length - 1; gy++) {
      const y0 = roadYs[gy];
      const y1 = roadYs[gy + 1];
      if (y0 === undefined || y1 === undefined) continue;

      const blockX = x0 + roadWidth / 2 + 16;
      const blockY = y0 + roadWidth / 2 + 16;
      const blockW = x1 - x0 - roadWidth - 32;
      const blockH = y1 - y0 - roadWidth - 32;

      const center: Vec2 = { x: blockX + blockW / 2, y: blockY + blockH / 2 };
      const district = getDistrictAt(center);
      const key = `${gx},${gy}`;
      const meta = labels[key];

      // Leave open plazas for Near Bank Safe House (SW) and Far Bank Heliport (NE)
      if ((gx === 0 && gy === 3) || (gx === 6 && gy === 0)) {
        continue;
      }

      const defaultScale =
        district === 'FINANCIAL_CORE'
          ? 1.35 + ((gx * 3 + gy) % 3) * 0.22
          : district === 'NEON_STRIP'
            ? 1.0 + ((gx + gy * 2) % 3) * 0.18
            : district === 'PRECINCT'
              ? 0.95 + ((gx + gy) % 2) * 0.2
              : 0.62 + ((gx + gy) % 3) * 0.14;

      buildings.push({
        id: `bld-${gx}-${gy}`,
        x: blockX,
        y: blockY,
        w: blockW,
        h: blockH,
        district,
        label: meta?.label,
        neonColor: meta?.neonColor,
        landmarkKind: meta?.landmarkKind,
        heightScale: meta?.heightScale ?? defaultScale,
      });

      lamps.push({ x: x0 + roadWidth / 2 + 4, y: y0 + roadWidth / 2 + 4 });
    }
  }

  return {
    width,
    height,
    roadWidth,
    roadXs,
    roadYs,
    buildings,
    lamps,
    safeHouse: {
      x: 300,
      y: 1200,
      radius: 48,
    },
    farBank: {
      x: 2100,
      y: 300,
      radius: 52,
    },
  };
}
