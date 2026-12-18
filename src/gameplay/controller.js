import { Vector3 } from '@babylonjs/core';
import { ARCH } from '../config.js';
import { getFloorHeight, getRoomPolygon, isPointInPolygon } from '../utils/archMath.js';

/**
 * Smooth, frame-rate-independent first-person walking-simulator controller.
 * - Uses e.code (KeyW/KeyA/KeyS/KeyD & Arrows), so Russian/any keyboard layout works reliably!
 * - True 1.65m adult eye height + silky smooth step-up onto the 3-stepped northern dais.
 * - Deterministic 2D circle vs room polygon + obstacle AABB/circle collisions (zero snagging or tunneling!).
 * - Pointer lock with seamless click-drag fallback + arrow-key/Q/E turn + touch controls.
 * - Subtle organic head-bob + stone footstep cadence callback.
 */
export class WalkController {
  constructor(camera, canvas, colliders, onStep) {
    this.camera = camera;
    this.canvas = canvas;
    this.colliders = colliders;
    this.onStep = onStep;
    this.poly = getRoomPolygon();

    this.enabled = false;
    this.attractMode = true;
    this.keys = new Set();
    this.velX = 0;
    this.velZ = 0;
    this.yaw = 0;
    this.pitch = 0;
    this.posX = ARCH.SPAWN_POS[0];
    this.posZ = ARCH.SPAWN_POS[2];
    this.floorY = getFloorHeight(this.posX, this.posZ);
    this.bobPhase = 0;
    this.lastStepHalf = 0;
    this.touchMove = 0;

    // Initialize yaw/pitch looking toward SPAWN_TARGET
    const dx = ARCH.SPAWN_TARGET[0] - ARCH.SPAWN_POS[0];
    const dy = ARCH.SPAWN_TARGET[1] - ARCH.SPAWN_POS[1];
    const dz = ARCH.SPAWN_TARGET[2] - ARCH.SPAWN_POS[2];
    this.yaw = Math.atan2(dx, dz);
    this.pitch = -Math.atan2(dy, Math.hypot(dx, dz));
    this.baseYaw = this.yaw;
    this.basePitch = this.pitch;

    this.dragging = false;
    this.lastPtrX = 0;
    this.lastPtrY = 0;

    this._bindEvents();
    this._applyCamera(0, 0);
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.dragging = false;
    });

    // Mouse look via Pointer Lock
    document.addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      if (document.pointerLockElement === this.canvas) {
        this._rotate(e.movementX, e.movementY, 0.0021);
      } else if (this.dragging) {
        this._rotate(e.clientX - this.lastPtrX, e.clientY - this.lastPtrY, 0.0036);
        this.lastPtrX = e.clientX;
        this.lastPtrY = e.clientY;
      }
    });

    // Click-drag / touch-drag fallback when pointer lock is unavailable
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      if (e.pointerType === 'touch') {
        this.dragging = true;
        this.lastPtrX = e.clientX;
        this.lastPtrY = e.clientY;
      } else if (document.pointerLockElement !== this.canvas) {
        this.dragging = true;
        this.lastPtrX = e.clientX;
        this.lastPtrY = e.clientY;
        this.requestLock();
      }
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.enabled || !this.dragging || e.pointerType !== 'touch') return;
      this._rotate(e.clientX - this.lastPtrX, e.clientY - this.lastPtrY, 0.0046);
      this.lastPtrX = e.clientX;
      this.lastPtrY = e.clientY;
    });
    window.addEventListener('pointerup', () => { this.dragging = false; });
    window.addEventListener('pointercancel', () => { this.dragging = false; });
  }

  _rotate(dx, dy, sens) {
    this.yaw += dx * sens;
    this.pitch = Math.max(-1.22, Math.min(1.18, this.pitch + dy * sens));
  }

  requestLock() {
    if (matchMedia('(pointer: coarse)').matches) return;
    try {
      const p = this.canvas.requestPointerLock?.();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch {
      // Fallback drag look remains active
    }
  }

  setAttractMode(flag) {
    this.attractMode = flag;
  }

  setEnabled(flag) {
    this.enabled = flag;
    if (!flag) {
      this.keys.clear();
      this.dragging = false;
      this.velX = 0;
      this.velZ = 0;
    }
  }

  _resolveCollisions(x, z) {
    const r = ARCH.PLAYER_R;
    const n = this.poly.length;
    // 1. Keep circle strictly inside the concave CCW polygonal 2-wing perimeter (3 capsule-segment passes)
    // Finite-segment push glides smoothly around both walls and the 4 reflex doorway jamb corners!
    for (let pass = 0; pass < 3; pass++) {
      const inside = isPointInPolygon(x, z, this.poly);
      if (!inside) {
        // Snap back to closest boundary point + r along its inward normal
        let bestD2 = Infinity;
        let snapX = this.posX;
        let snapZ = this.posZ;
        for (let i = 0; i < n; i++) {
          const a = this.poly[i];
          const b = this.poly[(i + 1) % n];
          const ex = b[0] - a[0], ez = b[1] - a[1];
          const len2 = ex * ex + ez * ez;
          const t = Math.min(1, Math.max(0, ((x - a[0]) * ex + (z - a[1]) * ez) / len2));
          const qx = a[0] + t * ex, qz = a[1] + t * ez;
          const d2 = (x - qx) * (x - qx) + (z - qz) * (z - qz);
          if (d2 < bestD2) {
            bestD2 = d2;
            const len = Math.sqrt(len2) || 1;
            const nx = -ez / len, nz = ex / len;
            snapX = qx + nx * (r + 0.005);
            snapZ = qz + nz * (r + 0.005);
          }
        }
        x = snapX;
        z = snapZ;
      }
      for (let i = 0; i < n; i++) {
        const a = this.poly[i];
        const b = this.poly[(i + 1) % n];
        const ex = b[0] - a[0], ez = b[1] - a[1];
        const len2 = ex * ex + ez * ez;
        const t = Math.min(1, Math.max(0, ((x - a[0]) * ex + (z - a[1]) * ez) / len2));
        const qx = a[0] + t * ex, qz = a[1] + t * ez;
        const dx = x - qx, dz = z - qz;
        const d2 = dx * dx + dz * dz;
        if (d2 < r * r) {
          if (d2 > 1e-8) {
            const d = Math.sqrt(d2);
            x = qx + (dx / d) * r;
            z = qz + (dz / d) * r;
          } else {
            const len = Math.sqrt(len2) || 1;
            x += (-ez / len) * r;
            z += (ex / len) * r;
          }
        }
      }
    }
    if (!isPointInPolygon(x, z, this.poly)) {
      return [this.posX, this.posZ];
    }

    // 2. Push out of interior furniture/pier obstacles (2 passes for tight corners)
    for (let pass = 0; pass < 2; pass++) {
      for (const c of this.colliders) {
        if (c.enabled === false) continue;
        if (c.type === 'circle') {
          const dx = x - c.x, dz = z - c.z;
          const minD = r + c.r;
          const d2 = dx * dx + dz * dz;
          if (d2 < minD * minD) {
            const d = Math.sqrt(d2) || 1e-4;
            x = c.x + (dx / d) * minD;
            z = c.z + (dz / d) * minD;
          }
        } else if (c.type === 'box') {
          const cx = Math.max(c.minX, Math.min(c.maxX, x));
          const cz = Math.max(c.minZ, Math.min(c.maxZ, z));
          const dx = x - cx, dz = z - cz;
          const d2 = dx * dx + dz * dz;
          if (d2 < r * r) {
            if (d2 > 1e-7) {
              const d = Math.sqrt(d2);
              x = cx + (dx / d) * r;
              z = cz + (dz / d) * r;
            } else {
              // Inside box fallback: push to closest edge
              const dl = Math.abs(x - c.minX), dr = Math.abs(c.maxX - x);
              const db = Math.abs(z - c.minZ), dt = Math.abs(c.maxZ - z);
              const m = Math.min(dl, dr, db, dt);
              if (m === dl) x = c.minX - r;
              else if (m === dr) x = c.maxX + r;
              else if (m === db) z = c.minZ - r;
              else z = c.maxZ + r;
            }
          }
        }
      }
    }
    // 3. Final safety guard: pushing out of perimeter-adjacent obstacles must never leave the room!
    if (!isPointInPolygon(x, z, this.poly)) {
      return [this.posX, this.posZ];
    }
    return [x, z];
  }

  _applyCamera(bobY, bobX) {
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);
    this.camera.position.set(
      this.posX + rightX * bobX,
      this.floorY + ARCH.EYE_H + bobY,
      this.posZ + rightZ * bobX
    );
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }

  update(time, dt) {
    if (!this.enabled) {
      if (this.attractMode) {
        // Gentle living breathing drift on the title screen framing the apse, chandelier & hearth
        this.posX = ARCH.SPAWN_POS[0] + Math.sin(time * 0.24) * 0.22;
        this.posZ = ARCH.SPAWN_POS[2] + Math.cos(time * 0.19) * 0.12;
        this.yaw = this.baseYaw + Math.sin(time * 0.18) * 0.045;
        this.pitch = this.basePitch + Math.cos(time * 0.22) * 0.015;
        this.floorY = getFloorHeight(this.posX, this.posZ);
        this._applyCamera(Math.sin(time * 0.9) * 0.014, 0);
      }
      return;
    }

    // Optional Q/LeftArrow-RightArrow smooth turn
    if (this.keys.has('KeyQ') || this.keys.has('ArrowLeft')) this.yaw -= 1.65 * dt;
    if (this.keys.has('ArrowRight')) this.yaw += 1.65 * dt;

    let fwd = this.touchMove;
    let strafe = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) fwd += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) fwd -= 1;
    if (this.keys.has('KeyD')) strafe += 1;
    if (this.keys.has('KeyA')) strafe -= 1;

    const mag = Math.hypot(fwd, strafe);
    if (mag > 1) { fwd /= mag; strafe /= mag; }

    const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const maxSpeed = sprinting ? ARCH.RUN_SPEED : ARCH.WALK_SPEED;

    const sinY = Math.sin(this.yaw), cosY = Math.cos(this.yaw);
    const targetVX = (sinY * fwd + cosY * strafe) * maxSpeed;
    const targetVZ = (cosY * fwd - sinY * strafe) * maxSpeed;

    // Smooth exponential acceleration & deceleration
    const accel = 1.0 - Math.exp(-10.5 * dt);
    this.velX += (targetVX - this.velX) * accel;
    this.velZ += (targetVZ - this.velZ) * accel;

    const nextX = this.posX + this.velX * dt;
    const nextZ = this.posZ + this.velZ * dt;
    const [rx, rz] = this._resolveCollisions(nextX, nextZ);
    this.posX = rx;
    this.posZ = rz;

    // Silky smooth step-up onto the 3 chamfered dais steps
    const targetFloor = getFloorHeight(this.posX, this.posZ);
    this.floorY += (targetFloor - this.floorY) * (1.0 - Math.exp(-12.0 * dt));

    // Gentle organic head-bob + stone footstep trigger
    const speed = Math.hypot(this.velX, this.velZ);
    let bobY = Math.sin(time * 1.4) * 0.008; // idle breathing
    let bobX = 0;
    if (speed > 0.25) {
      const freq = sprinting ? 9.6 : 6.8;
      this.bobPhase += dt * freq;
      const amp = Math.min(1, speed / ARCH.WALK_SPEED) * (sprinting ? 0.044 : 0.028);
      bobY += Math.abs(Math.sin(this.bobPhase)) * amp - amp * 0.5;
      bobX = Math.cos(this.bobPhase) * amp * 0.45;

      const half = Math.floor(this.bobPhase / Math.PI);
      if (half !== this.lastStepHalf) {
        this.lastStepHalf = half;
        this.onStep?.(sprinting);
      }
    }

    this._applyCamera(bobY, bobX);
  }

  getPosition() {
    return new Vector3(this.posX, this.floorY + ARCH.EYE_H, this.posZ);
  }

  getForward() {
    return new Vector3(
      Math.sin(this.yaw) * Math.cos(this.pitch),
      -Math.sin(this.pitch),
      Math.cos(this.yaw) * Math.cos(this.pitch)
    );
  }
}
