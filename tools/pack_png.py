#!/usr/bin/env python3
"""Make PNG pictures as small as possible without changing one visible pixel (docs/SPEC-LOAD-SPEED.md).

Dev-only: the game never runs this. Needs Pillow and numpy.
  python3 tools/pack_png.py                 # everything in assets/icons and assets/scenes
  python3 tools/pack_png.py a.png b.png     # only these
tools/clean_sprite.py and tools/cut_icons.py save through save() already.

Pixel art has few colours, so one byte per pixel and a colour list do the work of four bytes per pixel.
A picture with more than 256 colours keeps four bytes.
"""
import glob
import io
import os
import sys
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')


def visible(im):
    """The pixels as RGBA, with the unseen colour of fully transparent ones cleared."""
    px = np.array(im.convert('RGBA'))
    px[px[..., 3] == 0] = 0
    return px


def pack(im):
    px = visible(im)
    colours, index = np.unique(px.reshape(-1, 4), axis=0, return_inverse=True)
    if len(colours) > 256:
        out, extra = Image.fromarray(px), {}
    else:
        order = np.argsort(colours[:, 3], kind='stable')  # see-through colours first keeps their list short
        place = np.empty(len(order), np.uint8)
        place[order] = np.arange(len(order))
        colours = colours[order]
        out = Image.fromarray(place[index.reshape(px.shape[:2])], 'P')
        out.putpalette(colours[:, :3].tobytes())
        clear = colours[:, 3][colours[:, 3] < 255]
        extra = {'transparency': clear.tobytes()} if len(clear) else {}
    data = io.BytesIO()
    out.save(data, 'PNG', optimize=True, **extra)
    if not np.array_equal(visible(Image.open(io.BytesIO(data.getvalue()))), px):
        raise ValueError('packing changed a pixel')
    return data.getvalue()


def save(im, path):
    data = pack(im)
    with open(path, 'wb') as f:
        f.write(data)


if __name__ == '__main__':
    paths = sys.argv[1:] or sorted(p for d in ('icons', 'scenes') for p in glob.glob(os.path.join(ROOT, 'assets', d, '*.png')))
    before = after = 0
    for path in paths:
        size = os.path.getsize(path)
        data = pack(Image.open(path))
        if len(data) < size:
            with open(path, 'wb') as f:
                f.write(data)
        before += size
        after += min(size, len(data))
    print('%d pictures: %d KB -> %d KB' % (len(paths), before // 1024, after // 1024))
