"""Extract a green-screen cat video as silent transparent VP9 WebM.

Requires ffmpeg, ffprobe, NumPy, SciPy, and Pillow. Run from any directory.
The source video is never modified.
"""

import argparse
from pathlib import Path
import json
import subprocess
from fractions import Fraction

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, label


def probe(source):
    result = subprocess.check_output(
        ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
         "stream=width,height,r_frame_rate,nb_frames", "-of", "json", str(source)],
        text=True,
    )
    stream = json.loads(result)["streams"][0]
    fps = Fraction(stream["r_frame_rate"])
    if fps <= 0 or "nb_frames" not in stream:
        raise ValueError("Input must have a constant frame rate and known frame count")
    return int(stream["width"]), int(stream["height"]), int(stream["nb_frames"]), fps


def background_model(rgb):
    """Fit a smooth RGB surface to green pixels sampled across the frame."""
    h, w = rgb.shape[:2]
    step = 24
    ys, xs = np.mgrid[step // 2:h:step, step // 2:w:step]
    samples = rgb[ys, xs].astype(np.float32)
    green = (samples[:, :, 1] > samples[:, :, 0] * 1.45 + 30) & (
        samples[:, :, 1] > samples[:, :, 2] * 1.45 + 30
    )
    if green.sum() < 50:
        raise ValueError("Frame does not have enough green background for this keyer")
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
    if sizes.max() == 0:
        raise ValueError("No opaque foreground found in frame")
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
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, required=True)
    parser.add_argument("--skip-frames", type=int, default=0)
    parser.add_argument("--name", required=True, help="Base name of output files")
    parser.add_argument("--app-height", type=int, default=210,
                        help="3x pixel height for a 70dp display (default: 210)")
    args = parser.parse_args()
    source = args.input.resolve(strict=True)
    if source.suffix.lower() not in (".mov", ".mp4", ".mkv", ".webm"):
        parser.error("input must be a video file")
    if not args.name.replace("_", "").replace("-", "").isalnum():
        parser.error("name must contain only letters, digits, underscores, or hyphens")
    w, h, count, fps = probe(source)
    if not 0 <= args.skip_frames < count:
        parser.error("skip-frames must be between 0 and the last frame")
    output = source.parent / f"{args.name}_cutout.webm"
    app_output = source.parent / f"{args.name}_cutout_3x.webm"
    preview_path = source.parent / f"preview_{args.name}_70dp_light_dark.png"
    app_width = round(w * args.app_height / h / 2) * 2
    sample_indices = set(np.linspace(args.skip_frames, count - 1, 5, dtype=int))
    preview_frames = []
    decoder = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-i", str(source), "-map", "0:v:0",
         "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
        stdout=subprocess.PIPE,
    )
    encoder = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba",
         "-s", f"{w}x{h}", "-r", str(fps), "-i", "-", "-an", "-c:v", "libvpx-vp9",
         "-pix_fmt", "yuva420p", "-auto-alt-ref", "0", "-b:v", "0",
         "-crf", "30", "-deadline", "good", "-cpu-used", "3", str(output)],
        stdin=subprocess.PIPE,
    )
    frame_bytes = w * h * 3
    try:
        for i in range(count):
            data = decoder.stdout.read(frame_bytes)
            if len(data) != frame_bytes:
                raise RuntimeError(f"Incomplete source frame {i}")
            if i < args.skip_frames:
                continue
            rgb = np.frombuffer(data, dtype=np.uint8).reshape(h, w, 3)
            rgba = key_frame(rgb)
            encoder.stdin.write(rgba.tobytes())
            if i in sample_indices:
                thumb_width = round(w * 70 / h)
                preview_frames.append(Image.fromarray(rgba).resize(
                    (thumb_width, 70), Image.Resampling.LANCZOS))
            if i % round(fps) == 0:
                print(f"processed frame {i}/{count - 1}", flush=True)
    finally:
        encoder.stdin.close()
        decoder.stdout.close()
    if decoder.wait() or encoder.wait():
        raise RuntimeError("ffmpeg decode or encode failed")
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-c:v", "libvpx-vp9", "-i", str(output),
         "-an", "-vf", f"scale={app_width}:{args.app_height}:flags=lanczos,format=yuva420p",
         "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-auto-alt-ref", "0",
         "-b:v", "0", "-crf", "26", "-deadline", "good", "-cpu-used", "3",
         str(app_output)],
        check=True,
    )
    preview = Image.new("RGB", (900, 200))
    for row, color in enumerate(("#F5EEE7", "#252B30")):
        for col, thumb in enumerate(preview_frames):
            x, y = col * 180, row * 100
            preview.paste(Image.new("RGB", (180, 100), color), (x, y))
            preview.paste(thumb, (x + (180 - thumb.width) // 2, y + 15), thumb)
    preview.save(preview_path)
    print(output)
    print(app_output)
    print(preview_path)


if __name__ == "__main__":
    main()
