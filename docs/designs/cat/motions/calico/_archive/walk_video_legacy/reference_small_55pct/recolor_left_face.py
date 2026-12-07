"""Correct only the facial coat colors of the exact mirrored 55% keyframe.

The input remains untouched. The output keeps every background/body pixel
identical to the mirrored input, including the pure-green key background.
"""

from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt


HERE = Path(__file__).resolve().parent
SOURCE = HERE / "calico_tail_up_left_small_55pct.png"
OUTPUT = HERE / "calico_tail_up_left_face_corrected_55pct.png"


def main() -> None:
    image = np.array(Image.open(SOURCE).convert("RGB"), dtype=np.uint8)
    rgb = image.astype(np.float32)
    h, w, _ = image.shape
    yy, xx = np.ogrid[:h, :w]
    red, green, blue = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]

    # Only the head and colored outer ears; the neck and body are excluded.
    head = (xx >= 500) & (xx < 720) & (yy >= 390) & (yy < 595)
    orange_region = head & (xx < 615) & (yy < 570)
    brown_region = head & (xx >= 590)

    orange_fur = (
        orange_region & (red > 145) & (red > green + 38)
        & (green > blue + 26) & (blue < 120)
    )
    brown_fur = (
        brown_region & (red >= 72) & (red < 158) & (green >= 48)
        & (green < 120) & (blue < 100) & (red > green + 12)
        & (green > blue + 7)
    )

    # The pink ear interiors fail the fur-color tests above; keep the iris.
    right_eye = ((xx - 626) / 24.0) ** 2 + ((yy - 521) / 21.0) ** 2 < 1
    brown_fur &= ~right_eye

    # Leave the contour pigment largely intact, blending only painted interiors.
    orange_weight = np.clip(distance_transform_edt(orange_fur) / 2.5, 0, 1)
    brown_weight = np.clip(distance_transform_edt(brown_fur) / 2.5, 0, 1)
    orange_target = np.array([105, 76, 61], dtype=np.float32) + (rgb - [236, 159, 79]) * 0.42
    brown_target = np.array([236, 159, 79], dtype=np.float32) + (rgb - [105, 76, 61]) * 0.72

    output = rgb.copy()
    for mask, weight, target in (
        (orange_fur, orange_weight, orange_target),
        (brown_fur, brown_weight, brown_target),
    ):
        blended = output * (1 - weight[..., None]) + target * weight[..., None]
        output[mask] = blended[mask]

    Image.fromarray(np.clip(np.rint(output), 0, 255).astype(np.uint8), "RGB").save(OUTPUT)
    changed = np.any(image != np.array(Image.open(OUTPUT)), axis=2)
    print(f"changed pixels: {int(changed.sum())}; outside head: {int((changed & ~head).sum())}")


if __name__ == "__main__":
    main()
