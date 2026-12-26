"""Crops a picture into a card background: python3 tools/crop-scene.py picture.jpg name X Y WIDTH (5:3, saved to public/scenes)."""
import io, os, sys
from PIL import Image, ImageCms, ImageOps
f, name, x, y, w = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
im = ImageOps.exif_transpose(Image.open(f)); icc = im.info.get("icc_profile"); im = im.convert("RGB")
if icc: im = ImageCms.profileToProfile(im, ImageCms.ImageCmsProfile(io.BytesIO(icc)), ImageCms.createProfile("sRGB"))
out = f"{os.path.dirname(os.path.dirname(os.path.abspath(__file__)))}/public/scenes/{name}.webp"
im.crop((x, y, x + w, y + round(w * .6))).resize((640, 384), Image.LANCZOS).save(out, quality=86, method=6); print(out)
