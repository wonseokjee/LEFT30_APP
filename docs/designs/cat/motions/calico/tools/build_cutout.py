"""Extract the Seedance calico walk from its uneven green background.

Requires ffmpeg, ffprobe, NumPy, SciPy, and Pillow. Run from any directory.
The source MOV is never modified.
"""

from pathlib import Path
import json
import subprocess

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, label


HERE = Path(__file__).resolve().parent
SOURCE = HERE.parent / "day/tail_up/walk/videos/walk_right_v1.mov"
OUTPUT = HERE / "../day/tail_up/walk/videos/walk_right_v1_cutout.webm"
APP_OUTPUT = HERE / "../day/tail_up/walk/videos/walk_right_v1_cutout_3x.webm"
PREVIEW = HERE.parent / "day/tail_up/walk/videos/preview_cutout_70dp_light_dark.png"
FIRST_FRAME = 2  # Frames 0 and 1 have a white background.


def probe():
    result = subprocess.check_output(
        ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
         "stream=width,height,r_frame_rate,nb_frames", "-of", "json", str(SOURCE)],
        text=True,
    )
    stream = json.loads(result)["streams"][0]
    assert stream["r_frame_rate"] == "24/1"
    return int(stream["width"]), int(stream["height"]), int(stream["nb_frames"])


def background_model(rgb):
    """Fit a smooth RGB surface to green pixels sampled across the frame."""
    h, w = rgb.shape[:2]
    step = 24
    ys, xs = np.mgrid[step // 2:h:step, step // 2:w:step]
    samples = rgb[ys, xs].astype(np.float32)
    green = (samples[:, :, 1] > samples[:, :, 0] * 1.45 + 30) & (
        samples[:, :, 1] > samples[:, :, 2] * 1.45 + 30
    )
    x = (xs[green] / w) * 2 - 1
    y = (ys[green] / h) * 2 - 1
    basis = np.stack((np.ones_like(x), x, y, x * x, x * y, y * y), axis=1)
    coeff, *_ = np.linalg.lstsq(basis, samples[green], rcond=None)
    yy, xx = np.mgrid[:h, :w]
    xx = xx.astype(np.float32) * (2 / w) - 1
    yy = yy.astype(np.float32) * (2 / h) - 1
    bg = (coeff[0] + coeff[1] * xx[..., None] + coeff[2] * yy[..., None]
          + coeff[3] * (xx * xx)[..., None]
          + coeff[4] * (xx * yy)[..., None]
          + coeff[5] * (yy * yy)[..., None])
    return np.clip(bg, 0, 255)


def key_frame(rgb):
    src = rgb.astype(np.float32)
    bg = background_model(rgb)
    excess = src[:, :, 1] - np.maximum(src[:, :, 0], src[:, :, 2])
    bg_excess = bg[:, :, 1] - np.maximum(bg[:, :, 0], bg[:, :, 2])
    alpha = np.clip(1 - excess / np.maximum(bg_excess, 1), 0, 1)
    alpha = gaussian_filter(alpha, 0.55)
    # The encoded green has local color noise. Keep only pixels close to the
    # main, nearly opaque silhouette; this also retains attached whiskers.
    confident = alpha > 0.94
    labels, _ = label(confident)
    sizes = np.bincount(labels.ravel())
    sizes[0] = 0
    main = labels == sizes.argmax()
    distance, indices = distance_transform_edt(~main, return_indices=True)
    alpha[distance > 6] = 0
    alpha[alpha < 0.16] = 0
    alpha[alpha > 0.985] = 1
    a = alpha[:, :, None]
    fg = (src - (1 - a) * bg) / np.maximum(a, 0.16)
    nearest = src[indices[0], indices[1]]
    edge_mix = np.clip((0.9 - alpha) / 0.6, 0, 1)[:, :, None]
    fg = fg * (1 - edge_mix) + nearest * edge_mix
    fg[alpha == 0] = 0
    rgba = np.empty((*rgb.shape[:2], 4), dtype=np.uint8)
    rgba[:, :, :3] = np.clip(fg, 0, 255).astype(np.uint8)
    rgba[:, :, 3] = np.round(alpha * 255).astype(np.uint8)
    return rgba


def main():
    w, h, count = probe()
    preview_frames = []
    decoder = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-i", str(SOURCE), "-map", "0:v:0",
         "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
        stdout=subprocess.PIPE,
    )
    encoder = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba",
         "-s", f"{w}x{h}", "-r", "24", "-i", "-", "-an", "-c:v", "libvpx-vp9",
         "-pix_fmt", "yuva420p", "-auto-alt-ref", "0", "-b:v", "0",
         "-crf", "30", "-deadline", "good", "-cpu-used", "3", str(OUTPUT)],
        stdin=subprocess.PIPE,
    )
    frame_bytes = w * h * 3
    try:
        for i in range(count):
            data = decoder.stdout.read(frame_bytes)
            if len(data) != frame_bytes:
                raise RuntimeError(f"Incomplete source frame {i}")
            if i < FIRST_FRAME:
                continue
            rgb = np.frombuffer(data, dtype=np.uint8).reshape(h, w, 3)
            rgba = key_frame(rgb)
            encoder.stdin.write(rgba.tobytes())
            if i in (2, 32, 62, 92, 120):
                preview_frames.append(Image.fromarray(rgba).resize(
                    (86, 70), Image.Resampling.LANCZOS))
            if i % 24 == 0:
                print(f"processed frame {i}/{count - 1}", flush=True)
    finally:
        encoder.stdin.close()
        decoder.stdout.close()
    if decoder.wait() or encoder.wait():
        raise RuntimeError("ffmpeg decode or encode failed")
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-c:v", "libvpx-vp9", "-i", str(OUTPUT),
         "-an", "-vf", "scale=258:210:flags=lanczos,format=yuva420p",
         "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-auto-alt-ref", "0",
         "-b:v", "0", "-crf", "26", "-deadline", "good", "-cpu-used", "3",
         str(APP_OUTPUT)],
        check=True,
    )
    preview = Image.new("RGB", (900, 200))
    for row, color in enumerate(("#F5EEE7", "#252B30")):
        for col, thumb in enumerate(preview_frames):
            x, y = col * 180, row * 100
            preview.paste(Image.new("RGB", (180, 100), color), (x, y))
            preview.paste(thumb, (x + 47, y + 15), thumb)
    preview.save(PREVIEW)
    print(OUTPUT)
    print(APP_OUTPUT)


if __name__ == "__main__":
    main()
