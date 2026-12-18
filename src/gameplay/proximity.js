/**
 * Select the single target shown by the HUD and activated by E/double-click.
 * Uses true 3D crosshair alignment when eye height `y` is provided (falling back
 * to horizontal 2D alignment when omitted), with a focused cone so turning away
 * or looking down/up cleanly clears the prompt.
 */
export function findNearestTarget({ interactables = [], actions = [], x, y = null, z, forward }) {
  let best = null;
  let bestKind = null;
  let bestD = Infinity;
  let bestScore = -Infinity;

  const fwd2Len = Math.hypot(forward.x, forward.z) || 1;
  const fx2 = forward.x / fwd2Len;
  const fz2 = forward.z / fwd2Len;

  const has3D = y !== null && y !== undefined && typeof forward.y === 'number';
  const fwd3Len = has3D ? (Math.hypot(forward.x, forward.y, forward.z) || 1) : 1;
  const fx3 = has3D ? forward.x / fwd3Len : fx2;
  const fy3 = has3D ? forward.y / fwd3Len : 0;
  const fz3 = has3D ? forward.z / fwd3Len : fz2;

  const consider = (item, kind) => {
    const targetX = item.getX ? item.getX() : item.x;
    const targetZ = item.getZ ? item.getZ() : item.z;
    const targetY = item.getY ? item.getY() : item.y;

    const distance = Math.hypot(targetX - x, targetZ - z);
    if (distance >= item.radius) return;
    if (has3D && item.maxDy != null && targetY != null && Math.abs(targetY - y) > item.maxDy) return;

    const prio = item.getPriority ? item.getPriority() : (item.priority ?? 0);
    let score;
    if (item.ignoreAim) {
      // Low-priority fallback (e.g. dismount while standing on a ladder whenever
      // the player is not looking directly at the upper copper matrix).
      score = item.priority ?? -0.5;
    } else {
      // Resolve visible aim point from getAim() -> explicit aimX/Y/Z -> LIVE
      // targetX/Y/Z (never a stale static item.z when getZ() is provided).
      const aim = item.getAim?.();
      const aimX = aim?.x ?? item.aimX ?? targetX;
      const aimZ = aim?.z ?? item.aimZ ?? targetZ;
      const aimY = aim?.y ?? item.aimY ?? targetY ?? y;

      const minDot = item.minDot ?? (kind === 'action' ? 0.78 : 0.72);
      const adx = aimX - x;
      const adz = aimZ - z;
      const aimDist2 = Math.hypot(adx, adz);
      const dot2 = aimDist2 > 1e-6 ? (adx * fx2 + adz * fz2) / aimDist2 : 1;
      if (dot2 < minDot) return;

      if (has3D && aimY !== null && aimY !== undefined) {
        const ady = aimY - y;
        const aimDist3 = Math.hypot(adx, ady, adz);
        const dot3 = aimDist3 > 1e-6 ? (adx * fx3 + ady * fy3 + adz * fz3) / aimDist3 : 1;
        const minDot3 = item.minDot3D ?? Math.min(minDot, 0.72);
        if (dot3 < minDot3) return;
        score = dot3 + prio;
      } else {
        score = dot2 + prio;
      }
    }

    if (score > bestScore + 1e-9 || (Math.abs(score - bestScore) <= 1e-9 && distance < bestD)) {
      best = item;
      bestKind = kind;
      bestD = distance;
      bestScore = score;
    }
  };

  for (const item of interactables) {
    if (!item.hidden && item.isEnabled?.() !== false) consider(item, 'lore');
  }
  for (const action of actions) {
    if (action.hidden || action.isEnabled?.({ x, y, z }) === false) continue;
    consider(action, 'action');
  }

  return best ? { kind: bestKind, item: best } : null;
}
