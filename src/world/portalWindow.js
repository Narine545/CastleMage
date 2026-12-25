import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { HOLLOW, SHORE_NAME } from './hollowShoreState.js';
import { FOREST } from './forestState.js';
import { DUSK } from './duskState.js';

/**
 * Lightweight zero-RTT destination router for the Star Portal.
 * Switching destination tints the portal's procedural nebula/meniscus & the selector crystal
 * immediately with zero extra scene render passes.
 */
export function createPortalRouter({ necroWaterMat }) {
  const destinations = [
    {
      id: 'hollow_shore',
      realm: 'shore',
      shortLabel: SHORE_NAME,
      label: `${SHORE_NAME} · ПОРОГ ПЕРЕПРАВЫ`,
      spawn: HOLLOW.SPAWN,
      tintA: Color3.FromHexString('#672838'),
      tintB: Color3.FromHexString('#bf92d5'),
      crystalHex: '#ecc1da',
    },
    {
      id: 'whisper_forest',
      realm: 'forest',
      shortLabel: 'ШЕПЧУЩИЙ БОР',
      label: 'ШЕПЧУЩИЙ БОР · НОЧНОЙ ХВОЙНЫЙ ЛЕС',
      spawn: FOREST.SPAWN,
      tintA: Color3.FromHexString('#146648'),
      tintB: Color3.FromHexString('#6ee8a8'),
      crystalHex: '#7ef2a6',
    },
    {
      id: 'crimson_verge',
      realm: 'dusk',
      shortLabel: 'АЛЫЙ ПРЕДЕЛ',
      label: 'АЛЫЙ ПРЕДЕЛ · ЗАКАТ, КОТОРЫЙ ЖДЁТ',
      spawn: DUSK.SPAWN,
      tintA: Color3.FromHexString('#7a1e34'),
      tintB: Color3.FromHexString('#ff8a4a'),
      crystalHex: '#ff7a4e',
    },
  ];
  const byId = Object.fromEntries(destinations.map((d) => [d.id, d]));
  let activeIndex = 0;

  function applyTint() {
    const dest = destinations[activeIndex];
    if (necroWaterMat) {
      necroWaterMat.setFloat('uPortalLive', 0);
      necroWaterMat.setColor3('uTintA', dest.tintA);
      necroWaterMat.setColor3('uTintB', dest.tintB);
    }
    return dest;
  }

  applyTint();

  return {
    destinations: byId,
    list: destinations,
    getActiveDestination: () => destinations[activeIndex],
    /** What the selector will switch to next. */
    getNextDestination: () => destinations[(activeIndex + 1) % destinations.length],
    setDestination(id) {
      const idx = destinations.findIndex((d) => d.id === id);
      if (idx >= 0) activeIndex = idx;
      return applyTint();
    },
    cycleDestination() {
      activeIndex = (activeIndex + 1) % destinations.length;
      return applyTint();
    },
    update() {},
  };
}
