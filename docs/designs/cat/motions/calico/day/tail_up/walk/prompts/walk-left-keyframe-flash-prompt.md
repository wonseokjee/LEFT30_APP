# 삼색 고양이 왼쪽 걷기 반복 · Keyframe · Seedance 2.5 Flash

2026-12-07. 오른쪽 [걷기 반복](walk-keyframe-flash-prompt.md)(`walk_right_v2`) 문구에서 방향을 바꾸고 두 가지를 더했다.

- **얼굴 색:** 화면 왼쪽이 갈색, 오른쪽이 주황이라고 한 줄 적었다. 확인용이다. 지금까지 왼쪽 판이 들어간 영상(왼쪽 to_stand, 돌기 두 방향)에서 무늬가 뒤집힌 적은 없다. 첫·끝 프레임이 같고 고개도 돌리지 않는 걷기 반복은 뒤집힐 가능성이 더 낮다.
- **끝까지 같은 속도:** 오른쪽 걷기는 끝 키프레임에 다가가며 94·95·0프레임이 거의 멈춰서, 앱에서는 1~93프레임만 돌린다([VIDEO_MOTION_RULES.md](../../../../../../VIDEO_MOTION_RULES.md) 4절). 왼쪽은 처음부터 끝 프레임까지 속도를 늦추지 말라고 적었다. 그래도 느려지면 오른쪽처럼 잘라 쓴다.

## 결과

**v1을 일단 쓴다(12-07): [`walk_left_v1.mov`](../videos/walk_left_v1.mov).** 테스트하다 어색하면 아래 v2 문구로 다시 만든다. 걷기 시작 영상과 이어 보니 넘어가는 순간 매끄러운 걸음이 뚝뚝 끊기는 걸음으로 바뀌어 어색했다. v2 문구에 "매 프레임 움직임, 같은 프레임 반복 없음"을 넣었다.
- 얼굴 무늬는 끝까지 맞고, 크기와 발바닥 선(y632)은 오른쪽 걷기와 같다.
- 끝에서 느려지지 않아 0~95프레임을 모두 반복한다(96은 0과 같은 키프레임이라 뺀다).
- 홀수 프레임이 앞 프레임과 거의 같아 실제 움직임은 2프레임마다 한 번이다. 브라우저에서 오른쪽 걷기와 나란히 보고 괜찮다고 했다.
- 땅에 닿은 발은 움직이는 프레임마다 약 15px, 평균하면 오른쪽(약 12px)과 비슷하게 미끄러진다.

## Runway 설정

| 항목 | 값 |
|---|---|
| 모델 · 모드 | Seedance 2.5 Flash · Keyframe |
| First · Last Video Frame | 둘 다 [`calico_tail_up_left.png`](../../images/calico_tail_up_left.png) |
| 길이 · 해상도 · 비율 | 4초 · 720 · 오른쪽 걷기와 같은 비율 |
| 소리 | 끔 |

## 붙여 넣을 문구

```text
Locked wide shot, one 4s take, cat facing left. The first and last frames are the given keyframe; start and end in exactly that pose, scale and position so the clip loops seamlessly. The cat walks in place as on a treadmill: body centered, no screen travel; planted paws slide toward screen-right at a steady speed. Natural upright walk, exactly three stride cycles at one constant pace to the very last frame, no slowing before the end. Smooth motion on every frame, no held frames. Footfall: hind, same-side fore, opposite hind, opposite fore. Shoulders and hips rise and fall slightly; head steady with the keyframe's upward glance. Tail up with a gentle sway. Keep the face colors (brown on viewer-left, orange on viewer-right), exact outlines, patches, tail bands, cream-white fur and watercolor texture; no blur or repainting. Four legs. Solid green #00FF00. No floor, shadow, props, cuts, zoom, pan, morphing, extra limbs or sound.
```

## 받은 뒤 확인

1. 첫·끝 프레임이 왼쪽 tail_up과 겹치는지
2. 얼굴 무늬가 화면 왼쪽 갈색, 오른쪽 주황으로 끝까지 유지되는지
3. 4초에 세 걸음 주기인지, 끝 몇 프레임에서 느려지지 않는지(느려지면 그 프레임을 빼고 반복)
4. 걸음 속도(땅에 닿은 발이 미끄러지는 속도)가 오른쪽 걷기(프레임당 원본 약 11px)와 비슷한지
5. 옆으로 움직이거나 확대되지 않는지, 귀·꼬리·발이 잘리지 않는지

받은 영상은 `day/tail_up/walk/videos/`에 넣는다. 이름은 `walk_left_v1.mov`로 바꾼다.
