/** Only the native arrival checkpoint. Never read/write the visit, album or
 * prologue here. A version tag prevents interpreting the former map's axes as ours. */
import { spawn, support, homeToWorld, YAW, type Walker } from './plan';
export const APPROACH_KEY = 'lacurada.shop-approach.v1';
export interface Rest extends Walker {
  open: boolean;
  angle: number;
}
export interface Checkpoint extends Rest {
  version: 1;
  survey: 'linden-2';
  complete: boolean;
  pendingSeed?: number;
}
export const freshWalk = (seed?: number): Checkpoint => ({
  version: 1,
  survey: 'linden-2',
  ...spawn,
  open: false,
  angle: 0,
  complete: false,
  ...(seed === undefined ? {} : { pendingSeed: seed >>> 0 }),
});
let memory: Checkpoint | undefined,
  volatile = false;
function decode(raw: unknown): Checkpoint | undefined {
  if (!raw || typeof raw !== 'object') return;
  const v = raw as Partial<Checkpoint> & { door?: boolean };
  if (v.version !== 1) return;
  const b = freshWalk(
    typeof v.pendingSeed === 'number' && Number.isSafeInteger(v.pendingSeed) ? v.pendingSeed : undefined,
  );
  b.complete = v.complete === true;
  if (v.survey !== 'linden-2') {
    // Old native walk: the table checkpoint is authoritative after completion.
    // A visitor already inside resumes INSIDE, not at old incompatible coordinates.
    if (v.door === true)
      Object.assign(b, homeToWorld(0, 2.32), { yaw: YAW, pitch: 0, angle: Math.PI * 0.51, open: true });
    return b;
  }
  if (![v.x, v.z, v.yaw, v.pitch, v.angle].every((n) => typeof n === 'number' && Number.isFinite(n)))
    return b;
  const angle = Math.max(0, Math.min(Math.PI * 0.51, v.angle!));
  if (support(v.x!, v.z!, angle) === null) return b;
  return {
    ...b,
    x: v.x!,
    z: v.z!,
    yaw: v.yaw! % (2 * Math.PI),
    pitch: Math.min(1.23, Math.max(-1.25, v.pitch!)),
    angle,
    open: v.open === true,
  };
}
function stored() {
  if (volatile) return memory;
  try {
    const raw = localStorage.getItem(APPROACH_KEY);
    return raw ? decode(JSON.parse(raw)) : memory;
  } catch {
    return memory;
  }
}
export const hasWalkSave = () => !!stored();
export const readWalk = (): Checkpoint => ({ ...(stored() ?? freshWalk()) });
export function saveWalk(s: Checkpoint) {
  memory = { ...s };
  try {
    localStorage.setItem(APPROACH_KEY, JSON.stringify(s));
    volatile = false;
  } catch {
    volatile = true;
  }
}
export function consumeWalkSeed() {
  const s = stored();
  if (!s) return;
  const copy = { ...s };
  delete copy.pendingSeed;
  saveWalk(copy);
}
