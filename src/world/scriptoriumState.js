import { ARCH } from '../config.js';

export const SCRIPTORIUM = Object.freeze({
  portal: Object.freeze({
    innerX: -5.0, outerX: -6.5, centerZ: 5.35, halfWidth: 0.90,
    springY: 2.35, rise: 0.85,
  }),
  room: Object.freeze({
    minX: -13.2, maxX: -6.5, minZ: 2.1, maxZ: 8.6,
    centerZ: 5.35, springY: 4.2, vaultRise: 1.6,
  }),
  door: Object.freeze({
    centerX: -4.66, hingeX: -4.36, hingeZ: 6.25, width: 1.80, depth: 0.60,
    height: 3.88, openAngle: -1.45,
  }),
  ladder: Object.freeze({
    bottomX: -3.82, topX: -4.38, northZ: 7.35, southZ: 4.0,
    height: 3.68, railHalfWidth: 0.215,
  }),
  press: Object.freeze({ x: -12.25, z: 3.85, topBeamBottom: 2.20, screwTop: 2.14 }),
  archive: Object.freeze({ x: -8.70, frontZ: 3.60, halfWidth: 1.25 }),
});

export function isPointInScriptorium(x, z) {
  const r = SCRIPTORIUM.room;
  const p = SCRIPTORIUM.portal;
  const inRoom = x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ;
  const inThroat = x >= p.outerX && x <= p.innerX && z >= p.centerZ - p.halfWidth && z <= p.centerZ + p.halfWidth;
  return inRoom || inThroat;
}

export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const smooth01 = (v) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};

/** World-space point on the translating/rotating bookcase, measured from its hinge. */
export function getDoorPoint(progress, along = 0, depth = 0) {
  const d = SCRIPTORIUM.door;
  const a = d.openAngle * smooth01(progress);
  const cs = Math.cos(a), sn = Math.sin(a);
  const lz = -along;
  const lx = d.centerX - d.hingeX + depth;
  return [
    d.hingeX + lx * cs + lz * sn,
    d.hingeZ - lx * sn + lz * cs,
  ];
}

export function getDoorColliders(progress) {
  const count = 6;
  return Array.from({ length: count }, (_, i) => {
    const along = (i / (count - 1)) * SCRIPTORIUM.door.width;
    const [x, z] = getDoorPoint(progress, along);
    return { type: 'circle', x, z, r: 0.34, tag: 'scriptorium-door' };
  });
}

export function getLadderZ(progress) {
  const l = SCRIPTORIUM.ladder;
  return l.northZ + (l.southZ - l.northZ) * smooth01(progress);
}

function distanceToSegment(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const length2 = dx * dx + dz * dz;
  const t = length2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / length2)) : 0;
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

function sweptDoorHitsPlayer(from, to, player) {
  if (!player) return false;
  const d = SCRIPTORIUM.door;
  const radius = (player.radius ?? ARCH.PLAYER_R) + 0.34 + 0.06;
  const fromAngle = d.openAngle * smooth01(from);
  const toAngle = d.openAngle * smooth01(to);
  const px = player.x - d.hingeX, pz = player.z - d.hingeZ;
  const playerRadius = Math.hypot(px, pz);
  const playerAngle = Math.atan2(pz, px);
  const endpoints = [getDoorColliders(from), getDoorColliders(to)];

  // Every collider centre follows a circular arc around the hinge. Test the
  // exact arc rather than a frame-rate-dependent set of discrete positions;
  // this also catches a player standing between two formerly sampled steps.
  for (let i = 0; i < 6; i++) {
    const along = (i / 5) * d.width;
    const lx = d.centerX - d.hingeX;
    const lz = -along;
    const orbitRadius = Math.hypot(lx, lz);
    const baseAngle = Math.atan2(lz, lx);
    const startAngle = baseAngle - fromAngle;
    const endAngle = baseAngle - toAngle;
    const midAngle = (startAngle + endAngle) * 0.5;
    const halfAngle = Math.abs(endAngle - startAngle) * 0.5;
    const angleDelta = Math.atan2(Math.sin(playerAngle - midAngle), Math.cos(playerAngle - midAngle));
    let distance;
    if (Math.abs(angleDelta) <= halfAngle + 1e-12) {
      distance = Math.abs(playerRadius - orbitRadius);
    } else {
      distance = Math.min(...endpoints.map((sample) =>
        Math.hypot(player.x - sample[i].x, player.z - sample[i].z)));
    }
    if (distance < radius) return true;
  }
  return false;
}

function sweptLadderHitsPlayer(from, to, player) {
  if (!player) return false;
  const l = SCRIPTORIUM.ladder;
  const radius = (player.radius ?? ARCH.PLAYER_R) + 0.26 + 0.06;
  for (let i = 0; i <= 16; i++) {
    const z = getLadderZ(from + (to - from) * (i / 16));
    if (distanceToSegment(player.x, player.z, l.bottomX, z, l.topX, z) < radius) return true;
  }
  return false;
}

/**
 * Renderer-independent progression model. Keeping it separate makes the puzzle
 * testable without WebGL and prevents animation code from owning game rules.
 */
export class ScriptoriumState {
  constructor() {
    this.door = 0;
    this.doorTarget = 0;
    this.ladder = 0;
    this.ladderTarget = 0;
    this.hasMatrix = false;
    this.pressTime = -1;
    this.pressBusy = false;
    this._printed = false;
    this.archiveUnlocked = false;
    this.archive = 0;
    this.archiveTarget = 0;
  }

  toggleDoor(player = null) {
    const opening = this.doorTarget < 0.5;
    const target = opening ? 1 : 0;
    if (sweptDoorHitsPlayer(this.door, target, player)) {
      return { ok: false, reason: 'door-blocked' };
    }
    this.doorTarget = target;
    return { ok: true, opening };
  }

  toggleLadder(player = null) {
    const target = this.ladderTarget > 0.5 ? 0 : 1;
    if (sweptLadderHitsPlayer(this.ladder, target, player)) {
      return { ok: false, reason: 'ladder-blocked' };
    }
    this.ladderTarget = target;
    return { ok: true, south: target === 1 };
  }

  collectMatrix() {
    if (this.hasMatrix) return { ok: false, reason: 'already-collected' };
    if (this.ladder < 0.95) return { ok: false, reason: 'ladder-required' };
    this.hasMatrix = true;
    return { ok: true };
  }

  operatePress() {
    if (this.pressBusy) return { ok: false, reason: 'press-busy' };
    if (!this.hasMatrix) return { ok: false, reason: 'matrix-required' };
    this.pressBusy = true;
    this.pressTime = 0;
    return { ok: true };
  }

  update(dt) {
    const events = [];
    const step = Math.min(0.1, Math.max(0, dt));
    this.door += Math.sign(this.doorTarget - this.door) * Math.min(Math.abs(this.doorTarget - this.door), step * 0.55);
    this.ladder += Math.sign(this.ladderTarget - this.ladder) * Math.min(Math.abs(this.ladderTarget - this.ladder), step * 0.72);

    if (this.pressBusy) {
      this.pressTime += step;
      if (this.pressTime >= 0.72 && !this._printed) {
        this._printed = true;
        events.push('press-print');
      }
      if (this.pressTime >= 1.10 && !this.archiveUnlocked) {
        this.archiveUnlocked = true;
        this.archiveTarget = 1;
        events.push('archive-open');
      }
      if (this.pressTime >= 2.0) {
        this.pressBusy = false;
        this.pressTime = -1;
        this._printed = false;
      }
    }
    this.archive += Math.sign(this.archiveTarget - this.archive) * Math.min(Math.abs(this.archiveTarget - this.archive), step * 0.48);
    return events;
  }

  get pressPlaten() {
    if (!this.pressBusy || this.pressTime < 0) return 0;
    // Down during the first half, then release; one deterministic mechanical cycle.
    return Math.sin(Math.PI * clamp01(this.pressTime / 1.55));
  }
}
