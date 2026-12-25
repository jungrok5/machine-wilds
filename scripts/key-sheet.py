#!/usr/bin/env python3
"""machine-wilds · key-sheet.py: key frames laid side by side, each with its name, to look a cut over before the long render.
  python3 scripts/key-sheet.py <out.jpg> <columns> <frame.jpg> …"""
import math, os, sys
from PIL import Image, ImageDraw
out, cols, files = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
W, H = 640, 360; sheet = Image.new('RGB', (W * cols, H * math.ceil(len(files) / cols)))
for i, p in enumerate(files):
    im = Image.open(p).convert('RGB').resize((W, H), Image.LANCZOS); ImageDraw.Draw(im).text((8, 8), os.path.basename(p)[:-4].replace('key-', ''), fill='white')
    sheet.paste(im, (i % cols * W, i // cols * H))
sheet.save(out, quality=88)
