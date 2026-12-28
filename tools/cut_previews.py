#!/usr/bin/env python3
"""Cut the small pictures of the Explore screen from the big ones (docs/SPEC-EXPLORE-PREVIEWS.md).

Dev-only: the game never runs this. Needs Pillow and node.
  python3 tools/cut_previews.py                  # every hunting area and town
  python3 tools/cut_previews.py eldor laik       # only these
Run it after a new or redrawn backdrop or town picture; tests/test_ui_explore.js fails while a preview is missing.
"""
import json
import os
import subprocess
import sys
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SCENES = os.path.join(ROOT, 'assets', 'scenes')
SIZE = (400, 225)  # [invented] twice a card's 200 px on a laptop, 2.3 times its 175 px on a phone
QUALITY = 74       # [invented] about 15 KB each

READ = """
global.window = global;
require(process.argv[1]);
const d = window.Game.Data.battleScenes, out = {};
for (const group of [d.areas, d.towns])
  for (const id in group) out[id] = { file: group[id].file, focus: group[id].focus || '50% 50%' };
console.log(JSON.stringify(out));
"""


def cut(place):
    im = Image.open(os.path.join(SCENES, place['file'])).convert('RGB')
    w, h = im.size
    fx, fy = (float(p.rstrip('%')) / 100 for p in place['focus'].split())
    cw, ch = min(w, h * SIZE[0] / SIZE[1]), min(h, w * SIZE[1] / SIZE[0])
    left, top = (w - cw) * fx, (h - ch) * fy
    return im.resize(SIZE, Image.LANCZOS, box=(left, top, left + cw, top + ch))


def main():
    data = os.path.abspath(os.path.join(ROOT, 'js', 'data', 'battlescenes.js'))
    places = json.loads(subprocess.check_output(['node', '-e', READ, data]))
    total = 0
    for name in sys.argv[1:] or places:
        path = os.path.join(SCENES, 'preview_' + name + '.webp')
        cut(places[name]).save(path, quality=QUALITY, method=6)
        total += os.path.getsize(path)
        print(name, os.path.getsize(path))
    print('total', total)


main()
