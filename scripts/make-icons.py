#!/usr/bin/env python3
"""Draws Tactile's mark, a T built from keys, and every icon file made from it. Needs rsvg-convert.

The three keys across the top stand for the three computers Flow joins. Run from anywhere after changing the
drawing; the files in assets/ are what the app and the packages use.
"""
import io
import struct
import subprocess
from pathlib import Path

ASSETS = Path(__file__).resolve().parent.parent / 'assets'
RED, WHITE = '#ff2b3d', '#ffffff'
# Top row left to right, then down the stem. The middle of the top row is this computer.
KEYS = [(42, 42), (102, 42), (162, 42), (102, 102), (102, 162)]


def keys(size=52, at=KEYS, radius=15, fills=None):
    fills = fills or [WHITE, RED, WHITE, WHITE, WHITE]
    return ''.join(f'<rect x="{x}" y="{y}" width="{size}" height="{size}" rx="{radius}" fill="{fill}"/>'
                   for (x, y), fill in zip(at, fills))


def tile(inset, corner, scale, mark):
    side = 256 - 2 * inset
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">\n'
            '  <defs><linearGradient id="tile" x1="0" y1="0" x2="0" y2="1">'
            '<stop offset="0" stop-color="#2d3137"/><stop offset="1" stop-color="#0f1113"/></linearGradient></defs>\n'
            f'  <rect x="{inset}" y="{inset}" width="{side}" height="{side}" rx="{corner}" fill="url(#tile)"/>\n'
            f'  <g transform="translate(128 128) scale({scale}) translate(-128 -128)">{mark}</g>\n'
            '</svg>\n')


# Linux and anywhere else; Windows fills its square; macOS leaves the margin its Dock expects.
APP = tile(8, 56, 1, keys())
WINDOWS = tile(0, 30, 1.06, keys())
MACOS = tile(26, 46, 0.84, keys())
# At 16 to 24 pixels the keys are drawn larger, on whole pixels of the 16 grid, so that the gaps stay open.
SMALL = tile(0, 32, 1, keys(64, [(16, 16), (96, 16), (176, 16), (96, 96), (96, 176)], 10))
# One colour, which KDE repaints to suit the panel.
SYMBOLIC = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="32 32 192 192">\n'
            '  <style id="current-color-scheme">.ColorScheme-Text { color: #232629; }</style>\n'
            '  <g class="ColorScheme-Text">' + keys(fills=['currentColor'] * 5, radius=10) + '</g>\n'
            '</svg>\n')


def png(svg, size):
    return subprocess.run(['rsvg-convert', '-w', str(size), '-h', str(size)],
                          input=svg.encode(), capture_output=True, check=True).stdout


def ico(path):
    sizes = [16, 20, 24, 32, 40, 48, 64, 128, 256]
    images = [png(SMALL if s <= 24 else WINDOWS, s) for s in sizes]
    out = io.BytesIO()
    out.write(struct.pack('<HHH', 0, 1, len(sizes)))
    offset = 6 + 16 * len(sizes)
    for s, data in zip(sizes, images):
        out.write(struct.pack('<BBBBHHII', s % 256, s % 256, 0, 0, 1, 32, len(data), offset))
        offset += len(data)
    path.write_bytes(out.getvalue() + b''.join(images))


def icns(path):
    # The PNG kinds of the format: each name stands for a size in points at one or two pixels a point.
    kinds = [('icp4', 16), ('icp5', 32), ('ic11', 32), ('ic12', 64), ('ic07', 128), ('ic13', 256),
             ('ic08', 256), ('ic14', 512), ('ic09', 512), ('ic10', 1024)]
    body = b''
    for name, size in kinds:
        data = png(MACOS, size)
        body += name.encode() + struct.pack('>I', len(data) + 8) + data
    path.write_bytes(b'icns' + struct.pack('>I', len(body) + 8) + body)


if __name__ == '__main__':
    (ASSETS / 'icon.svg').write_text(APP)
    (ASSETS / 'icon-symbolic.svg').write_text(SYMBOLIC)
    (ASSETS / 'icon.png').write_bytes(png(APP, 512))
    ico(ASSETS / 'icon.ico')
    icns(ASSETS / 'icon.icns')
