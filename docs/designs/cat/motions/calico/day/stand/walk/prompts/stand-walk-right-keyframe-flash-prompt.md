# 삼색 고양이 서서 걷고 서기 (오른쪽, stand → stand) · Keyframe · Seedance 2.5 Flash

2026-12-07. 바닥에서 짧게 오가는 단위. 첫·끝 프레임이 모두 stand라 돌기·서서 뛰기와 자르지 않고 그대로 이어진다. 길게 갈 때는 이 영상을 이어 붙인다(걷다 잠깐 서고 다시 걷는다).
- **왜 만드나:** 걷기 시작(stand → tail_up)과 멈춤(tail_up → stand)을 짧게 이으려고 중간을 자르면, 걷기 중간에는 tail_up과 똑같은 자세가 없어서(다리 일치 약 96%, 끝 프레임은 98%) 이음새가 튄다(바닥 왕복 A).
- **꼬리:** 걷는 동안 올렸다가 서면서 내린다(사용자). 오른쪽 걷기 시작 v1의 "꼬리가 늦게 올라간다"를 피하려고 0.2~0.7초에 올리기 시작한다.
- **걸음 수:** 4초 안에 여섯 걸음쯤(0.7~3.3초). 화면에서 약 150~180px 간다(걷기 반복은 프레임당 약 2px).
- **서 있는 시간:** 앞 0.2초, 뒤 0.2초만 둔다(사용자: 줄이자). 끝에 조금 두는 건 마지막 프레임 자세로 정확히 들어가게 하려는 것이다. 바로 끝나게 하면 마지막 몇 프레임에서 자세가 휙 바뀔 수 있다. 서 있는 프레임은 앱에서 잘라도 튀지 않는다.
- 짝: [왼쪽 판](stand-walk-left-keyframe-flash-prompt.md). 두 판 문구는 방향 말고 같다.

## Runway 설정

| 항목 | 값 |
|---|---|
| 모델 · 모드 | Seedance 2.5 Flash · Keyframe |
| First · Last Video Frame | 둘 다 [`calico_stand_right_keyframe_green_v3.png`](../../images/calico_stand_right_keyframe_green_v3.png) |
| 길이 · 해상도 · 비율 | 4초 · 720 · 걷기와 같은 비율 |
| 소리 | 끔 |

## 붙여 넣을 문구 v2 (1,096자)

```text
Locked wide shot, one 4s take, cat facing right. Start and end in exactly the given standing keyframe: legs together, tail lowered, same scale and position. The cat walks in place as on a treadmill: body stays centered; planted paws slide backward. 0-0.2s: stand still. 0.2-0.7s: start walking with a short first step; the tail begins to rise. 0.7-3.3s: walk at a steady relaxed pace, footfall order hind, same-side fore, opposite hind, opposite fore, about six steps; the tail is held high in one fixed upright curve, same shape and tip position every step cycle, swaying slightly with the steps. 3.3-3.8s: slow down; a final small step sets the front paws together and the hind paws together, legs straight, while the tail lowers. 3.8-4s: stand still in the first-frame pose. Shoulders and hips stay level. Keep the exact face, facial patch sides, outlines, markings, tail bands, cream-white fur and watercolor texture. Four distinct legs. Smooth motion on every frame. Solid green #00FF00. Never sit or crouch. No jumping, floor, shadow, props, cuts, zoom, pan, morphing, extra limbs or sound.
```

## v1 결과 (12-08) → v2로 고침

- 영상: `../videos/stand_walk_right_v1.mov`. 매 프레임 움직임(24fps), 걸음 한 주기 약 24프레임(1초), 화면에서 프레임당 약 1.7px. 앞 0~20프레임은 서 있음, 걷기 22~81프레임.
- 걸음 중간에 같은 자세로 돌아오는 자리가 없었다. 다리가 맞는 34→59(88%)는 꼬리 끝 방향이 아예 달랐고(74%), 다리·꼬리가 둘 다 80%를 넘는 곳은 45→67(81%·82%) 하나였다. 한 주기 건너뛰기와 쭉 걷기 모두 이음새에서 어색했다.
- 원인: 꼬리가 걸음마다 다른 모양으로 흔들려 주기가 반복되지 않는다.
- 오른쪽은 한 주기 건너뛰기를 쓰지 않기로 함. 쭉 걷기를 위해 v2에서 꼬리를 "한 모양으로 높이 들고, 주기마다 같은 모양·같은 끝 위치, 걸음에 맞춰 조금만 흔듦"으로 바꿨다. 글자 수를 맞추려고 "with no screen travel"(no screen travel은 No 목록의 pan과 겹침), 마지막 걸음 표현, "in all", "only"를 줄였다.

### v1 문구 (1,072자)

```text
Locked wide shot, one 4s take, cat facing right. Start and end in exactly the given standing keyframe: legs together, tail lowered, same scale and position. The cat walks in place as on a treadmill: body stays centered with no screen travel; planted paws slide backward. 0-0.2s: stand still. 0.2-0.7s: start walking with a short first step; the tail begins to rise. 0.7-3.3s: walk at a steady relaxed pace, footfall order hind, same-side fore, opposite hind, opposite fore, about six steps in all; the tail is raised high in a soft upright curve and sways gently. 3.3-3.8s: slow down; a final small step brings the front paws side by side and the hind paws side by side, legs straight, while the tail lowers. 3.8-4s: stand still in the first-frame pose. Shoulders and hips stay level. Keep the exact face, facial patch sides, outlines, markings, tail bands, cream-white fur and watercolor texture. Four distinct legs. Smooth motion on every frame. Solid green #00FF00. Never sit or crouch. No jumping, floor, shadow, props, cuts, zoom, pan, morphing, extra limbs or sound.
```

## 받은 뒤 확인

1. 첫·끝 프레임이 stand와 겹치는지
2. 매 프레임 움직이는지(2프레임에 한 번 움직이면 다시)
3. 꼬리가 걷는 동안 올라가 있다가 서면서 내려가는지
4. 옆으로 움직이거나 확대되지 않는지, 땅에 닿은 발이 일정하게 뒤로 미끄러지는지(걸음 빠르기가 오른쪽 걷기와 비슷한지)

받은 영상은 `day/stand/walk/videos/`에 넣는다. 이름은 `stand_walk_right_v<번호>.mov`로 바꾼다.
