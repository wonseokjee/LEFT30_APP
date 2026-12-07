# 삼색 고양이 stand → 걷기 시작 · Keyframe · Seedance 2.5 Flash

2026-12-07. 짝 영상: [걷기 → stand](../../../tail_up/to_stand/prompts/walk-to-stand-keyframe-flash-prompt.md). 걷기 문구: [walk-keyframe-flash-prompt.md](../../../tail_up/walk/prompts/walk-keyframe-flash-prompt.md).

## 왜 따로 만드나

처음에는 tail_up → stand → tail_up 영상 하나([to-stand 프롬프트](../../../tail_up/to_stand/prompts/to-stand-keyframe-flash-prompt.md))를 잘라 썼다. 하지만 서 있다가 걸을 때 어색했다. 고양이가 0.75초 만에 꼬리를 올리고 다리를 벌려 H1 자세를 만든 뒤에야 걷기 시작했기 때문이다. 이음매를 걸음 중간으로 옮기고 가감속을 넣어 봤지만(v2) 그래도 어색했다.

진짜 고양이는 선 채로 꼬리를 먼저 올리지 않는다. 첫발을 떼고 걸으면서 꼬리를 올린다. 그래서 stand를 첫 프레임, H1을 끝 프레임으로 두고 걷기 시작하는 동작을 따로 만든다. 끝이 H1이라 걷기 반복으로 바로 이어진다.

## Runway 설정

| 항목 | 값 |
|---|---|
| 모델 · 모드 | Seedance 2.5 Flash · Keyframe |
| First Video Frame | [`calico_stand_right_keyframe_green_v3.png`](../../images/calico_stand_right_keyframe_green_v3.png) |
| Last Video Frame | [`calico_tail_up_right.png`](../../../tail_up/images/calico_tail_up_right.png) (H1) |
| 길이 · 해상도 · 비율 | 4초 · 720 · 걷기와 같은 비율 |
| 소리 | 끔 |

## 붙여 넣을 문구

```text
Locked wide shot, one 4s take, cat facing right. First frame: the given standing pose with legs together and tail lowered. Last frame: the given mid-stride tail-up pose; end in exactly that pose, scale and position. The cat walks in place as on a treadmill: body stays centered with no screen travel; planted paws slide backward. 0-0.5s: stand still, one small weight shift. 0.5-1.3s: start walking, lifting the right front paw for a short first step, then a hind paw; the tail begins to rise as the cat moves. 1.3-4s: exactly two full stride cycles at a steady relaxed walking pace, footfall order hind, same-side fore, opposite hind, opposite fore; the tail rises into the raised curve of the last frame by 2.5s and sways gently. Shoulders and hips stay level. Keep the exact face, facial patch sides, outlines, markings, tail bands, cream-white fur and watercolor texture. Four distinct legs. Solid green #00FF00. No sitting, jumping, floor, shadow, props, cuts, zoom, pan, morphing, extra limbs or sound.
```

- **첫발:** 0.5초 서 있다가 첫발을 짧게 뗀다. 걷기 속도는 1.3초부터 붙는다. 앱도 이 구간에 이동 속도를 0에서 걷기 속도로 올린다.
- **꼬리:** 걸으면서 올린다(2.5초까지).
- **걸음 속도:** 1.3~4초는 걷기 반복과 같은 걸음 속도로 두 주기를 걷는다. 걷기 반복은 4초에 세 주기, 한 주기 약 1.33초다.

## 받은 뒤 확인

1. 첫 프레임은 stand v3, 끝 프레임은 H1과 겹치는지
2. 꼬리가 선 채로 먼저 올라가지 않고, 걸으면서 올라가는지
3. 끝 1초의 걸음 속도와 발 위치가 걷기 반복 첫 1초와 비슷한지(이어 붙일 때 튀지 않게)
4. 옆으로 움직이거나 확대되지 않는지, 얼굴 무늬 좌우가 바뀌지 않는지

받은 영상 이름: `day/stand/to_tail_up/videos/stand_to_walk_right_v1.mov`
