# Calico 55% motion workspace

Current workflow: Seedance 2.5 Flash, Keyframe mode, four seconds, audio off. Use the same 55% green-screen H1 image for the first and last frames. The app supplies travel along the room path. See [`VIDEO_MOTION_RULES.md`](../../../../VIDEO_MOTION_RULES.md) and the [handoff](HANDOFF.md).

| Motion | Current prompt | Source result |
| --- | --- | --- |
| Walk loop | [`walk-keyframe-flash-prompt.md`](../../day/tail_up/walk/prompts/walk-keyframe-flash-prompt.md) | [`Seedance 2_5 Flash - walk.mov`](../../day/tail_up/walk/videos/walk_right_v2.mov) |
| Jump up | [`jump-keyframe-flash-prompt.md`](../../day/tail_up/jump_up/prompts/jump-up-keyframe-flash-prompt.md) | [`Seedance 2_5 Flash - jump.mov`](../../day/tail_up/jump_up/videos/jump_up_right_v1.mov) |
| Jump down | [`jump-down-keyframe-flash-prompt.md`](../../day/tail_up/jump_down/prompts/jump-down-keyframe-flash-prompt.md) | Not yet received |
| Turn right to left | [Generate a coherent left still first](turn-left-image-gen-runway-prompt.md), then use the [video draft](../../day/tail_up/turn/prompts/turn-right-to-left-keyframe-flash-prompt.md) | Waiting for approved left still |

The current input is [`reference_small_55pct/calico_tail_up_small_55pct.png`](../../day/tail_up/images/calico_tail_up_right.png). The two current MOVs are 1068 x 868, 97 frames at 24 fps. They are unprocessed source files and have not been approved for app use.

For a right-to-left turn, the Last Frame is pending. The exact mirror is kept as a pose guide; its facial coat sides are reversed. The separately generated [`../../../calico_cat_tail_up_left_v1.png`](../../../../calico_cat_tail_up_left_v1.png) has the same rejected facial layout and must not be used as a video input. Generate a natural left-facing still with the approved master and the mirror as references, then review and normalize it before video generation.

The older walking source and `calico_tail_up_walk_cutout*.webm` remain as comparison references. [`build_cutout.py`](../../tools/build_cutout.py) records their conversion; the walking loop seam is not approved. Earlier jump trials, Reference-mode inputs, prompts, and intermediate cutouts were moved to [`../walk_video_legacy/`](../walk_video_legacy) so they remain recoverable without cluttering this workspace.

For a new MOV, use the shared [`chroma_cutout.py`](../../../../chroma_cutout.py) procedure. Check full-frame clipping, the green matte, face and patch consistency, base-fur color across light and shadow, and the first-to-last-frame transition at actual display size.
