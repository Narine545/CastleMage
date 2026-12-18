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
  // Ladder starts directly in front of the secret bookcase (northZ = 5.35, blocking
  // it and well clear of Hall 1's northern dais steps which begin at z ~ 6.62) and
  // slides south to z = 3.80 directly beneath the upper copper matrix shelf.
  ladder: Object.freeze({
    bottomX: -3.82, topX: -4.38, northZ: 5.35, southZ: 3.80,
    height: 3.68, railHalfWidth: 0.215,
    dismountX: -2.92,
  }),
  matrix: Object.freeze({ x: -4.24, y: 3.06, z: 3.80 }),
  press: Object.freeze({
    x: -12.25, z: 3.85,
    headBeamBottom: 2.18, headBeamTop: 2.42,
    capBeamBottom: 2.58, capBeamTop: 2.76,
    platenRestY: 1.44, stroke: 0.37,
  }),
  archive: Object.freeze({
    x: -8.70, frontZ: 3.60, halfWidth: 1.25,
    retractDrop: 2.43,
  }),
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
    // 0 = northZ (5.35, blocking the secret bookcase), 1 = southZ (3.80, beneath copper matrix)
    this.ladder = 0;
    this.ladderTarget = 0;
    this.onLadder = false;
    this.climbT = 0;
    this.hasMatrix = false;
    this.pressTime = -1;
    this.pressBusy = false;
    this._printed = false;
    this.archiveUnlocked = false;
    this.archive = 0;
    this.archiveTarget = 0;
  }

  get ladderMoving() {
    return Math.abs(this.ladder - this.ladderTarget) > 0.01;
  }

  get ladderBlocksDoor() {
    return this.ladder < 0.92 || this.ladderTarget < 0.5;
  }

  setClimbState(onLadder, climbT = 0) {
    this.onLadder = Boolean(onLadder);
    this.climbT = this.onLadder ? clamp01(climbT) : 0;
  }

  canClimbLadder() {
    if (this.ladderMoving) return { ok: false, reason: 'ladder-moving' };
    return { ok: true };
  }

  toggleDoor(player = null) {
    if (this.onLadder) return { ok: false, reason: 'on-ladder' };
    const opening = this.doorTarget < 0.5;
    if (opening && this.ladderBlocksDoor) {
      return { ok: false, reason: 'ladder-in-way' };
    }
    const target = opening ? 1 : 0;
    if (sweptDoorHitsPlayer(this.door, target, player)) {
      return { ok: false, reason: 'door-blocked' };
    }
    this.doorTarget = target;
    return { ok: true, opening };
  }

  toggleLadder(player = null) {
    if (this.onLadder) return { ok: false, reason: 'on-ladder' };
    const target = this.ladderTarget > 0.5 ? 0 : 1;
    // Never let the ladder roll back across an open or opening secret bookcase.
    if (target === 0 && (this.door > 0.04 || this.doorTarget > 0.5)) {
      return { ok: false, reason: 'door-open' };
    }
    if (sweptLadderHitsPlayer(this.ladder, target, player)) {
      return { ok: false, reason: 'ladder-blocked' };
    }
    this.ladderTarget = target;
    return { ok: true, south: target === 1 };
  }

  collectMatrix() {
    if (this.hasMatrix) return { ok: false, reason: 'already-collected' };
    if (this.ladder < 0.95) return { ok: false, reason: 'ladder-required' };
    if (!this.onLadder || this.climbT < 0.65) return { ok: false, reason: 'climb-required' };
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
    this.door += Math.sign(this.doorTarget - this.door) * Math.min(Math.abs(this.doorTarget - this.door), step * 0.62);
    this.ladder += Math.sign(this.ladderTarget - this.ladder) * Math.min(Math.abs(this.ladderTarget - this.ladder), step * 0.85);

    if (this.pressBusy) {
      this.pressTime += step;
      if (this.pressTime >= 0.78 && !this._printed) {
        this._printed = true;
        events.push('press-print');
      }
      if (this.pressTime >= 1.15 && !this.archiveUnlocked) {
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
    this.archive += Math.sign(this.archiveTarget - this.archive) * Math.min(Math.abs(this.archiveTarget - this.archive), step * 0.45);
    return events;
  }

  get pressPlaten() {
    if (!this.pressBusy || this.pressTime < 0) return 0;
    // Down during the first half, then release; one deterministic mechanical cycle.
    return Math.sin(Math.PI * clamp01(this.pressTime / 1.56));
  }
}
