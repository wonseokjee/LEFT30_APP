# 삼색 고양이 빼꼼 나오기 appear · 빼꼼에서 걸어 나오기 walk_out (오른쪽 보기, 화면 왼쪽 끝) · Keyframe · Seedance 2.5 Flash

2026-12-10. 사용자: 눈 깜빡이기는 빼고, **빈 화면에서 빼꼼 나오기**와 **빼꼼 뒤 걸어 나가기** 두 개를 만든다.

| 영상 | First Video Frame | Last Video Frame | 길이 |
|---|---|---|---|
| A 나오기 | [`empty_keyframe_green.png`](../images/empty_keyframe_green.png)(빈 초록 1598×1298) | [`calico_peek_right_keyframe_green_v1.png`](../images/calico_peek_right_keyframe_green_v1.png) | 2초 |
| B 걸어 나가기 | [`calico_peek_right_keyframe_green_v2.png`](../images/calico_peek_right_keyframe_green_v2.png)(A에서 뽑은 화면 보는 빼꼼) | [`calico_stand_right_keyframe_green_v3.png`](../../stand/images/calico_stand_right_keyframe_green_v3.png) | 3초 |

공통: Seedance 2.5 Flash · Keyframe · 720 · 걷기와 같은 비율 · 소리 끔.

- A는 짧은 동작이라 2초. B는 몸 전체가 나와 걷는 동작이라 3초. 걸음 빠르기는 받은 뒤 시안에서 맞춘다.
- B 끝은 stand 오른쪽 v3이라, 이어서 stand 동작(두리번·걷기·앉기 등)으로 바로 넘어간다.

## A 나오기 문구 v1 (855자)

```text
One locked 2s take. Start on the given empty green frame and end in exactly the given peek keyframe: calico cat peeking in from behind the left edge of the frame, only the head and one front leg visible, same scale and position. The left frame edge is an invisible wall the cat hides behind. The camera never moves. 0-0.3s: empty green frame. 0.3-1.5s: the cat's ears, then head, then one front leg slowly slide out from behind the left edge, the head leaning out and tilting curiously. 1.5-2s: settle into the peek keyframe and hold, looking toward the viewer. The rest of the body stays hidden past the left edge. Keep the face, patch sides, markings, cream-white fur and watercolor texture. Smooth motion on every frame. Solid green #00FF00. No full body, walking into the frame, zoom, pan, crop change, shadow, morphing, nose distortion or extra paws.
```

## A v1 결과 (12-10) · 빼꼼 그림 v2

[`peek_appear_right_v1.mp4`](../videos/peek_appear_right_v1.mp4)(49프레임). 0~12 빈 화면, 12~24 귀·머리·앞다리가 나옴, **24~35 정면 쪽(사용자 쪽)을 보며 멈춤**, 36~44 다시 키프레임 쪽으로 고개를 돌림. 가운데 사용자 쪽을 보는 장면이 더 자연스럽다(사용자) → 이것을 빼꼼 그림으로 삼는다.
- **빼꼼 그림 v2:** 30프레임 → [`calico_peek_right_v2.png`](../images/calico_peek_right_v2.png), [초록판](../images/calico_peek_right_keyframe_green_v2.png). v1(테스트 v2 44프레임)은 남겨 둔다.
- **나오기:** 0~30 → [`peek_appear_right_cut_v1.mp4`](../videos/peek_appear_right_cut_v1.mp4)(31프레임, 빈 화면 → 사용자 보는 빼꼼).
- B는 첫 프레임을 v2로 바꾸고, 문구에 `looking at the viewer`를 넣었다.

## B 걸어 나가기 문구 v1 (942자)

```text
One locked 3s take. Start in exactly the given peek keyframe: calico cat peeking in from behind the left edge of the frame, only the head and one front leg visible, looking at the viewer. End in exactly the given standing keyframe: cat standing facing right, legs together, tail lowered, same scale. The left frame edge is an invisible wall. The camera never moves. 0-0.3s: hold the peek. 0.3-2.6s: the cat steps out from behind the left edge and walks to the right with relaxed steps, the rest of its body and tail coming into view, then slows and stops in the standing pose. 2.6-3s: stand still. The face keeps a three-quarter angle and the nose and muzzle keep their shape. Keep the face, patch sides, markings, tail bands, cream-white fur and watercolor texture. Four legs. Smooth motion on every frame. Solid green #00FF00. No running, jumping, sitting, turning toward the camera, zoom, pan, crop change, shadow, morphing or extra limbs.
```

## B v1 결과 (12-10) · 확정

[`peek_walk_out_right_v1.mp4`](../videos/peek_walk_out_right_v1.mp4)(1112×834, 24fps, 73프레임). 빼꼼에서 왼쪽 끝 뒤 몸이 나오며 오른쪽으로 걸어 stand로 멈춤. 첫 프레임은 나오기 30프레임과 99.5% 겹치고, 끝은 stand 오른쪽 v3 자리(영상 x 258~771)와 같다. 1배로 씀.
- 시안 `look-around.html` "빼꼼 → 걸어 나가기": 나오기 0~30 → 빼꼼 1.5초 → 걸어 나가 서기. 캔버스 왼쪽 끝을 화면 왼쪽 끝에 붙여 바닥 높이에 놓았다.

## 받은 뒤 확인

1. 카메라가 움직이지 않는지, 첫·끝 프레임이 키프레임과 겹치는지
2. A: 귀 → 머리 → 앞다리 순으로 왼쪽 끝에서 나오는지, 몸 전체가 들어오지 않는지
3. B: 걸어 나올 때 다리가 네 개이고 꼬리까지 자연스럽게 나오는지

받은 영상은 `day/peek/videos/`에 `peek_appear_right_v1.mp4`, `peek_walk_out_right_v1.mp4`로 넣는다.
