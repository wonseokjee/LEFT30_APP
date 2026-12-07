# Calico long jump · larger character rerun

The earlier 35% result keeps the cat in frame but renders it only about 214 px
wide while standing in a 720 × 584 MOV. Enlarging it to the walking source's
size exposes missing line and coat detail, plus green edge contamination.
Treat the existing MOV and its color-matched WebM as motion studies. For a
production-size result, generate a new source using the larger references
below, then inspect every frame before making a transparent cutout.

| Input | File |
| --- | --- |
| `@Video 1` | [`reference_small_55pct/calico_walk_small_55pct.mp4`](reference_small_55pct/calico_walk_small_55pct.mp4) |
| `@Image 1` | [`../walk_video/reference_small_55pct/calico_tail_up_small_55pct.png`](../../day/tail_up/images/calico_tail_up_right.png) |
| `@Image 2` | [`reference_small_55pct/calico_jump_up_small_55pct.png`](reference_small_55pct/calico_jump_up_small_55pct.png) |

Use Seedance 2.5 Flash, Reference mode, 4 seconds, audio off. Choose the
highest available output resolution. The 1598 × 1298 green input canvases
have the cat at 55% of its original size; do not scale them again. The walking
cat occupies about 52% of the frame width. The observed jump extension ratio
from the previous result suggests a stretched width near 70%, leaving room at
both sides, but a new generation can still change framing. Reject any crop.

The input prompt must stay **within 900 characters including spaces and
punctuation**:

```text
Wide locked shot, one 4s take, facing right. Match the centered cat in @Video 1 at fixed scale: standing width about 50% of frame, longest jump under 75%. Keep whiskers, ears, tail and paws inside with 10% margin. No zoom, pan or crop. Render at highest resolution. Cream-white base fur target: RGB (244, 233, 224), matching @Video 1. Preserve watercolor shading; no pink tint. Preserve the exact face, edges, patch shapes and tail bands; no blur, simplification or repainting. Use @Video 1 for gait and @Image 2 only for stretched airborne limbs, not its steep angle.

0-1s: two steps; 1-1.4s: crouch; 1.4-2.2s: long shallow horizontal leap; 2.2-2.8s: descend; 2.8-3.3s: front then hind paws land on the original baseline; 3.3-4s: settle tail-up. Minimal screen travel. Four distinct legs. Solid green #00FF00. No floor, shadow, props, cuts, morphing, extra limbs or sound.
```

Review at the intended enlarged display size, not just in the small room
preview. Check the face, rump patch, shoulder patch, tail bands, whiskers,
cream fur, and edge color against the approved tail-up and walking source.
