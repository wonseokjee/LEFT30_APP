"""Match the 55% jump's light fur to the approved walking video.

Only light, low-contrast coat pixels receive the measured RGB adjustment.
The original MOV and uncorrected cutouts are kept for comparison.
"""

from pathlib import Path
import subprocess

import numpy as np


HERE = Path(__file__).resolve().parent
SOURCE = HERE / "calico_long_jump_55pct_cropped.webm"
MASTER = HERE / "calico_long_jump_55pct_fur_matched.webm"
DISPLAY = HERE / "calico_long_jump_55pct_fur_matched_display_3x.webm"
WIDTH, HEIGHT = 536, 448


def smoothstep(value: np.ndarray, low: float, high: float) -> np.ndarray:
    t = np.clip((value - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def main() -> None:
    raw = subprocess.check_output(
        ["ffmpeg", "-v", "error", "-c:v", "libvpx-vp9", "-i", str(SOURCE),
         "-f", "rawvideo", "-pix_fmt", "rgba", "-an", "-"],
    )
    frames = np.frombuffer(raw, dtype=np.uint8).reshape(-1, HEIGHT, WIDTH, 4)
    corrected = np.empty_like(frames)
    for index, frame in enumerate(frames):
        rgb = frame[:, :, :3].astype(np.float32)
        weight = np.minimum.reduce((
            smoothstep(rgb[:, :, 0], 205, 230),
            smoothstep(rgb[:, :, 1], 185, 215),
            smoothstep(rgb[:, :, 2], 175, 205),
        ))
        corrected[index, :, :, :3] = np.clip(
            np.rint(rgb + weight[:, :, None] * [5, 11, 6]), 0, 255
        ).astype(np.uint8)
        corrected[index, :, :, 3] = frame[:, :, 3]

    subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo",
         "-pix_fmt", "rgba", "-s", f"{WIDTH}x{HEIGHT}", "-r", "24", "-i", "-",
         "-an", "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "27", "-auto-alt-ref", "0",
         "-pix_fmt", "yuva420p", str(MASTER)],
        input=corrected.tobytes(), check=True,
    )
    subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-c:v", "libvpx-vp9",
         "-i", str(MASTER), "-vf", "scale=378:316:flags=lanczos,format=yuva420p",
         "-an", "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "30", "-auto-alt-ref", "0",
         "-pix_fmt", "yuva420p", str(DISPLAY)],
        check=True,
    )
    print(f"Adjusted {len(frames)} frames: {MASTER.name}, {DISPLAY.name}")


if __name__ == "__main__":
    main()
