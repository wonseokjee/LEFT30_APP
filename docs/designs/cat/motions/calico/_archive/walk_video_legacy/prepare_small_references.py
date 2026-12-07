"""Make fixed-frame, green-screen references for a new Seedance jump.

Run from the repository root: python docs/designs/cat/motions/calico/_archive/walk_video_legacy/prepare_small_references.py
The approved PNGs and original MOV are never modified.
"""

import argparse
from pathlib import Path
import subprocess

from PIL import Image


ROOT = Path(__file__).resolve().parents[4]
HERE = Path(__file__).resolve().parent
SIZE = (1598, 1298)


def prepare_image(source: Path, filename: str, scale: float, out: Path) -> None:
    original = Image.open(source).convert("RGBA")
    small = original.resize(
        (round(original.width * scale), round(original.height * scale)),
        Image.Resampling.LANCZOS,
    )
    canvas = Image.new("RGBA", SIZE, (0, 255, 0, 255))
    canvas.alpha_composite(
        small, ((SIZE[0] - small.width) // 2, (SIZE[1] - small.height) // 2)
    )
    canvas.convert("RGB").save(out / filename)


def main(scale: float) -> None:
    percent = round(scale * 100)
    out = HERE / f"reference_small_{percent}pct"
    out.mkdir(exist_ok=True)
    prepare_image(ROOT / "calico_cat_tail_up.png", f"calico_tail_up_small_{percent}pct.png", scale, out)
    prepare_image(
        ROOT / "motions" / "calico" / "_archive" / "old_stills" / "calico_cat_jump_up.png",
        f"calico_jump_up_small_{percent}pct.png", scale, out,
    )

    source = ROOT / "motions" / "calico" / "day" / "tail_up" / "walk" / "videos" / "walk_right_v1_cutout.webm"
    target = out / f"calico_walk_small_{percent}pct.mp4"
    width, height = (round(SIZE[0] * scale), round(SIZE[1] * scale))
    filter_graph = (
        f"[0:v]format=rgba,scale={width}:{height}:flags=lanczos[cat];"
        f"[cat][1:v]overlay=(W-w)/2:(H-h)/2:shortest=1,format=yuv420p[out]"
    )
    subprocess.run(
        [
            "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
            "-c:v", "libvpx-vp9", "-i", str(source),
            "-f", "lavfi", "-i", f"color=c=0x00ff00:s={SIZE[0]}x{SIZE[1]}:r=24",
            "-filter_complex", filter_graph, "-map", "[out]", "-an",
            "-frames:v", "119", "-c:v", "libx264", "-crf", "16",
            "-preset", "medium", "-pix_fmt", "yuv420p", str(target),
        ],
        check=True,
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--scale", type=float, default=0.35, choices=(0.35, 0.55))
    main(parser.parse_args().scale)
