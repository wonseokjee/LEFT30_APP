# 삼색 고양이 걷기 → stand 멈춤 · Keyframe · Seedance 2.5 Flash

2026-12-07. 짝 영상과 따로 만드는 이유: [stand → 걷기 시작](../../../stand/to_tail_up/prompts/stand-to-walk-keyframe-flash-prompt.md). 이 영상은 같은 폴더의 [to-stand 프롬프트](to-stand-keyframe-flash-prompt.md)(tail_up → stand → tail_up)를 대신한다.

## Runway 설정

| 항목 | 값 |
|---|---|
| 모델 · 모드 | Seedance 2.5 Flash · Keyframe |
| First Video Frame | [`calico_tail_up_right.png`](../../images/calico_tail_up_right.png) (H1) |
| Last Video Frame | [`calico_stand_right_keyframe_green_v3.png`](../../../stand/images/calico_stand_right_keyframe_green_v3.png) |
| 길이 · 해상도 · 비율 | 4초 · 720 · 걷기와 같은 비율 |
| 소리 | 끔 |

## 붙여 넣을 문구

```text
Locked wide shot, one 4s take, cat facing right. First frame: the given mid-stride tail-up pose; start in exactly that pose, scale and position. Last frame: the given standing pose with legs together and tail lowered; end in exactly that pose. The cat walks in place as on a treadmill: body stays centered with no screen travel; planted paws slide backward. 0-1.3s: one full stride cycle at the same steady relaxed pace as a normal walk, footfall order hind, same-side fore, opposite hind, opposite fore, tail raised and swaying. 1.3-2.8s: slow down over two shorter steps; the tail gradually lowers. 2.8-3.4s: a final small step brings the front paws side by side and the hind paws side by side, legs straight, hips up. 3.4-4s: stand still in the last-frame pose. Shoulders and hips stay level. Keep the exact face, facial patch sides, outlines, markings, tail bands, cream-white fur and watercolor texture. Four distinct legs. Solid green #00FF00. Never sit or crouch. No jumping, floor, shadow, props, cuts, zoom, pan, morphing, extra limbs or sound.
```

- **첫 1.3초:** 걷기 반복과 같은 속도로 한 주기를 걷는다. 걷기에서 넘어올 때 속도가 튀지 않는다.
- **멈춤:** 두 걸음 동안 속도를 줄이며 꼬리를 내리고, 마지막 작은 걸음으로 다리를 모은다. 앱도 이 구간에 이동 속도를 0으로 줄인다.
- **앉지 않기:** 첫 stand 시도에서 앉는 자세가 나왔다. 그래서 `Never sit or crouch`와 `legs straight, hips up`을 넣었다.

## 받은 뒤 확인

1. 첫 프레임은 H1, 끝 프레임은 stand v3와 겹치는지
2. 첫 1초의 걸음이 걷기 반복과 같은 속도인지
3. 멈추면서 꼬리가 내려가고, 앉거나 웅크리지 않는지
4. 옆으로 움직이거나 확대되지 않는지, 얼굴 무늬 좌우가 바뀌지 않는지

받은 영상 이름: `day/tail_up/to_stand/videos/walk_to_stand_right_v1.mov`
