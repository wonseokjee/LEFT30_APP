"""Compare opaque light fur in the approved cat, walk, and jump frame 0."""

from pathlib import Path
import subprocess

import numpy as np
from PIL import Image


HERE = Path(__file__).resolve().parent
CAT = HERE.parents[4]
WALK = CAT / "motions" / "calico" / "day" / "tail_up" / "walk" / "videos" / "walk_right_v1_cutout.webm"
JUMP = HERE / "calico_long_jump_55pct_cutout.webm"


def first_frame(path: Path, width: int, height: int) -> np.ndarray:
    raw = subprocess.check_output(
        ["ffmpeg", "-v", "error", "-c:v", "libvpx-vp9", "-i", str(path),
         "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgba", "-an", "-"],
    )
    return np.frombuffer(raw, dtype=np.uint8).reshape(height, width, 4)


def light_fur(rgb_alpha: np.ndarray) -> np.ndarray:
    rgb = rgb_alpha[:, :, :3].astype(np.int16)
    opaque = rgb_alpha[:, :, 3] >= 245
    pale = (rgb[:, :, 0] >= 200) & (rgb[:, :, 1] >= 180) & (rgb[:, :, 2] >= 160)
    muted = (rgb.max(axis=2) - rgb.min(axis=2)) < 60
    return rgb[opaque & pale & muted]


def lab(rgb: np.ndarray) -> np.ndarray:
    srgb = rgb.astype(float) / 255
    linear = np.where(srgb <= 0.04045, srgb / 12.92, ((srgb + 0.055) / 1.055) ** 2.4)
    xyz = np.array([
        [0.4124564, 0.3575761, 0.1804375],
        [0.2126729, 0.7151522, 0.0721750],
        [0.0193339, 0.1191920, 0.9503041],
    ]) @ linear
    f = lambda v: np.where(v > (6 / 29) ** 3, np.cbrt(v), v / (3 * (6 / 29) ** 2) + 4 / 29)
    x, y, z = f(xyz / [0.95047, 1.0, 1.08883])
    return np.array([116 * y - 16, 500 * (x - y), 200 * (y - z)])


def main() -> None:
    images = {
        "approved": np.asarray(Image.open(CAT / "calico_cat_tail_up.png").convert("RGBA")),
        "walk": first_frame(WALK, 1598, 1298),
        "jump55": first_frame(JUMP, 720, 584),
    }
    medians = {}
    for name, image in images.items():
        pixels = light_fur(image)
        medians[name] = np.median(pixels, axis=0)
        print(name, "pixels", len(pixels), "median RGB", medians[name].astype(int).tolist())
    for name in ("approved", "walk"):
        print("jump55 vs", name,
              "RGB delta", (medians["jump55"] - medians[name]).astype(int).tolist(),
              "Delta E76", round(float(np.linalg.norm(lab(medians["jump55"]) - lab(medians[name]))), 2))


if __name__ == "__main__":
    main()
