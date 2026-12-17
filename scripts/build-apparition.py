"""
Builds the hero apparition: a 3D point cloud of a rider and a motorcycle,
made from one photo.

The photo never ships with the site. This script reads it, cuts out the rider
and the motorcycle (rembg's IS-Net for the outline, MediaPipe to tell them
apart), builds a depth map (rounded silhouettes, the rider a step behind the
bike), samples points by brightness, and writes only those points to a small
binary file.

    uv run --python 3.12 --with mediapipe --with "rembg[cpu]" --with numpy --with pillow --with scipy \
        python scripts/build-apparition.py PHOTO [OUT] \
        --light 0.727,0.594 --exhaust 0.284,0.692 \
        --eyes 0.4755,0.3603,0.4882,0.3612 [--debug DIR]

--light, --exhaust and --eyes are the headlight, the exhaust tip and the rider's
eyes, as fractions of the photo's width and height (the eyes are found
automatically when the face is clear enough). OUT defaults to
src/assets/apparition.bin. The public MediaPipe models are downloaded once into
~/.cache/apparition (rembg keeps its own in ~/.rembg).

File layout (little-endian):
    4 bytes   magic "APP3"
    uint32    point count
    uint32    light count
    float32   x/y half-range R (positions are stored over [-R, R])
    float32   z min, z max
    float32   neck x, neck y, neck z (the head turns about this point)
    float32   top, bottom, left, right
    float32   exhaust x, y, z
    float32   sampling step in model units
    per light: float32 x, y, z, size
    per point: uint16 x, uint16 y, uint8 z, uint8 brightness, uint8 part
               (part: 0 motorcycle, 1 rider, 2 rider's head)

Model units: the scene is 5 units tall, origin at its centre. y points up, z
points towards the viewer.
"""

import argparse
import pathlib
import struct
import urllib.request

import cv2
import mediapipe as mp
import numpy as np
from mediapipe.tasks import python as mpt
from mediapipe.tasks.python import vision
from PIL import Image
from scipy import ndimage

MODELS = {
    "face": (
        "face_landmarker.task",
        "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
    ),
    "people": (
        "selfie_multiclass.tflite",
        "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite",
    ),
    "objects": (
        "deeplab_v3.tflite",
        "https://storage.googleapis.com/mediapipe-models/image_segmenter/deeplab_v3/float32/latest/deeplab_v3.tflite",
    ),
}

# Classes of the multiclass selfie model, and the two Pascal VOC classes we use.
BACKGROUND, HAIR, BODY_SKIN, FACE_SKIN, CLOTHES, OTHER = range(6)
VOC_MOTORBIKE, VOC_PERSON = 14, 15
PART_BIKE, PART_BODY, PART_HEAD = 0, 1, 2

SCENE_HEIGHT = 5.0
XY_RANGE = 6.0
WORK_WIDTH = 1100
RIDER_DEPTH = -0.38  # the rider stands behind the bike
RNG = np.random.default_rng(7)


def model_path(key):
    name, url = MODELS[key]
    cache = pathlib.Path.home() / ".cache" / "apparition"
    cache.mkdir(parents=True, exist_ok=True)
    path = cache / name
    if not path.exists():
        print(f"Downloading {name}")
        urllib.request.urlretrieve(url, path)
    return str(path)


def segment(rgb, key):
    segmenter = vision.ImageSegmenter.create_from_options(vision.ImageSegmenterOptions(
        base_options=mpt.BaseOptions(model_asset_path=model_path(key)), output_category_mask=True))
    image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
    return segmenter.segment(image).category_mask.numpy_view().copy().squeeze()


def face_landmarks(rgb):
    landmarker = vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(
        base_options=mpt.BaseOptions(model_asset_path=model_path("face")), num_faces=1))
    faces = landmarker.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)).face_landmarks
    if not faces:
        return None
    h, w = rgb.shape[:2]
    return np.array([[p.x * w, p.y * h] for p in faces[0]])


def largest_component(mask):
    labels, count = ndimage.label(mask)
    if count <= 1:
        return mask
    sizes = ndimage.sum(mask, labels, range(1, count + 1))
    return labels == (np.argmax(sizes) + 1)


def smoothstep(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def cutout(img):
    """The salient subject (rider and bike together), as a 0–255 mask."""
    from rembg import new_session, remove  # downloads its model on first use
    return np.asarray(remove(img, session=new_session("isnet-general-use"), only_mask=True))


def build(photo, light, exhaust, eyes_at=None, debug_dir=None):
    img = Image.open(photo).convert("RGB")
    img.thumbnail((WORK_WIDTH, WORK_WIDTH * 2))
    rgb = np.asarray(img)
    h, w = rgb.shape[:2]

    # The outline comes from a salient-object model (fine enough for mirrors and
    # spokes); the other two only decide which part is the rider.
    mask = largest_component(cutout(img) > 128)
    voc = segment(rgb, "objects")
    people = segment(rgb, "people")
    near_person = ndimage.binary_dilation(voc == VOC_PERSON, iterations=30)
    rider = ((people != BACKGROUND) & near_person) | (voc == VOC_PERSON)
    rider = ndimage.binary_fill_holes(largest_component(ndimage.binary_opening(rider, iterations=2)))
    rider &= mask
    bike = mask & ~rider

    rows = np.nonzero(mask.any(axis=1))[0]
    cols = np.nonzero(mask.any(axis=0))[0]
    unit = (rows[-1] - rows[0]) / SCENE_HEIGHT
    origin = np.array([(cols[0] + cols[-1]) / 2, (rows[0] + rows[-1]) / 2])
    to_x = lambda px: (px - origin[0]) / unit
    to_y = lambda py: -(py - origin[1]) / unit

    # The head: hair and face, from the selfie model, inside the rider.
    head = rider & ((people == HAIR) | (people == FACE_SKIN))
    head = largest_component(ndimage.binary_closing(head, iterations=3)) if head.any() else head
    lm = face_landmarks(rgb)
    if head.any():
        hy, hx = np.nonzero(head)
        neck_px = np.array([hx.mean(), hy.max() + 0.15 * (hy.max() - hy.min())])
    else:
        neck_px = origin
    if eyes_at:
        eyes = [(eyes_at[0] * w, eyes_at[1] * h), (eyes_at[2] * w, eyes_at[3] * h)]
    else:
        eyes = [] if lm is None else [lm[468], lm[473]]

    # ── Depth ─────────────────────────────────────────────────
    inside = lambda m: ndimage.distance_transform_edt(m) / unit
    rounded = lambda m, R: np.sqrt(np.clip(inside(m) / R, 0, 1) * (2 - np.clip(inside(m) / R, 0, 1))) * R
    depth = np.where(rider, rounded(rider, 0.3) + RIDER_DEPTH, rounded(bike, 0.22))
    depth = ndimage.gaussian_filter(depth, unit * 0.02)

    # ── Brightness ────────────────────────────────────────────
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    gray = cv2.createCLAHE(clipLimit=2.6, tileGridSize=(8, 8)).apply(gray).astype(np.float32) / 255
    lo, hi = np.percentile(gray[mask], [3, 99.5])
    lum = smoothstep((gray - lo) / (hi - lo))
    # Fine detail (spokes, bolts, folds) reads better traced than filled.
    smooth = ndimage.gaussian_filter(gray, 1.0)
    detail = np.hypot(ndimage.sobel(smooth, 0), ndimage.sobel(smooth, 1))
    detail = np.clip(detail / np.percentile(detail[mask], 96), 0, 1) ** 1.2
    lum = np.clip(lum * 0.75 + detail * 0.45, 0, 1)
    # A cold rim of light along every outline, like something lit from behind.
    lum = np.clip(lum + 0.55 * np.exp(-inside(mask) / 0.025), 0, 1)

    part = np.where(head, PART_HEAD, np.where(rider, PART_BODY, PART_BIKE)).astype(np.uint8)

    # ── Sampling ──────────────────────────────────────────────
    step = 1.6
    gy, gx = np.mgrid[0:h:step, 0:w:step]
    gx = (gx + RNG.uniform(-0.45, 0.45, gx.shape) * step).clip(0, w - 1)
    gy = (gy + RNG.uniform(-0.45, 0.45, gy.shape) * step).clip(0, h - 1)
    ix, iy = gx.astype(int), gy.astype(int)
    l = lum[iy, ix]
    floor = np.where(head[iy, ix], 0.3, 0.12)
    keep = mask[iy, ix] & (RNG.random(l.shape) < floor + (1 - floor) * l ** 1.15)
    pts = np.stack([to_x(gx[keep]), to_y(gy[keep]), depth[iy[keep], ix[keep]], l[keep], part[iy[keep], ix[keep]]], axis=1)

    def at(px, py, forward=0.0):
        px, py = float(np.clip(px, 0, w - 1)), float(np.clip(py, 0, h - 1))
        return [to_x(px), to_y(py), float(depth[int(py), int(px)]) + forward]

    lights = [at(light[0] * w, light[1] * h, 0.12) + [0.34]]
    lights += [at(e[0], e[1], 0.12) + [0.09] for e in eyes]
    meta = {
        "neck": [to_x(neck_px[0]), to_y(neck_px[1]), RIDER_DEPTH + 0.15],
        "top": float(pts[:, 1].max()),
        "bottom": float(pts[:, 1].min()),
        "left": float(pts[:, 0].min()),
        "right": float(pts[:, 0].max()),
        "exhaust": at(exhaust[0] * w, exhaust[1] * h, 0.05),
        "step": step / unit,
        "lights": lights,
    }

    if debug_dir:
        render_debug(pts, meta, rgb, mask, rider, pathlib.Path(debug_dir))
    return pts, meta


def render_debug(pts, meta, rgb, mask, rider, out):
    """Saves the cut-out and the cloud from three angles."""
    out.mkdir(parents=True, exist_ok=True)
    cut = rgb * 0.25
    cut[mask & ~rider] = cut[mask & ~rider] * 0.3 + np.array([255, 60, 60]) * 0.7
    cut[rider] = cut[rider] * 0.3 + np.array([60, 60, 255]) * 0.7
    Image.fromarray(cut.astype(np.uint8)).save(out / "apparition-mask.png")

    views = []
    for yaw in (-0.3, 0.0, 0.3):
        size, scale = 720, 135
        canvas = np.zeros((size, size), np.float32)
        x, y, z = pts[:, 0], pts[:, 1], pts[:, 2]
        xr = x * np.cos(yaw) + z * np.sin(yaw)
        zr = -x * np.sin(yaw) + z * np.cos(yaw)
        persp = 6 / (6 - zr)
        sx = (size / 2 + xr * scale * persp).astype(int)
        sy = (size / 2 - y * scale * persp).astype(int)
        ok = (sx >= 0) & (sx < size) & (sy >= 0) & (sy < size)
        np.add.at(canvas, (sy[ok], sx[ok]), 0.2 + 0.8 * pts[ok, 3])
        for lx, ly, lz, ls in meta["lights"]:
            cx = size / 2 + (lx * np.cos(yaw) + lz * np.sin(yaw)) * scale
            cy = size / 2 - ly * scale
            yy, xx = np.mgrid[0:size, 0:size]
            canvas += np.exp(-((xx - cx) ** 2 + (yy - cy) ** 2) / (2 * (ls * scale * 0.25) ** 2)) * 1.5
        views.append(np.clip(ndimage.gaussian_filter(canvas, 0.7) * 1.3, 0, 1))
    Image.fromarray((np.hstack(views) * 255).astype(np.uint8)).save(out / "apparition-views.png")


def write(pts, meta, path):
    q = lambda v, lo, hi, top: np.clip(np.round((v - lo) / (hi - lo) * top), 0, top)
    z_min, z_max = float(pts[:, 2].min()), float(pts[:, 2].max())
    header = struct.pack(
        "<4sII14f", b"APP3", len(pts), len(meta["lights"]), XY_RANGE, z_min, z_max, *meta["neck"],
        meta["top"], meta["bottom"], meta["left"], meta["right"], *meta["exhaust"], meta["step"])
    lights = struct.pack(f"<{4 * len(meta['lights'])}f", *[v for light in meta["lights"] for v in light])
    body = np.zeros(len(pts), dtype=[("x", "<u2"), ("y", "<u2"), ("z", "u1"), ("l", "u1"), ("p", "u1")])
    body["x"] = q(pts[:, 0], -XY_RANGE, XY_RANGE, 65535)
    body["y"] = q(pts[:, 1], -XY_RANGE, XY_RANGE, 65535)
    body["z"] = q(pts[:, 2], z_min, z_max, 255)
    body["l"] = q(pts[:, 3], 0, 1, 255)
    body["p"] = pts[:, 4]
    # Shuffle so any prefix of the file is an even sample of the whole scene.
    RNG.shuffle(body)
    path.write_bytes(header + lights + body.tobytes())
    print(f"Wrote {len(pts):,} points to {path} ({path.stat().st_size / 1024:.0f} KB)")
    print({k: np.round(v, 3) for k, v in meta.items()})


def pair(text):
    x, y = (float(v) for v in text.split(","))
    return x, y


def quad(text):
    values = [float(v) for v in text.split(",")]
    if len(values) != 4:
        raise argparse.ArgumentTypeError("expected x1,y1,x2,y2")
    return values


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("photo")
    parser.add_argument("out", nargs="?", default="src/assets/apparition.bin")
    parser.add_argument("--light", type=pair, required=True, help="headlight, as x,y fractions of the photo")
    parser.add_argument("--exhaust", type=pair, required=True, help="exhaust tip, as x,y fractions of the photo")
    parser.add_argument("--eyes", type=quad, help="the eyes, as x1,y1,x2,y2 fractions, when face detection misses them")
    parser.add_argument("--debug", help="folder for preview renders")
    args = parser.parse_args()
    points, info = build(args.photo, args.light, args.exhaust, args.eyes, args.debug)
    write(points, info, pathlib.Path(args.out))
