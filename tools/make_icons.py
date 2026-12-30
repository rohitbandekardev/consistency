"""Writes icon-180.png and icon-512.png using only the standard library."""
import struct, zlib

# 5 columns x 5 rows of the same ledger cells the app draws. 0=empty, 1..3=filled.
GRID = [
    [1, 2, 3, 3, 3],
    [0, 1, 3, 3, 3],
    [2, 3, 3, 0, 3],
    [1, 3, 3, 3, 3],
    [0, 2, 3, 3, 3],
]
SHADE = {0: 38, 1: 90, 2: 150, 3: 245}

def png(size, path):
    pad, gap = size * 0.16, size * 0.025
    cell = (size - 2 * pad - 4 * gap) / 5
    rows = []
    for y in range(size):
        row = bytearray([0])
        for x in range(size):
            v = 0  # background
            gx, gy = (x - pad) / (cell + gap), (y - pad) / (cell + gap)
            ix, iy = int(gx), int(gy)
            if gx >= 0 and gy >= 0 and ix < 5 and iy < 5:
                if (gx - ix) * (cell + gap) < cell and (gy - iy) * (cell + gap) < cell:
                    v = SHADE[GRID[iy][ix]]
            row += bytes([v, v, v])
        rows.append(bytes(row))
    raw = b"".join(rows)
    def chunk(t, d):
        c = struct.pack(">I", len(d)) + t + d
        return c + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)
    data = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)) \
        + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")
    open(path, "wb").write(data)

import os
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
png(180, os.path.join(OUT, "icon-180.png"))
png(512, os.path.join(OUT, "icon-512.png"))
