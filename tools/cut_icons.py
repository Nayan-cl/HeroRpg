#!/usr/bin/env python3
"""Cut a generated sheet of 4 by 4 icons into 48x48 icons (assets/icons/).

Dev-only: the game never runs this. Needs Pillow, numpy and scipy.
  python3 tools/cut_icons.py sheet.png outdir --names id1,id2,...   # --key green for a green background
  --coarse for icons drawn on a 24x24 grid, each drawn pixel saved as 2x2 (docs/SPEC-ICONS.md, currency icons)

Names are in reading order. Give fewer than 16 when the last cells are empty.
"""
import argparse
import os
import numpy as np
from PIL import Image
from scipy import ndimage
import pack_png
from clean_sprite import background, clean

SIZE, FILL = 48, 46
KEYS = {'magenta': (255, 0, 255), 'green': (0, 255, 0)}


def cut(sheet, names, key='magenta', coarse=False):
    a = np.asarray(sheet.convert('RGB'))
    parts, count = ndimage.label(~background(a.astype(np.float32), key), np.ones((3, 3)))
    h, w = parts.shape
    sizes = np.bincount(parts.ravel())
    centres = ndimage.center_of_mass(np.ones_like(parts), parts, range(1, count + 1))
    # A picture may lean over its grid line, so every part goes to the cell its centre lies in.
    cell = np.full(count + 1, -1)
    for i, (y, x) in enumerate(centres, 1):
        if sizes[i] >= 40:
            cell[i] = int(y * 4 // h) * 4 + int(x * 4 // w)
    owner = cell[parts]
    size, fill = (SIZE // 2, SIZE // 2) if coarse else (SIZE, FILL)
    icons = []
    for i, name in enumerate(names):
        own = owner == i
        ys, xs = np.where(own)
        cw, ch = xs.max() - xs.min() + 1, ys.max() - ys.min() + 1
        if max(cw / w, ch / h) > 0.3:
            print('warning: two pictures touch at', name)
        art = clean(Image.fromarray(np.where(own[..., None], a, KEYS[key]).astype(np.uint8)),
                    width=max(1, round(fill * cw / max(cw, ch))), colours=28, key=key)
        icon = Image.new('RGBA', (size, size))
        icon.paste(art, ((size - art.width) // 2, (size - art.height) // 2))
        icons.append((name, icon.resize((SIZE, SIZE), Image.NEAREST)))
    return icons


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('sheet')
    p.add_argument('outdir')
    p.add_argument('--names', required=True)
    p.add_argument('--key', choices=['magenta', 'green'], default='magenta')
    p.add_argument('--coarse', action='store_true')
    a = p.parse_args()
    for name, icon in cut(Image.open(a.sheet), a.names.split(','), a.key, a.coarse):
        pack_png.save(icon, os.path.join(a.outdir, name + '.png'))
