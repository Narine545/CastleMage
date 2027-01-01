/** Read the authored triangle lists, not just the navigation profile. Rays on
 * each board joint must meet wood; rays through the vault may not meet the
 * back wall of the building halfway to the destination. Run in the host's Vite. */
export async function inspectSections(page) {
  return page.evaluate(async () => {
    const [{ layers }, { house, entranceDoor }, { sill, down, vault, shell }] = await Promise.all(
      ['geometry', 'house', 'plan'].map((m) => import(`/src/linden-house/${m}.ts`)),
    );
    const building = layers(),
      leaf = layers();
    house(building.ink);
    entranceDoor(leaf.ink);
    function hit(batch, x, y, z0, z1) {
      for (const g of batch.map.values())
        for (let k = 0; k < g.idx.length; k += 3) {
          const [a, b, c] = g.idx.slice(k, k + 3).map((i) => i * 3),
            v = g.pos;
          if (Math.min(v[a + 2], v[b + 2], v[c + 2]) > z1 || Math.max(v[a + 2], v[b + 2], v[c + 2]) < z0)
            continue;
          const bx = v[b] - v[a],
            by = v[b + 1] - v[a + 1],
            cx = v[c] - v[a],
            cy = v[c + 1] - v[a + 1],
            den = bx * cy - by * cx;
          if (Math.abs(den) < 1e-10) continue;
          const dx = x - v[a],
            dy = y - v[a + 1],
            u = (dx * cy - dy * cx) / den,
            t = (dy * bx - dx * by) / den;
          if (u < -0.000001 || t < -0.000001 || u + t > 1.000001) continue;
          const z = v[a + 2] + u * (v[b + 2] - v[a + 2]) + t * (v[c + 2] - v[a + 2]);
          if (z >= z0 && z <= z1) return true;
        }
      return false;
    }
    let clear = 0,
      blocked = 0;
    for (let i = 1; i < 12; i++) {
      const t = i / 12,
        x = down.left + (down.right - down.left) * t,
        top = vault.spring + vault.rise * Math.sqrt(1 - (t * 2 - 1) ** 2);
      for (const y of [-0.08, 0.14, top - 0.037]) {
        if (!hit(building, x, y, shell.end - 0.27, shell.end + 0.26)) clear++;
      }
    }
    for (let i = 1; i < 10; i++)
      for (const y of [1.14, 2.04, 3.08]) if (hit(leaf, (sill.width * i) / 10, y, -0.068, 0.068)) blocked++;
    const [{ shop }, { portalFrame }, { wall, frame }, plan, { beds }] = await Promise.all(
      ['shop', 'botany', 'masonry', 'plan', 'dispensary'].map((m) => import(`/src/linden-house/${m}.ts`)),
    );
    const store = layers(),
      gate = layers();
    shop(store.ink);
    portalFrame(gate.ink);
    // Segment/triangle intersections: the ray may travel in ANY direction.
    function pierced(gs, o, v) {
      const cross = (a, b) => [
          a[1] * b[2] - a[2] * b[1],
          a[2] * b[0] - a[0] * b[2],
          a[0] * b[1] - a[1] * b[0],
        ],
        dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
        sub = (a, b) => a.map((x, i) => x - b[i]);
      const lo = o.map((x, i) => Math.min(x, x + v[i]) - 0.00001),
        hi = o.map((x, i) => Math.max(x, x + v[i]) + 0.00001);
      for (const g of gs) {
        const p = g.pos,
          t = g.idx;
        for (let k = 0; k < t.length; k += 3) {
          const a = t[k] * 3,
            b = t[k + 1] * 3,
            c = t[k + 2] * 3;
          let outside = false;
          for (let j = 0; j < 3; j++)
            if (
              Math.max(p[a + j], p[b + j], p[c + j]) < lo[j] ||
              Math.min(p[a + j], p[b + j], p[c + j]) > hi[j]
            ) {
              outside = true;
              break;
            }
          if (outside) continue;
          const A = p.slice(a, a + 3),
            e = sub(p.slice(b, b + 3), A),
            f = sub(p.slice(c, c + 3), A),
            h = cross(v, f),
            det = dot(e, h);
          if (Math.abs(det) < 1e-10) continue;
          const s = sub(o, A),
            u = dot(s, h) / det,
            q = cross(s, e),
            w = dot(v, q) / det,
            d = dot(f, q) / det;
          if (u >= -1e-8 && w >= -1e-8 && u + w <= 1.00000001 && d >= 0 && d <= 1) return true;
        }
      }
      return false;
    }
    const expect = (ok, name) => {
      if (!ok) throw Error('Open or obstructed section: ' + name);
    };
    let apron = 0,
      arch = 0,
      casing = 0,
      shut = 0;
    for (const side of [-1, 1])
      for (let i = 0; i < 17; i++)
        for (let j = 0; j < 7; j++) {
          const x = down.left + 0.13 + (i * (down.right - down.left - 0.26)) / 16,
            y = plan.floor - 0.181 + j * 0.025;
          expect(
            pierced(
              [store.ink('room:stone'), store.ink('room:wood')],
              [x, y, down.start + 0.092],
              [side * 0.05, 0.026, -0.31],
            ),
            'top riser',
          );
          apron++;
        }
    expect(
      !pierced(
        [store.ink('room:stone'), store.ink('room:wood')],
        [(down.left + down.right) / 2, plan.floor + 0.18, down.start + 0.1],
        [0.02, 0.02, -0.33],
      ),
      'clear air above the top landing',
    );
    // A ray that hits two coplanar materials is closed but still WRONG
    // (#43 shimmer). Count coincident faces at the fascia of the upper step.
    const atHead = [];
    for (const g of store.map.values())
      for (let k = 0; k < g.idx.length; k += 3) {
        const t = g.idx.slice(k, k + 3).map((i) => g.pos.slice(i * 3, i * 3 + 3));
        if (t.every((p) => Math.abs(p[2] - down.start) < 1e-5)) atHead.push(t);
      }
    let singleHead = 0;
    const orient = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
    for (let i = 0; i < 23; i++)
      for (let j = 0; j < 8; j++) {
        const p = [
          down.left + 0.14 + ((i + 0.43) * (down.right - down.left - 0.28)) / 23,
          plan.floor - 0.232 + (j + 0.237) * 0.029,
        ];
        const hits = atHead.filter(([a, b, c]) => {
          const x = orient(a, b, p),
            y = orient(b, c, p),
            z = orient(c, a, p);
          return (x > 0 && y > 0 && z > 0) || (x < 0 && y < 0 && z < 0);
        }).length;
        expect(hits === 1, 'top riser face count ' + hits);
        singleHead++;
      }
    const cy = plan.trailY(plan.gateZ) + 2.19;
    for (let i = 1; i < 19; i++)
      for (const side of [-1, 1])
        for (const r of [1.648, 1.86, 2.04]) {
          const a = (i * Math.PI) / 19 - 0.0045,
            x = r * Math.cos(a),
            y = cy + r * Math.sin(a);
          expect(
            pierced(
              [gate.ink('out:rock')],
              [x - 0.037, y + 0.019, plan.gateZ + 0.41 * side],
              [0.074, -0.038, -0.82 * side],
            ),
            'portal joint',
          );
          arch++;
        }
    // Check actual shut leaf to its weatherstop, including the arch, and at
    // pitches where the old panel's inner face/edge was missing when open.
    for (let i = 1; i < 32; i++)
      for (const side of [-1, 1]) {
        const a = (i * Math.PI) / 32,
          r = sill.width / 2 - 0.012,
          x = r * (1 + Math.cos(a)) + 0.012,
          y = sill.spring + r * Math.sin(a);
        expect(
          pierced([...leaf.map.values()], [x - 0.004, y + 0.012, side * 0.24], [0.008, -0.024, -side * 0.48]),
          'leaf face',
        );
        shut++;
      }
    for (const door of [true, false]) {
      const hole = {
        x: 0,
        r: door ? 0.944 : 0.4,
        foot: door ? 0.9 : 1.67,
        spring: door ? 3.07 : 2.52,
        door,
        clear: true,
      };
      const part = layers();
      wall(part.ink, frame(0, 0), -2, 2, 0.2, () => 5, [hole]);
      for (let i = 1; i < 16; i++)
        for (const z of [-0.04, 0.09, 0.19, 0.24]) {
          const a = (i * Math.PI) / 16,
            lo = hole.r - 0.095,
            dx = Math.cos(a),
            dy = Math.sin(a);
          expect(
            pierced(
              [part.ink('out:rock')],
              [lo * dx, hole.spring + lo * dy, z],
              [0.19 * dx, 0.19 * dy, 0.003],
            ),
            'lined arch',
          );
          casing++;
        }
      // The bearing stones, NOT a second plaster surface, own both soffit/jamb.
      for (const g of [part.ink('out:plaster'), part.ink('room:plaster')])
        for (let k = 2; k < g.n.length; k += 3) expect(Math.abs(g.n[k]) > 0.999, 'duplicate plaster return');
    }
    for (const [x, , z, r] of beds)
      for (let i = 0; i < plan.steps.count; i++) {
        const zz = plan.steps.front + (i + 0.5) * plan.steps.run;
        expect(
          Math.abs(z - zz) > r + plan.steps.run / 2 + 0.07 ||
            Math.abs(x - plan.stepCenter(zz)) > plan.stepHalf(zz) + r + 0.08,
          'crock on stair',
        );
      }
    expect(clear === 33 && blocked === 27, 'rear vault / board control');
    return {
      apron,
      singleHead,
      portalJoints: arch,
      linedReturns: casing,
      closedHead: shut,
      clearOfRearWall: clear,
      sealedBoardJoints: blocked,
      controlSolid: hit(building, -1, 0.39, shell.end - 0.27, shell.end + 0.26),
    };
  });
}
