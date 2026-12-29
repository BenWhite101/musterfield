"""Cuts a sheet of characters on a plain white background into square, see-through card pictures.

  python3 tools/cut-sheet.py sheet.jpg caesar,alexander,wallace OUT_DIR [--holes 87,175] [--base genghis=1214]

Names go left to right, top row first. Captions under the pictures are ignored. Look at OUT_DIR/_gaps.png first: any
numbered pink patch that should be see-through (between an arm and a body, say) goes in --holes. --base cuts a picture
off at that y, so a bow or a shield hanging lower than the body doesn't leave them floating above their name.
--glow 600,300,900,760 turns the soft light round a flame inside that box into see-through light, not a cream blob.
Then copy the good ones into public/warriors/. Needs opencv-python, numpy and Pillow.
"""
import argparse, io, os
import cv2, numpy as np
from PIL import Image, ImageCms, ImageOps

p = argparse.ArgumentParser(); p.add_argument("sheet"); p.add_argument("names"); p.add_argument("out"); p.add_argument("--holes", default=""); p.add_argument("--base", nargs="*", default=[]); p.add_argument("--glow", default="")
o = p.parse_args(); names = o.names.split(","); holes = [int(x) for x in o.holes.split(",") if x]; base = {k: int(v) for k, v in (b.split("=") for b in o.base)}
os.makedirs(o.out, exist_ok=True); S = 360

im = ImageOps.exif_transpose(Image.open(o.sheet)); icc = im.info.get("icc_profile"); im = im.convert("RGB")
if icc: im = ImageCms.profileToProfile(im, ImageCms.ImageCmsProfile(io.BytesIO(icc)), ImageCms.createProfile("sRGB"))
a0 = np.array(im); H, W = a0.shape[:2]; lo = a0.min(2)

# Everything pale that touches the edge is background. Pale patches inside a figure are only cut if you say so.
n, l, st, c = cv2.connectedComponentsWithStats((lo > 232).astype(np.uint8))
edge = set(np.unique(np.r_[l[0], l[-1], l[:, 0], l[:, -1]])) - {0}; bg = np.isin(l, list(edge) + holes)
v = a0[..., ::-1].copy(); v[bg] = (150, 190, 120)
for i in range(1, n):
    if i in edge or i in holes or st[i, 4] < 40 or a0[l == i].mean() < 247: continue
    v[l == i] = (255, 0, 255); cv2.putText(v, str(i), (int(c[i][0]) + 8, int(c[i][1])), 0, .7, (0, 0, 255), 2)
cv2.imwrite(f"{o.out}/_gaps.png", v)

# A glow fades from white, so it's whatever pale warm colour joins on to the background, up to the flame's own outline.
glow = np.zeros((H, W), bool)
if o.glow:
    x1, y1, x2, y2 = map(int, o.glow.split(",")); box = np.zeros((H, W), bool); box[y1:y2, x1:x2] = True
    warm = bg | (box & (a0[..., 0] > 238) & (a0[..., 1] > 205) & (a0[..., 2] > 130)); g = cv2.connectedComponents(warm.astype(np.uint8))[1]
    glow = box & np.isin(g, np.unique(g[bg])) & warm; bg &= ~glow

# Soften the outline and take the white back out of it.
near = cv2.dilate(bg.astype(np.uint8), np.ones((5, 5))) > 0; a = np.where(bg, 0, 1.0); rim = near & ~bg
a[rim] = np.clip((250 - lo[rim].astype(float)) / 190, 0, 1); A = np.maximum(a, .05)[..., None]
if o.glow: a[glow] = np.clip((255 - a0[glow][:, 2].astype(float)) / 150, 0, 1)
rgb = a0.astype(np.float32); rgb = np.where(rim[..., None], np.clip((rgb - 255 * (1 - A)) / A, 0, 255), rgb); rgb[glow] = (255, 196, 105)

t = cv2.connectedComponentsWithStats((a > .12).astype(np.uint8)); big = sorted(range(1, t[0]), key=lambda i: -t[2][i, 4])[:len(names)]
big.sort(key=lambda i: (t[2][i, 1] + t[2][i, 3] / 2 > H / 2, t[3][i][0]))
for name, i in zip(names, big):
    x, y, w, h = map(int, t[2][i, :4]); own = (t[1] == i).astype(np.uint8)
    for j in range(1, t[0]):
        if j not in big and t[2][j, 4] > 12 and x < t[3][j][0] < x + w and y < t[3][j][1] < y + h: own |= (t[1] == j).astype(np.uint8)
    aa = a * cv2.dilate(own, np.ones((5, 5)))
    if name in base: aa[base[name]:] = 0
    ys, xs = np.where(aa > .1); q = Image.fromarray(np.dstack([rgb, aa * 255]).astype(np.uint8)).convert("RGBa").crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    s = min(352 / q.height, 352 / q.width); q = q.resize((round(q.width * s), round(q.height * s)), Image.LANCZOS).convert("RGBA")
    card = Image.new("RGBA", (S, S)); card.paste(q, ((S - q.width) // 2, S - q.height - 4)); card.save(f"{o.out}/{name}.webp", quality=92, method=6); print(name, (x, y, w, h))
