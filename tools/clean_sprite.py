#!/usr/bin/env python3
"""Turn a generated picture on a flat magenta or green background into a sprite (assets/scenes/, assets/icons/).

Dev-only: the game never runs this. Needs Pillow and numpy.
  python3 tools/clean_sprite.py raw.png out.png --width 166     # or --scale 5.34 (raw pixels per sprite pixel)
tools/cut_icons.py uses clean() for the icon sheets.

It cuts the background, shrinks the figure onto one even pixel grid with hard edges, redraws the dark
outline and reduces the colours. Rules for size and style: docs/SPEC-BATTLE-SCENE.md section 3.
"""
import argparse
import numpy as np
from PIL import Image
import pack_png

OUTLINE = (16, 13, 20)


def background(src, key):
    r, g, b = src[..., 0], src[..., 1], src[..., 2]
    if key == 'green':
        return (g > 150) & (r < 110) & (b < 110)
    return (r > 150) & (b > 150) & (g < 100) & (np.abs(r - b) < 70)


def clean(image, width=None, scale=None, colours=56, key='magenta', inner=30):
    src = np.asarray(image.convert('RGB')).astype(np.float32)
    solid = ~background(src, key)
    ys, xs = np.where(solid)
    box = (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1))
    src, solid = src[box], solid[box]
    w = width or round(src.shape[1] / scale)
    h = max(1, round(w * src.shape[0] / src.shape[1]))

    def shrink(plane):
        return np.asarray(Image.fromarray(plane.astype(np.float32)).resize((w, h), Image.BOX))

    cover = shrink(solid)
    rgb = np.stack([shrink(src[..., i] * solid) for i in range(3)], -1) / np.maximum(cover, 1e-3)[..., None]
    inside = cover > 0.5
    mean = rgb[inside].mean(0)
    rgb = np.clip((rgb - mean) * 1.12 + mean, 0, 255)  # averaging flattens contrast a little; put it back
    # inner: how much of the background colour marks a pixel inside the figure as left over; raise it for
    # dark red cloth, which looks like magenta to this check.
    pad = np.pad(inside, 1)
    edge = inside & ~(pad[:-2, 1:-1] & pad[2:, 1:-1] & pad[1:-1, :-2] & pad[1:-1, 2:])
    # What is left of the background colour. Green is also a colour of leaves, so there only the edge counts.
    if key == 'green':
        spill = edge & (rgb[..., 1] - np.maximum(rgb[..., 0], rgb[..., 2]) > 40)
    else:
        tint = np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1]
        spill = (edge & (tint > 20)) | (inside & (tint > inner)) | \
            (inside & (tint > 50) & (np.abs(rgb[..., 0] - rgb[..., 2]) < 45))
    rgb[(edge & (rgb.mean(-1) < 120)) | spill] = OUTLINE
    im = Image.fromarray(np.dstack([rgb, inside * 255]).astype(np.uint8), 'RGBA')
    out = im.convert('RGB').quantize(colours, method=0, kmeans=4, dither=0).convert('RGB')
    out.putalpha(im.getchannel('A'))
    return out


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('raw')
    p.add_argument('out')
    g = p.add_mutually_exclusive_group(required=True)
    g.add_argument('--width', type=int)
    g.add_argument('--scale', type=float)
    p.add_argument('--colours', type=int, default=56)
    p.add_argument('--key', choices=['magenta', 'green'], default='magenta')
    a = p.parse_args()
    out = clean(Image.open(a.raw), a.width, a.scale, a.colours, a.key)
    pack_png.save(out, a.out)
    print(a.out, out.size)
