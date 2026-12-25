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
EYES = {'comp_fire': (88, 20), 'comp_water': (62, 14), 'comp_earth': (55, 17), 'comp_wind': (62, 18)}


def portrait(figure, eye):
    w, h = figure.size
    side = max(60, min(96, round(h * 0.62)))
    # The eye sits a little above the middle; the frame stays on the figure where the figure is large enough.
    x = min(max(round(eye[0] - side * 0.42), -2), max(-2, w + 2 - side)) if w > side else (w - side) // 2
    y = min(max(round(eye[1] - side * 0.42), -2), max(-2, h + 2 - side)) if h > side else h - side
    frame = Image.new('RGBA', (side, side))
    frame.paste(figure.crop((max(0, x), max(0, y), min(w, x + side), min(h, y + side))), (max(0, -x), max(0, -y)))
    # Averaging with the alpha multiplied in, so that the empty area does not darken the edge.
    return frame.convert('RGBa').resize((SIZE, SIZE), Image.LANCZOS).convert('RGBA')


if __name__ == '__main__':
    data = open(os.path.join(ROOT, 'js/data/battlescenes.js')).read()
    eyes = {m[1]: (int(m[2]), int(m[3])) for m in re.finditer(r"(\w+): \{ file: '\w+\.png', size: \[[^]]*\], eye: \[(\d+), (\d+)\]", data)}
    eyes.update(EYES)
    for name in sys.argv[1:] or eyes:
        figure = Image.open(os.path.join(ROOT, 'assets/scenes', name + '.png')).convert('RGBA')
        pack_png.save(portrait(figure, eyes[name]), os.path.join(ROOT, 'assets/icons', name + '.png'))
