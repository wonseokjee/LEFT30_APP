# 삼색 고양이 stand → 걷기 시작 (왼쪽) · Keyframe · Seedance 2.5 Flash

2026-12-07. [오른쪽 판](stand-to-walk-keyframe-flash-prompt.md)(v1 확정)에서 방향과 꼬리만 바꿨다. 짝 영상: [걷기 → stand (왼쪽)](../../../tail_up/to_stand/prompts/walk-to-stand-left-keyframe-flash-prompt.md).

- **방향:** `facing left`, 땅에 닿은 발은 화면 오른쪽(뒤쪽)으로 미끄러진다. 첫발은 화면 쪽에 가까운 왼쪽 앞발.
- **꼬리:** 왼쪽 stand v1은 꼬리가 이미 높게 휘어 있다. 그래서 "걸으면서 꼬리를 올린다" 대신 "꼬리는 든 채로 H1의 곡선으로 옮겨 간다"로 썼다.

## v1 결과 (12-07, 다시 만듦)

[`stand_to_walk_left_v1.mov`](../videos/stand_to_walk_left_v1.mov): 0.7초 서 있다가 몸을 살짝 움직이고 다시 0.6초 멈춘 뒤 1.6초에야 첫발을 뗐다. 중간 프레임의 흰 털이 약 2% 어둡고 분홍빛이라, 끝 직전(91)에서 걷기 반복으로 넘어갈 때 색이 튀었다. v2는 0.3초 뒤 멈춤 없이 첫발을 떼게 했다. 색이 다시 튀면 이음매 프레임 색을 맞춘다.

## v3로 확정 (12-07)

[`stand_to_walk_left_v3.mov`](../videos/stand_to_walk_left_v3.mov). 줄이기 전 문구(1,340자)로 만들었다. 아래 문구는 그 뒤 1,100자 이내로 줄인 판이다(내용 같음).
- 0.75초 서 있다가 첫발, 그 뒤 매 프레임 움직인다(같은 프레임 반복 없음).
- 꼬리는 1초부터 올라가 2초쯤 선다.
- 흰 털 색이 처음부터 끝까지 거의 같다(중간이 키프레임보다 약 1~2% 어두운 정도).

## v2 결과 (12-07)

[`stand_to_walk_left_v2.mov`](../videos/stand_to_walk_left_v2.mov). 움직임은 좋았지만 꼬리가 너무 늦게 올라갔다. 재 보니 꼬리는 2.8초까지 수평으로 있다가 마지막 1초에야 섰다.
- **원인:** 문구가 첫 프레임 꼬리를 "raised"라고 잘못 설명했다. 왼쪽 stand v1의 꼬리는 오른쪽보다 높게 휘었을 뿐, 실제로는 뒤로 낮게 수평으로 뻗고 끝이 말려 있다. 모델은 "이미 들려 있으니 끝 곡선으로 천천히"로 읽고 마지막에 몰아 올렸다.
- **v3:** 첫 프레임 꼬리를 "낮고 수평, 끝이 말림"으로 바로 적고, 첫발과 함께 올라가기 시작해 1.5초까지 끝 프레임의 선 곡선에 닿게 했다.
- **프롬프트로 못 고치는 것 두 가지:**
  - v2도 2프레임에 한 번 움직였다("no held or repeated frames"를 넣었는데도). 다시 생성해도 나올 수 있다.
  - 중간 프레임 흰 털이 약 4% 어둡다. 이건 이음매 색 맞춤으로 고친다.

## Runway 설정

| 항목 | 값 |
|---|---|
| 모델 · 모드 | Seedance 2.5 Flash · Keyframe |
| First Video Frame | [`calico_stand_left_keyframe_green_v1.png`](../../images/calico_stand_left_keyframe_green_v1.png) |
| Last Video Frame | [`calico_tail_up_left.png`](../../../tail_up/images/calico_tail_up_left.png) (왼쪽 H1) |
| 길이 · 해상도 · 비율 | 4초 · 720 · 걷기와 같은 비율 |
| 소리 | 끔 |

## 붙여 넣을 문구

```text
Locked wide shot, one 4s take, cat facing left. First frame: the given standing pose, legs together, tail held low and level with a curled tip. Last frame: the given mid-stride tail-up pose; end in exactly that pose, scale and position. The cat walks in place as on a treadmill: no screen travel; planted paws slide toward screen-right. 0-0.3s: stand still. 0.3-1.1s: with no pause, step off with the left front paw, then a hind paw. 1.1-4s: two stride cycles at a steady relaxed pace, footfall hind, same-side fore, opposite hind, opposite fore. The tail rises with the first step and reaches the upright curve of the last frame by 1.5s, then stays up and sways gently. Shoulders and hips level. Keep the exact face (brown on viewer-left, orange on viewer-right), outlines, markings, tail bands, cream-white fur at the keyframes' brightness, watercolor texture. Four legs. Smooth motion on every frame. Solid green #00FF00. No sitting, jumping, floor, shadow, zoom, pan, morphing, extra limbs or sound.
```

## 받은 뒤 확인

1. 첫 프레임은 stand 왼쪽 v1, 끝 프레임은 왼쪽 H1과 겹치는지
2. 0.5초쯤 첫발을 떼고, 선 채로 오래 머물지 않는지
3. 끝 1초의 걸음 속도와 발 위치가 왼쪽 걷기 반복(`walk_left_v1`) 첫 1초와 비슷한지
4. 옆으로 움직이거나 확대되지 않는지, 얼굴 무늬 좌우가 바뀌지 않는지

받은 영상은 `day/stand/to_tail_up/videos/`에 넣는다. 이름은 `stand_to_walk_left_v1.mov`로 바꾼다.
