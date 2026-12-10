# 삼색 고양이 빼꼼 peek (왼쪽 보기, 화면 오른쪽 끝에서) · Keyframe · Seedance 2.5 Flash

2026-12-10. 오른쪽 판([문구](peek-right-keyframe-flash-prompt.md), [나오기·걸어 나가기](peek-appear-walk-right-keyframe-flash-prompt.md))과 같은 순서로 만든다: ① 2초 빼꼼 테스트 → ② 빈 화면에서 나오기(사용자 보는 장면을 그림으로) → ③ 걸어 나가기. 문구는 오른쪽 판에서 방향만 바꿨다. 왼쪽 판은 반전하지 않고 따로 생성한다.

## ① 2초 빼꼼 테스트

| 항목 | 값 |
|---|---|
| First Video Frame | [`calico_peek_start_left_keyframe_green_v1.png`](../images/calico_peek_start_left_keyframe_green_v1.png): stand 왼쪽 v1을 오른쪽으로 744px 밀어 앞쪽 45%만 보이게 함 |
| Last Video Frame | 비움 |
| 길이 · 해상도 | 2초 · 720, 소리 끔 |

```text
One locked 2s take. Start in exactly the given keyframe: calico cat facing left, half its body cut off by the right edge of the frame, same scale. The right frame edge is an invisible wall the cat hides behind. The camera never moves. 0-0.2s: stay still. 0.2-1.3s: the cat draws its body back behind the right edge and lowers a little, until only the head and one front paw stick out, the paw resting on the edge. 1.3-2s: hold the peek: head tilted, looking toward the viewer with big curious eyes, still but breathing. The rest of the body stays hidden past the right edge. Keep the face, patch sides, markings, cream-white fur and watercolor texture, same head size as the keyframe. Smooth motion on every frame. Solid green #00FF00. No full body, walking into the frame, zoom, pan, crop change, shadow, morphing, nose distortion or extra paws.
```

(846자) 받은 영상 이름: `peek_left_test_v1.mp4`. 오른쪽은 첫 생성에서 서 있는 채 물러나기만 해서 같은 문구로 한 번 더 생성했다.

### 테스트 v1 결과 (12-10)

[`peek_left_test_v1.mp4`](../videos/peek_left_test_v1.mp4)(49프레임). 한 번에 빼꼼이 나왔다. 몸을 낮추고 앞발 하나를 앞으로 뻗은 채 얼굴만 오른쪽 끝에서 내민다(오른쪽 판은 앞다리를 곧게 디딤). 46프레임 → [`calico_peek_left_v1.png`](../images/calico_peek_left_v1.png), [초록판](../images/calico_peek_left_keyframe_green_v1.png). 캔버스 오른쪽 끝 = 화면 오른쪽 끝.

## ② 빈 화면에서 나오기 (2초)

First [`empty_keyframe_green.png`](../images/empty_keyframe_green.png), Last [`calico_peek_left_keyframe_green_v1.png`](../images/calico_peek_left_keyframe_green_v1.png). 빼꼼 그림은 테스트 v1(46프레임) 그대로 쓴다(사용자 "지금 괜찮은데"). 받은 영상 이름: `peek_appear_left_v1.mp4`.

```text
One locked 2s take. Start on the given empty green frame and end in exactly the given peek keyframe: calico cat peeking in from behind the right edge of the frame, only the head and one front paw visible, same scale and position. The right frame edge is an invisible wall the cat hides behind. The camera never moves. 0-0.3s: empty green frame. 0.3-1.5s: the cat's ears, then head, then one front leg slowly slide out from behind the right edge, the head leaning out and tilting curiously. 1.5-2s: settle into the peek keyframe and hold, looking toward the viewer. The rest of the body stays hidden past the right edge. Keep the face, patch sides, markings, cream-white fur and watercolor texture. Smooth motion on every frame. Solid green #00FF00. No full body, walking into the frame, zoom, pan, crop change, shadow, morphing, nose distortion or extra paws.
```

(859자)

## ③ 걸어 나가기 (3초)

First [`calico_peek_left_keyframe_green_v1.png`](../images/calico_peek_left_keyframe_green_v1.png), Last [`calico_stand_left_keyframe_green_v1.png`](../../stand/images/calico_stand_left_keyframe_green_v1.png). 받은 영상 이름: `peek_walk_out_left_v1.mp4`.

```text
One locked 3s take. Start in exactly the given peek keyframe: calico cat peeking in from behind the right edge of the frame, only the head and one front paw visible, looking at the viewer. End in exactly the given standing keyframe: cat standing facing left, legs together, tail lowered, same scale. The right frame edge is an invisible wall. The camera never moves. 0-0.3s: hold the peek. 0.3-2.6s: the cat steps out from behind the right edge and walks to the left with relaxed steps, the rest of its body and tail coming into view, then slows and stops in the standing pose. 2.6-3s: stand still. The face keeps a three-quarter angle and the nose and muzzle keep their shape. Keep the face, patch sides, markings, tail bands, cream-white fur and watercolor texture. Four legs. Smooth motion on every frame. Solid green #00FF00. No running, jumping, sitting, turning toward the camera, zoom, pan, crop change, shadow, morphing or extra limbs.
```

(943자)

### ②·③ v1 결과 (12-10) → ③ v2

- [`peek_appear_left_v1.mp4`](../videos/peek_appear_left_v1.mp4)(49프레임): 빈 화면 → 오른쪽 끝에서 빼꼼. 받음.
- [`peek_walk_out_left_v1.mp4`](../videos/peek_walk_out_left_v1.mp4)(73프레임): 걸어 나오는 내내 사용자 쪽만 봐서 어색하다(사용자). 나오기 전에 한 번 두리번거리고, 걸어갈 쪽(앞)을 보며 자연스럽게 나오게 한다.

## ③ 걸어 나가기 v2 (4초)

두리번이 들어가 4초. 첫·끝 프레임은 v1과 같다. 받은 영상 이름: `peek_walk_out_left_v2.mp4`.
- "looking at the viewer"를 빼고, 걸을 때 앞(걷는 쪽)을 본다고 적었다. 금지어 `staring at the viewer while walking`. 걷는 동안 고개가 돌아가야 해서 얼굴 각도 묶기는 뺐다.

```text
One locked 4s take. Start in exactly the given peek keyframe: calico cat peeking in from behind the right edge of the frame, only the head and one front paw visible. End in exactly the given standing keyframe: cat standing facing left, legs together, tail lowered, same scale. The right frame edge is an invisible wall. The camera never moves. 0-0.3s: hold the peek. 0.3-1.4s: still peeking, the cat looks around once: glances up, then to the left across the room, checking it is safe. 1.4-1.6s: the head turns to face left, the way it will walk. 1.6-3.6s: it steps out from behind the right edge and walks to the left with relaxed steps, looking ahead in the walking direction, the body and tail coming into view, then stops in the standing pose. 3.6-4s: stand still. The nose and muzzle keep their shape. Keep the face, patch sides, markings, tail bands, cream-white fur and watercolor texture. Four legs. Smooth motion on every frame. Solid green #00FF00. No staring at the viewer while walking, running, jumping, sitting, zoom, pan, crop change, shadow, morphing or extra limbs.
```

(1082자)

### ③ v2 결과 (12-10) · 확정

[`peek_walk_out_left_v2.mp4`](../videos/peek_walk_out_left_v2.mp4)(97프레임). 빼꼼한 채 두리번(위·방 안쪽) → 걸을 쪽으로 고개 → 앞을 보며 걸어 나와 stand 왼쪽 v1으로 멈춤. 1배로 씀.
- 시안 `look-around.html` "왼쪽 빼꼼 → 걸어 나가기": 나오기 0~48 → 빼꼼 1초 → 걸어 나가기 v2. 캔버스 오른쪽 끝을 화면 오른쪽 끝에 붙임.
