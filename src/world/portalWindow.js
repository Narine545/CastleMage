import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { ASTRAL } from './astralSeaState.js';
import { FOREST } from './forestState.js';

/**
 * Lightweight zero-RTT destination router for the Star Portal.
 * Switching destination tints the portal's procedural nebula/meniscus & the selector crystal
 * immediately with zero extra scene render passes.
 */
export function createPortalRouter({ necroWaterMat }) {
  const destinations = [
    {
      id: 'astral_sea',
      realm: 'astral',
      shortLabel: 'РАЗЛОМ ТИШИНЫ',
      label: 'РАЗЛОМ ТИШИНЫ · МОРЕ БЕЗ БЕРЕГОВ',
      spawn: ASTRAL.SPAWN,
      tintA: Color3.FromHexString('#18589a'),
      tintB: Color3.FromHexString('#36c8e8'),
      crystalHex: '#56f0ff',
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
