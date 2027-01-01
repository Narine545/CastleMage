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
    return {
      clearOfRearWall: clear,
      sealedBoardJoints: blocked,
      controlSolid: hit(building, -1, 0.39, shell.end - 0.27, shell.end + 0.26),
    };
  });
}
