# 삼색 고양이 서서 걷고 서기 (왼쪽, stand → stand) · Keyframe · Seedance 2.5 Flash

2026-12-07. 바닥에서 짧게 오가는 단위. 첫·끝 프레임이 모두 stand라 돌기·서서 뛰기와 자르지 않고 그대로 이어진다. 길게 갈 때는 이 영상을 이어 붙인다(걷다 잠깐 서고 다시 걷는다).
- **왜 만드나:** 걷기 시작(stand → tail_up)과 멈춤(tail_up → stand)을 짧게 이으려고 중간을 자르면, 걷기 중간에는 tail_up과 똑같은 자세가 없어서(다리 일치 약 96%, 끝 프레임은 98%) 이음새가 튄다(바닥 왕복 A).
- **꼬리:** 걷는 동안 올렸다가 서면서 내린다(사용자). 오른쪽 걷기 시작 v1의 "꼬리가 늦게 올라간다"를 피하려고 0.2~0.7초에 올리기 시작한다.
- **걸음 수:** 4초 안에 여섯 걸음쯤(0.7~3.3초). 화면에서 약 150~180px 간다(걷기 반복은 프레임당 약 2px).
- **서 있는 시간:** 앞 0.2초, 뒤 0.2초만 둔다(사용자: 줄이자). 끝에 조금 두는 건 마지막 프레임 자세로 정확히 들어가게 하려는 것이다. 바로 끝나게 하면 마지막 몇 프레임에서 자세가 휙 바뀔 수 있다. 서 있는 프레임은 앱에서 잘라도 튀지 않는다.
- 짝: [오른쪽 판](stand-walk-right-keyframe-flash-prompt.md). 두 판 문구는 방향 말고 같다.

## v1 확정 (12-07)

v1로 확정한다. 앱에서 쓰는 법(이어 보기 `cat-stand-20261207/stand-walk-left.html`):
- **재생 0.8배.** 발 놀림이 빨라서 늦추면 느긋하게 걷는다. 12fps라도 0.8배는 괜찮다(사용자).
- **앞 서 있기(0~19프레임)는 자른다.** 20프레임부터 쓴다.
- **길이 세 가지:** 짧게 = 0~46 → 63~96(한 주기 건너뜀, 약 82px) · 전체 = 0~96(약 114px) · 쭉 걷기 = 0~62 → (47~62 × N) → 63~96(한 주기마다 약 33px 더). 이음새는 모두 47번과 63번이 같은 자리(다리 일치 93%)다. 사용자가 셋 다 괜찮다고 했다.
- 걷는 거리는 땅에 닿은 발이 미끄러지는 양으로 옮긴다. 48·54·56프레임은 발 추적이 놓쳐 앞뒤 걸음 값으로 메웠다.
- 오른쪽은 같은 문구로 만든다. 빠르기는 문구에 적지 않는다(사용자).

## v1 결과 (12-07)

[`stand_walk_left_v1.mov`](../videos/stand_walk_left_v1.mov), 이어 보기 `cat-stand-20261207/stand-walk-left.html`.
- **걸음이 빠름(사용자):** 걸음 한 주기가 16프레임(0.67초)으로, 오른쪽 걷기 반복(약 32프레임)의 두 배 빠르기로 발을 놀린다. 걸음 폭은 작아 화면에서 프레임당 약 1.5px 간다.
- **2프레임에 한 번 움직임(12fps).**
- **앞 1.1초 서 있음**(문구는 0.2초). 1.1~3.5초 걷고 3.6초부터 선다. 꼬리는 걷는 동안 잘 올라갔다 내려간다.
- **짧게 자르기:** 한 주기(16프레임)를 건너뛰는 0~46 → 63~96만 다리 일치 93%로 맞는다. 다른 건너뛰기는 85% 아래.

## Runway 설정

| 항목 | 값 |
|---|---|
| 모델 · 모드 | Seedance 2.5 Flash · Keyframe |
| First · Last Video Frame | 둘 다 [`calico_stand_left_keyframe_green_v1.png`](../../images/calico_stand_left_keyframe_green_v1.png) |
| 길이 · 해상도 · 비율 | 4초 · 720 · 걷기와 같은 비율 |
| 소리 | 끔 |

## 붙여 넣을 문구 (1,071자)

```text
Locked wide shot, one 4s take, cat facing left. Start and end in exactly the given standing keyframe: legs together, tail lowered, same scale and position. The cat walks in place as on a treadmill: body stays centered with no screen travel; planted paws slide backward. 0-0.2s: stand still. 0.2-0.7s: start walking with a short first step; the tail begins to rise. 0.7-3.3s: walk at a steady relaxed pace, footfall order hind, same-side fore, opposite hind, opposite fore, about six steps in all; the tail is raised high in a soft upright curve and sways gently. 3.3-3.8s: slow down; a final small step brings the front paws side by side and the hind paws side by side, legs straight, while the tail lowers. 3.8-4s: stand still in the first-frame pose. Shoulders and hips stay level. Keep the exact face, facial patch sides, outlines, markings, tail bands, cream-white fur and watercolor texture. Four distinct legs. Smooth motion on every frame. Solid green #00FF00. Never sit or crouch. No jumping, floor, shadow, props, cuts, zoom, pan, morphing, extra limbs or sound.
```

## 받은 뒤 확인

1. 첫·끝 프레임이 stand와 겹치는지
2. 매 프레임 움직이는지(2프레임에 한 번 움직이면 다시)
3. 꼬리가 걷는 동안 올라가 있다가 서면서 내려가는지
4. 옆으로 움직이거나 확대되지 않는지, 땅에 닿은 발이 일정하게 뒤로 미끄러지는지(걸음 빠르기가 오른쪽 걷기와 비슷한지)

받은 영상은 `day/stand/walk/videos/`에 넣는다. 이름은 `stand_walk_left_v<번호>.mov`로 바꾼다.
