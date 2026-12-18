/**
 * Select the single target shown by the HUD and activated by E/double-click.
 * Crosshair alignment wins first and range distance breaks ties. An action can
 * separate its walk-up range anchor from the visible aim point, so a nearby
 * mechanism cannot steal the prompt while the player looks at another object.
 */
export function findNearestTarget({ interactables = [], actions = [], x, z, forward }) {
  let best = null;
  let bestKind = null;
  let bestD = Infinity;
  let bestDot = -Infinity;
  const forwardLength = Math.hypot(forward.x, forward.z) || 1;
  const fx = forward.x / forwardLength, fz = forward.z / forwardLength;

  const consider = (item, kind, targetX = item.x, targetZ = item.z) => {
    const dx = targetX - x;
    const dz = targetZ - z;
    const distance = Math.hypot(dx, dz);
    if (distance >= item.radius) return;

    const aim = item.getAim?.() ?? item;
    const aimX = item.aimX ?? aim.x ?? targetX;
    const aimZ = item.aimZ ?? aim.z ?? targetZ;
    const adx = aimX - x, adz = aimZ - z;
    const aimDistance = Math.hypot(adx, adz);
    const dot = aimDistance > 1e-8 ? (adx * fx + adz * fz) / aimDistance : 1;
    if (dot <= 0.15) return;

    if (dot > bestDot + 1e-9 || (Math.abs(dot - bestDot) <= 1e-9 && distance < bestD)) {
      best = item;
      bestKind = kind;
      bestD = distance;
      bestDot = dot;
    }
  };

  for (const item of interactables) {
    if (!item.hidden) consider(item, 'lore');
  }
  for (const action of actions) {
    if (action.hidden || action.isEnabled?.() === false) continue;
    consider(action, 'action', action.x, action.getZ ? action.getZ() : action.z);
  }

  return best ? { kind: bestKind, item: best } : null;
}
