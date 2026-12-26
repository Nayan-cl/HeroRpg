#!/usr/bin/env python3
"""Make the 48x48 list icons of monsters and companions from their battle figures (docs/SPEC-ICONS.md).

Dev-only: the game never runs this. Needs Pillow. Run from anywhere:
  python3 tools/cut_portraits.py            # all
  python3 tools/cut_portraits.py eidas_echo # some
A small figure is shown whole; a large one as its head and shoulders, around the eye in js/data/battlescenes.js.
"""
import os
import re
import sys
from PIL import Image
import pack_png

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SIZE = 48
# Heads of the companions, whose data has no eye.
EYES = {'comp_fire': (32, 8), 'comp_water': (20, 8), 'comp_earth': (20, 8), 'comp_wind': (20, 8)}


def portrait(figure, eye):
    """A 48x48 cut at the figure's own size, so its pixels stay square."""
    w, h = figure.size
    # The eye sits left of and above the middle; the frame stays on the figure where it is large enough.
    x = min(max(round(eye[0] - SIZE * 0.42), -1), w + 1 - SIZE) if w > SIZE else (w - SIZE) // 2
    y = min(max(round(eye[1] - SIZE * 0.42), -1), h + 1 - SIZE) if h > SIZE else h - SIZE
    frame = Image.new('RGBA', (SIZE, SIZE))
    frame.paste(figure.crop((max(0, x), max(0, y), min(w, x + SIZE), min(h, y + SIZE))), (max(0, -x), max(0, -y)))
    return frame


if __name__ == '__main__':
    data = open(os.path.join(ROOT, 'js/data/battlescenes.js')).read()
    eyes = {m[1]: (int(m[2]), int(m[3])) for m in re.finditer(r"(\w+): \{ file: '\w+\.png', size: \[[^]]*\], feet: \d+, eye: \[(\d+), (\d+)\]", data)}
    eyes.update(EYES)
    for name in sys.argv[1:] or eyes:
        figure = Image.open(os.path.join(ROOT, 'assets/scenes', name + '.png')).convert('RGBA')
        pack_png.save(portrait(figure, eyes[name]), os.path.join(ROOT, 'assets/icons', name + '.png'))
