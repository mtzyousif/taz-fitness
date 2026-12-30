#!/usr/bin/env python3
"""Render a filled three-quarter view of a body and draw two acromion levels on it.

The question this answers: at phone size, is the difference between the measured acromion height and
its target visible on this figure? It is a visibility test, not a shape comparison - the reference is a
table of measurements (ANSUR II is 4,082 bodies measured with tape, caliper and anthropometer), so there
is no reference mesh to render against and "does this shoulder differ from the reference shape" is out
of scope by construction.

    python3 tools/rebuild/acromion_test.py body.glb measured_mm target_mm out.png

Rasterised with a z-buffer, one Lambert light, matte, no texture: the outline is what the question is
about, and a point cloud has gaps wider than the difference being tested.
"""
import json, struct, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

BASE = np.array([0.84, 0.78, 0.72])
LIGHT = np.array([-0.35, 0.55, 1.0]); LIGHT = LIGHT / np.linalg.norm(LIGHT)
THETA = np.radians(35.0)          # three-quarter view; y stays vertical so height lines stay horizontal


def load_glb(path):
    b = open(path, 'rb').read()
    off, js, bin_ = 12, None, None
    while off < len(b):
        ln, ty = struct.unpack_from('<II', b, off)
        c = b[off + 8:off + 8 + ln]
        if ty == 0x4E4F534A: js = json.loads(c)
        elif ty == 0x004E4942: bin_ = c
        off += 8 + ln

    def acc(i):
        a = js['accessors'][i]; bv = js['bufferViews'][a['bufferView']]
        n = {'VEC3': 3, 'SCALAR': 1}[a['type']]
        ct = {5126: ('f', 4), 5125: ('I', 4), 5123: ('H', 2)}[a['componentType']]
        st = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        return np.array([struct.unpack_from('<' + ct[0] * n, bin_, st + k * n * ct[1])
                         for k in range(a['count'])])

    P, N, T = [], [], []
    base = 0
    for m in js['meshes']:
        for pr in m['primitives']:
            pos = acc(pr['attributes']['POSITION']) * 1000.0
            nor = acc(pr['attributes']['NORMAL']) if 'NORMAL' in pr['attributes'] else None
            idx = [x[0] for x in acc(pr['indices'])]
            P.append(pos)
            N.append(nor if nor is not None else np.zeros_like(pos))
            T += [(idx[i] + base, idx[i + 1] + base, idx[i + 2] + base) for i in range(0, len(idx), 3)]
            base += len(pos)
    return np.vstack(P), np.vstack(N), np.array(T)


def project(P):
    c, s = np.cos(THETA), np.sin(THETA)
    u = P[:, 0] * c + P[:, 2] * s
    v = P[:, 1]
    d = -P[:, 0] * s + P[:, 2] * c
    return u, v, d


def render(P, N, T, width_px, ulim, vlim, fname):
    u, v, d = project(P)
    h_px = int(round((vlim[1] - vlim[0]) / (ulim[1] - ulim[0]) * width_px))
    img = np.ones((h_px, width_px, 3), dtype=np.float32)
    zbuf = np.full((h_px, width_px), -1e9, dtype=np.float32)
    sx = width_px / (ulim[1] - ulim[0])
    sy = h_px / (vlim[1] - vlim[0])
    px = (u - ulim[0]) * sx
    py = (vlim[1] - v) * sy
    # face normals in view space, light in view space
    Lv = np.array([LIGHT[0] * np.cos(THETA) + LIGHT[2] * np.sin(THETA), LIGHT[1],
                   -LIGHT[0] * np.sin(THETA) + LIGHT[2] * np.cos(THETA)])
    A = np.stack([px[T[:, 0]], py[T[:, 0]], -d[T[:, 0]]], 1)
    B = np.stack([px[T[:, 1]], py[T[:, 1]], -d[T[:, 1]]], 1)
    C = np.stack([px[T[:, 2]], py[T[:, 2]], -d[T[:, 2]]], 1)
    # shade from the file's own vertex normals, averaged per face and rotated into view space.
    # Flat face normals were used at first and they invented dark patches: a 27k-triangle surface
    # shaded per facet has facets facing away from a single light, and those read as blotches. The
    # mesh's normals are smooth and its orientation is consistent (see the document), so the file is
    # the authority and the shading follows it. Two-sided, because a closed surface seen from outside
    # should never be black.
    nv = N[T[:, 0]] + N[T[:, 1]] + N[T[:, 2]]
    n = np.stack([nv[:, 0] * np.cos(THETA) + nv[:, 2] * np.sin(THETA), nv[:, 1],
                  -nv[:, 0] * np.sin(THETA) + nv[:, 2] * np.cos(THETA)], 1)
    nrm = np.linalg.norm(n, axis=1, keepdims=True); nrm[nrm == 0] = 1
    n = n / nrm
    shade = np.abs(n @ Lv) * 0.70 + 0.30
    order = np.argsort(-((A[:, 2] + B[:, 2] + C[:, 2]) / 3.0))  # far first, painter's as a tie-break
    for i in order:
        a, b_, c_ = A[i], B[i], C[i]
        x0 = max(int(np.floor(min(a[0], b_[0], c_[0]))), 0); x1 = min(int(np.ceil(max(a[0], b_[0], c_[0]))), width_px - 1)
        y0 = max(int(np.floor(min(a[1], b_[1], c_[1]))), 0); y1 = min(int(np.ceil(max(a[1], b_[1], c_[1]))), h_px - 1)
        if x1 < x0 or y1 < y0:
            continue
        xs = np.arange(x0, x1 + 1) + 0.5; ys = np.arange(y0, y1 + 1) + 0.5
        X, Y = np.meshgrid(xs, ys)
        den = (b_[1] - c_[1]) * (a[0] - c_[0]) + (c_[0] - b_[0]) * (a[1] - c_[1])
        if abs(den) < 1e-12:
            continue
        w0 = ((b_[1] - c_[1]) * (X - c_[0]) + (c_[0] - b_[0]) * (Y - c_[1])) / den
        w1 = ((c_[1] - a[1]) * (X - c_[0]) + (a[0] - c_[0]) * (Y - c_[1])) / den
        w2 = 1.0 - w0 - w1
        m = ((w0 >= 0) & (w1 >= 0) & (w2 >= 0)) | ((w0 <= 0) & (w1 <= 0) & (w2 <= 0))
        if not m.any():
            continue
        z = w0 * a[2] + w1 * b_[2] + w2 * c_[2]
        sub_z = zbuf[y0:y1 + 1, x0:x1 + 1]
        m &= z > sub_z
        if not m.any():
            continue
        sub_z[m] = z[m]
        img[y0:y1 + 1, x0:x1 + 1][m] = BASE * shade[i]
    return Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)), (px, py, sx, sy, ulim, vlim)


def draw_levels(im, meas, target, geom, note, margin=104):
    px, py, sx, sy, ulim, vlim = geom
    fig_w = im.width
    sheet = Image.new('RGB', (fig_w + margin, im.height + 16), 'white')
    sheet.paste(im.convert('RGB'), (0, 0))
    d = ImageDraw.Draw(sheet)
    try:
        f = ImageFont.load_default(size=11)
    except TypeError:
        f = ImageFont.load_default()
    yt = (vlim[1] - target) * sy
    ym = (vlim[1] - meas) * sy
    # labels stacked in the margin so the two numbers are never on top of each other
    rows = sorted(((yt, target, (27, 127, 58), 'target'), (ym, meas, (176, 32, 32), 'measured')),
                  key=lambda r: r[0])
    ly = -1e9
    for y, val, col, tag in rows:
        ly = max(y, ly + 15)          # keep the order of the lines and never let two labels meet
        d.line([(0, y), (fig_w - 1, y)], fill=col, width=1)
        d.line([(fig_w - 1, y), (fig_w + 10, ly)], fill=col, width=1)
        d.text((fig_w + 13, ly), '%s %0.1f' % (tag, val), fill=col, font=f, anchor='lm')
    d.text((4, im.height + 2), note, fill=(40, 40, 40), font=f)
    return sheet


def main():
    glb, meas, target, out = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), sys.argv[4]
    P, N, T = load_glb(glb)
    full, g1 = render(P, N, T, 320, (-560, 560), (0, 1716), None)
    full = draw_levels(full, meas, target, g1, 'full body, 320 px, 1716 mm')
    zoom, g2 = render(P, N, T, 320, (-330, 330), (1230, 1500), None)
    zoom = draw_levels(zoom, meas, target, g2, 'shoulder, 320 px wide, 660 mm across')
    gap = max(full.height, zoom.height)
    sheet = Image.new('RGB', (full.width + 12 + zoom.width, gap), 'white')
    sheet.paste(full, (0, 0)); sheet.paste(zoom, (full.width + 12, 0))
    sheet.save(out)
    sx_full = 320.0 / 1120.0      # the full panel is 320 px across the body's 1120 mm arm span
    sx_zoom = 320.0 / 660.0
    print('%s  %dx%d  measured %.1f target %.1f' % (out, sheet.width, sheet.height, meas, target))
    print('  full-body panel: 320 px across the body\'s %.0f mm arm span -> %.4f px/mm; the figure is '
          '%.0f px tall for 1716 mm; gap %.1f mm = %.1f px'
          % (1120.0, sx_full, 1716.0 * sx_full, abs(meas - target), abs(meas - target) * sx_full))
    print('  shoulder panel:   320 px across %.0f mm -> %.4f px/mm; gap %.1f mm = %.1f px'
          % (660.0, sx_zoom, abs(meas - target), abs(meas - target) * sx_zoom))


if __name__ == '__main__':
    main()
