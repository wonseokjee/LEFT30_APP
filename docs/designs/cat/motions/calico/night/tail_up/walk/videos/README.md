# Dark Calico walk cutout

The Seedance 2.5 Flash MOV in this folder is the unchanged source. Its downloaded
name was `Seedance 2_5 Flash - Animate the attached calico_cat_tail_up_png into a natural walking loop_ Preser.mov`.
Processing follows [VIDEO_CHROMA_KEY_WORKFLOW.md](../../../../../../VIDEO_CHROMA_KEY_WORKFLOW.md)
with the reusable [chroma_cutout.py](../../../../../../chroma_cutout.py).

Command from the workspace root (replace the quoted path with the source MOV):

```powershell
python docs/designs/cat/chroma_cutout.py --input "docs/designs/cat/motions/calico/night/tail_up/walk/videos/walk_right_v1.mov" --skip-frames 0 --name calico_tail_up_walk_dark
```

Outputs:

- [walk_right_v1_cutout.webm](walk_right_v1_cutout.webm): silent transparent VP9 master,
  1112 × 834, 97 frames / 4.042 s, 1.30 MB.
- [walk_right_v1_cutout_3x.webm](walk_right_v1_cutout_3x.webm): silent transparent VP9 app-size
  candidate, 280 × 210, 97 frames / 4.042 s, 0.25 MB.
- [preview-walk-light-dark.png](preview-walk-light-dark.png): five poses at 70dp
  canvas height against light and dark backgrounds.
- [preview-cutout.html](preview-cutout.html): animated browser preview.

The WebM master was decoded with `libvpx-vp9`; alpha ranges from fully clear
to opaque. At 70dp the background is removed and the outline remains readable.
The dark animation has a different duration and independently generated gait
from the light animation. It has not been aligned for an instant light/dark
switch, and neither video has a verified seamless loop cut yet.
