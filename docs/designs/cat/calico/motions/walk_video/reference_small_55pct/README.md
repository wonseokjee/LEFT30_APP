# Current 55% keyframe inputs and MOVs

- [`calico_tail_up_small_55pct.png`](calico_tail_up_small_55pct.png): approved H1 pose on a 1598 x 1298 `#00FF00` canvas. Use this same file as the first and last Keyframe frame.
- [`calico_tail_up_left_face_55pct.png`](calico_tail_up_left_face_55pct.png): 왼쪽 보는 H1(12-06). H1을 거울 반전하고 얼굴 무늬 색만 맞바꾼 그림(design-cat v3)을 사용자가 직접 다듬었다. 화면 왼쪽이 갈색, 오른쪽이 주황이다. 캔버스는 H1과 같은 1598 x 1298이다. v3를 만든 스크립트와 비교 페이지는 `~/.gstack/projects/wonseokjee-LEFT30_APP/designs/cat-face-flip-20261206/`에 있다(`swap_face_v4.py 0.3`).
  왼쪽으로 도는 Keyframe의 마지막 프레임(Last Frame)으로 이 그림을 쓴다. [Runway 이미지 생성 안](../turn-left-image-gen-runway-prompt.md)은 이 그림으로 대신한다.
- [`Seedance 2_5 Flash - walk.mov`](Seedance%202_5%20Flash%20-%20walk.mov): current walking generation, 1068 x 868, 97 frames at 24 fps.
- [`Seedance 2_5 Flash - jump.mov`](Seedance%202_5%20Flash%20-%20jump.mov): current upward-jump generation, 1068 x 868, 97 frames at 24 fps.

Keep the downloaded MOVs untouched. The prompts specify a 720 setting, but the actual files report 1068 x 868; use the measured dimensions when processing. Their motion quality and loop joins still need review. Earlier 55% Reference-mode inputs and processed jump trials are in [`../../walk_video_legacy/reference_small_55pct/`](../../walk_video_legacy/reference_small_55pct/).
