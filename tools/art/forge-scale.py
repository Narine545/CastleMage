"""Tileable planished iron for the fire baskets (numpy + Pillow with AVIF)."""
from pathlib import Path
import numpy as np
from PIL import Image

n = 384
rng = np.random.default_rng(30735)
y, x = np.mgrid[0:n, 0:n] / n


def cloud(cells):
    grid = rng.random((cells, cells))
    u, v = x * cells, y * cells
    i, j = u.astype(int), v.astype(int)
    u, v = u % 1, v % 1
    u, v = u*u*(3-2*u), v*v*(3-2*v)
    return sum(grid[(j+b) % cells, (i+a) % cells] * (u if a else 1-u) * (v if b else 1-v)
               for a in (0, 1) for b in (0, 1))


# Displaced shallow hammer strikes, azimuth and width changing between blows.
# The raised rims catch light on one side; the concave centres are cold grey.
relief = np.zeros((n, n))
for row in range(19):
    for col in range(23):
        dx = (x - (col + .5 + rng.uniform(-.38,.38))/23 + .5) % 1 - .5
        dy = (y - (row + .5 + rng.uniform(-.38,.38))/19 + .5) % 1 - .5
        a = rng.uniform(-1,1)
        d = ((dx*np.cos(a)+dy*np.sin(a))/.033)**2 + ((dy*np.cos(a)-dx*np.sin(a))/.042)**2
        relief -= np.maximum(0,1-d)**2 * rng.uniform(.48,1)
rough = cloud(41)*.55 + cloud(83)*.45
scale = cloud(5)*.45 + cloud(12)*.35 + rough*.2
relief += (rough-.5)*.48
slope = (np.roll(relief, 1,1)-np.roll(relief,-1,1))*.64 + (np.roll(relief,1,0)-np.roll(relief,-1,0))*.36
value = 84 + 46*scale + 111*slope + 17*relief + 15*rough
oxide = np.clip((scale-.49)*4.1,0,1)
blue = np.clip((.46-scale)*4,0,1)
rgb = np.stack([value+32*oxide-9*blue, value+6*oxide+1*blue, value-9*oxide+12*blue], axis=-1)
Image.fromarray(np.uint8(np.clip(rgb,0,255))).save(Path(__file__).resolve().parents[2]/'public/textures/hearth_forge.avif',quality=81)
