import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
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
    this.crouchDrop = 0;
    this.stepEyeOffset = 0;
    this.bobPhase = 0;
    this.lastStepHalf = 0;
    this.touchMove = 0;
    this.ladderClimb = null;
    this.movementLayer = null;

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
      this.crouchDrop = 0;
      this.stepEyeOffset = 0;
      this.dragging = false;
      this.velX = 0;
      this.velZ = 0;
    }
  }

  teleport(x, z, yaw, layer = null, pitch = 0) {
    if (this.movementLayer?.riding) return false;
    const [px,pz] = layer ? layer.move(x,z,{posX:x,posZ:z}) : this._resolveCollisions(x,z);
    const y = layer ? layer.floor(px,pz) : getFloorHeight(px,pz);
    if (!Number.isFinite(y) || Math.hypot(px-x,pz-z) > .35) return false;
    this.ladderClimb = null;
    this.movementLayer = layer;
    this.posX = px;
    this.posZ = pz;
    this.floorY = y;
    this.stepEyeOffset = 0;
    this.velX = this.velZ = 0;
    this.yaw = yaw; this.pitch = pitch;
    this._applyCamera(0,0);
    return true;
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
      this.floorY + ARCH.EYE_H - this.crouchDrop + bobY,
      this.posZ + rightZ * bobX
    );
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }

  isOnLadder() {
    return this.ladderClimb !== null;
  }

  mountLadder(cfg) {
    this.crouchDrop = 0;
    this.velX = 0;
    this.velZ = 0;
    this.ladderClimb = {
      bottomX: cfg.bottomX,
      topX: cfg.topX,
      z: cfg.z,
      minEyeY: cfg.minEyeY ?? ARCH.EYE_H,
      maxEyeY: cfg.maxEyeY ?? 3.04,
      dismountX: cfg.dismountX ?? cfg.bottomX + 0.90,
      t: 0.06,
      autoTarget: cfg.autoTarget ?? 1.0,
      lastRung: 0,
      onChange: cfg.onChange ?? null,
      onDismount: cfg.onDismount ?? null,
    };
    this.ladderClimb.onChange?.(true, 0.06);
  }

  dismountLadder(immediate = false) {
    const lc = this.ladderClimb;
    if (!lc) return;
    if (immediate || lc.t <= 0.14) {
      const [rx, rz] = this._resolveCollisions(lc.dismountX, lc.z);
      this.posX = rx;
      this.posZ = rz;
      this.floorY = getFloorHeight(rx, rz);
      this.velX = 0;
      this.velZ = 0;
      this.ladderClimb = null;
      lc.onChange?.(false, 0);
      lc.onDismount?.();
      this._applyCamera(0, 0);
      return;
    }
    lc.autoTarget = 0;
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

    // Interactive ladder climbing mode (W/S manual or smooth auto-climb/dismount, Space to step down)
    if (this.ladderClimb) {
      const lc = this.ladderClimb;
      let climbInput = this.touchMove;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) climbInput += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) climbInput -= 1;
      if (this.keys.has('Space')) {
        lc.autoTarget = 0;
        climbInput = 0;
      } else if (Math.abs(climbInput) > 0.1) {
        lc.autoTarget = null;
      }

      if (lc.autoTarget !== null) {
        const diff = lc.autoTarget - lc.t;
        const step = Math.sign(diff) * Math.min(Math.abs(diff), dt * 1.28);
        lc.t = Math.max(0, Math.min(1, lc.t + step));
        if (Math.abs(lc.autoTarget - lc.t) < 0.005 && lc.autoTarget > 0) {
          lc.t = lc.autoTarget;
          lc.autoTarget = null;
        }
      } else if (climbInput !== 0) {
        lc.t = Math.max(0, Math.min(1, lc.t + climbInput * dt * 1.15));
      }

      if (lc.t <= 0.015 && (lc.autoTarget === 0 || climbInput < -0.1)) {
        this.dismountLadder(true);
        return;
      }

      const rung = Math.floor(lc.t * 4.5);
      if (rung !== lc.lastRung) {
        lc.lastRung = rung;
        this.onStep?.(false);
      }

      // Keep camera 0.56 m east of the inclined stile at current eye height so
      // it never clips rungs/books and comfortably frames the copper matrix at the top.
      const smoothT = lc.t;
      const eyeY = lc.minEyeY + (lc.maxEyeY - lc.minEyeY) * smoothT;
      const stileFrac = Math.max(0, Math.min(1, eyeY / 3.68));
      const stileX = lc.bottomX + (lc.topX - lc.bottomX) * stileFrac;
      this.posX = stileX + 0.56;
      this.posZ = lc.z;
      this.floorY = eyeY - ARCH.EYE_H;
      const moving = lc.autoTarget !== null || Math.abs(climbInput) > 0.1;
      const bobY = moving ? Math.sin(lc.t * Math.PI * 10) * 0.022 : Math.sin(time * 1.4) * 0.006;
      lc.onChange?.(true, lc.t);
      this._applyCamera(bobY, 0);
      return;
    }

    let fwd = this.touchMove;
    let strafe = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) fwd += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) fwd -= 1;
    if (this.keys.has('KeyD')) strafe += 1;
    if (this.keys.has('KeyA')) strafe -= 1;

    const mag = Math.hypot(fwd, strafe);
    if (mag > 1) { fwd /= mag; strafe /= mag; }

    const crouching = this.keys.has('KeyC') || (this.movementLayer?.crouchLimit?.(this.posX,this.posZ) ?? 0)>0;
    const targetDrop = crouching ? .82 : 0;
    this.crouchDrop += (targetDrop - this.crouchDrop) * (1 - Math.exp(-13 * dt));
    const sprinting = !crouching && (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'));
    const maxSpeed = crouching ? ARCH.WALK_SPEED * .48 : sprinting ? ARCH.RUN_SPEED : ARCH.WALK_SPEED;

    const sinY = Math.sin(this.yaw), cosY = Math.cos(this.yaw);
    const targetVX = (sinY * fwd + cosY * strafe) * maxSpeed;
    const targetVZ = (cosY * fwd - sinY * strafe) * maxSpeed;

    // Smooth exponential acceleration & deceleration
    const accel = 1.0 - Math.exp(-10.5 * dt);
    this.velX += (targetVX - this.velX) * accel;
    this.velZ += (targetVZ - this.velZ) * accel;

    const nextX = this.posX + this.velX * dt;
    const nextZ = this.posZ + this.velZ * dt;
    const layer=this.movementLayer;
    const [rx, rz] = layer ? layer.move(nextX,nextZ,this) : this._resolveCollisions(nextX, nextZ);
    this.posX = rx;
    this.posZ = rz;

    // Silky smooth step-up onto the 3 chamfered dais steps
    const targetFloor = getFloorHeight(this.posX, this.posZ);
    const previousFloor=this.floorY;
    if(layer) this.floorY=(this.movementLayer??layer).floor(this.posX,this.posZ);
    else this.floorY += (targetFloor - this.floorY) * (1.0 - Math.exp(-12.0 * dt));

    // Collisions still use the actual tread. Damp only the eye's vertical
    // kick at a riser, never the platform height of a moving lift.
    if(this.movementLayer===layer && layer?.softenSteps?.(this.posX,this.posZ)) {
      const jump=previousFloor-this.floorY;
      this.stepEyeOffset=Math.max(-.22,Math.min(.22,this.stepEyeOffset+jump))*Math.exp(-19*dt);
    } else this.stepEyeOffset=0;

    // Gentle organic head-bob + stone footstep trigger
    const speed = layer?.riding ? 0 : Math.hypot(this.velX, this.velZ);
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

    this._applyCamera(bobY+this.stepEyeOffset, bobX);
  }

  getPosition() {
    return new Vector3(this.posX, this.floorY + ARCH.EYE_H - this.crouchDrop, this.posZ);
  }

  getForward() {
    return new Vector3(
      Math.sin(this.yaw) * Math.cos(this.pitch),
      -Math.sin(this.pitch),
      Math.cos(this.yaw) * Math.cos(this.pitch)
    );
  }
}
