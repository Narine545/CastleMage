import test from 'node:test';
import assert from 'node:assert/strict';
import { ARCH } from '../src/config.js';
import { WalkController } from '../src/gameplay/controller.js';

test('C lowers the eye smoothly, overrides sprint, and recovers on release', () => {
  let eye;
  const controller = Object.assign(Object.create(WalkController.prototype), {
    camera: { position: { set: (_x, y) => { eye = y; } }, rotation: { set() {} } },
    enabled: true, keys: new Set(['KeyC', 'ShiftLeft', 'KeyW']),
    crouchDrop: 0, posX: 0, posZ: 0, yaw: 0, pitch: 0, floorY: 2,
    velX: 0, velZ: 0, touchMove: 0, bobPhase: 0, lastStepHalf: 0,
    movementLayer: { move: (x, z) => [x, z], floor: () => 2 },
  });
  const dt = 1 / 60;
  controller.update(0, dt);
  assert.ok(controller.crouchDrop > 0 && controller.crouchDrop < .82);
  for (let i = 0; i < 60; i++) controller.update(i * dt, dt);
  assert.ok(Math.abs(eye - (2 + ARCH.EYE_H - .82)) < .04);
  assert.ok(Math.abs(controller.velZ - ARCH.WALK_SPEED * .48) < .01);
  controller.keys.delete('KeyC');
  for (let i = 0; i < 60; i++) controller.update(i * dt, dt);
  assert.ok(controller.crouchDrop < .001);
  assert.ok(Math.abs(controller.velZ - ARCH.RUN_SPEED) < .01);
  controller.keys.add('KeyC');
  controller.update(0, dt);
  controller.mountLadder({ bottomX: 0, topX: 1, z: 0 });
  assert.equal(controller.crouchDrop, 0);
});
