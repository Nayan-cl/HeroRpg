#!/usr/bin/env python3
"""Turn a generated figure on a flat magenta background into a battle-scene sprite (assets/scenes/).

Dev-only: the game never runs this. Needs Pillow and numpy.
  python3 tools/clean_sprite.py raw.png out.png --width 166     # or --scale 5.34 (raw pixels per sprite pixel)

It cuts the background, shrinks the figure onto one even pixel grid with hard edges, redraws the dark
outline and reduces the colours. Rules for size and style: docs/SPEC-BATTLE-SCENE.md section 3.
"""
import argparse
import numpy as np
from PIL import Image

OUTLINE = (16, 13, 20)

p = argparse.ArgumentParser()
p.add_argument('raw')
p.add_argument('out')
g = p.add_mutually_exclusive_group(required=True)
g.add_argument('--width', type=int)
g.add_argument('--scale', type=float)
p.add_argument('--colours', type=int, default=56)
a = p.parse_args()

src = np.asarray(Image.open(a.raw).convert('RGB')).astype(np.float32)
r, gr, b = src[..., 0], src[..., 1], src[..., 2]
solid = ~((r > 150) & (b > 150) & (gr < 100) & (np.abs(r - b) < 70))
ys, xs = np.where(solid)
box = (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1))
src, solid = src[box], solid[box]
w = a.width or round(src.shape[1] / a.scale)
h = round(w * src.shape[0] / src.shape[1])


def shrink(plane):
    return np.asarray(Image.fromarray(plane.astype(np.float32)).resize((w, h), Image.BOX))


cover = shrink(solid)
rgb = np.stack([shrink(src[..., i] * solid) for i in range(3)], -1) / np.maximum(cover, 1e-3)[..., None]
inside = cover > 0.5
mean = rgb[inside].mean(0)
rgb = np.clip((rgb - mean) * 1.12 + mean, 0, 255)  # averaging flattens contrast a little; put it back
pad = np.pad(inside, 1)
edge = inside & ~(pad[:-2, 1:-1] & pad[2:, 1:-1] & pad[1:-1, :-2] & pad[1:-1, 2:])
tint = np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1]  # what is left of the magenta
rgb[(edge & ((rgb.mean(-1) < 120) | (tint > 20))) | (inside & (tint > 30))] = OUTLINE
im = Image.fromarray(np.dstack([rgb, inside * 255]).astype(np.uint8), 'RGBA')
out = im.convert('RGB').quantize(a.colours, method=0, kmeans=4, dither=0).convert('RGB')
out.putalpha(im.getchannel('A'))
out.save(a.out)
print(a.out, out.size)
