import type { Building, CityMap, DistrictId, StreetLamp, Vec2 } from './types.ts';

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

  const labels: Record<string, { label: string; neonColor: string }> = {
    '1,1': { label: 'PIER 9 WAREHOUSE', neonColor: '#F59E0B' },
    '2,1': { label: 'CRANE DEPOT', neonColor: '#38BDF8' },
    '4,1': { label: 'CLUB HELIOS', neonColor: '#F59E0B' },
    '5,1': { label: 'SYNTH ARCADE', neonColor: '#38BDF8' },
    '1,3': { label: 'APEX TOWER', neonColor: '#38BDF8' },
    '2,3': { label: 'RESERVE VAULT', neonColor: '#F59E0B' },
    '4,3': { label: 'METRO PRECINCT', neonColor: '#EF4444' },
    '5,3': { label: 'DISPATCH HQ', neonColor: '#EF4444' },
    '6,2': { label: 'RELAY EXCHANGE', neonColor: '#F59E0B' },
    '0,2': { label: 'DRY DOCKS', neonColor: '#38BDF8' },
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

      // Leave one open plaza in Financial Core (gx=0, gy=3) for Safe House
      if (gx === 0 && gy === 3) {
        continue;
      }

      buildings.push({
        id: `bld-${gx}-${gy}`,
        x: blockX,
        y: blockY,
        w: blockW,
        h: blockH,
        district,
        label: meta?.label,
        neonColor: meta?.neonColor,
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
  };
}
