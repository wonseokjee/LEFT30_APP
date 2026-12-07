# 삼색 고양이 걷기 반복 · Keyframe · Seedance 2.5 Flash

2026-12-05. 공통 규칙은 [`../../../VIDEO_MOTION_RULES.md`](../../../../../../VIDEO_MOTION_RULES.md)를 따른다. 이 문서는 그 규칙으로 만드는 첫 영상이다.

## 왜 Extend가 아니라 Keyframe인가

| | Extend(지금까지) | Keyframe(이번부터) |
|---|---|---|
| 시작 | 앞 영상의 끝 프레임 | 승인된 그림 |
| 끝 | 정할 수 없음 | 승인된 그림 |
| 이을수록 | 무늬·털 색·화질이 조금씩 흘러가고 쌓인다 | 매번 승인 그림으로 돌아와 쌓이지 않는다 |
| 반복 | 끝 자세가 처음과 달라 끊긴다 | 처음 = 끝이라 이어진다 |
| 순서 | 만든 순서대로만 이어진다 | 같은 자세로 끝나는 영상끼리 어떤 순서로도 이어진다 |

Extend는 한 번만 쓸 긴 장면에는 편하다. 하지만 앱은 걷기, 점프, 앉기를 그때그때 다른 순서로 잇는 **조각 모음**이라 Keyframe이 맞다.

## 기준 자세

승인 그림 `calico_cat_tail_up.png`가 이미 **걸음 중간 자세**(앞발 하나가 나가 있고 꼬리를 세움)다. 그래서 걷기·점프용 기준 자세 H1으로 바로 쓴다. 새 그림을 만들지 않는다.

- 파일: [calico_tail_up_right.png](../../images/calico_tail_up_right.png)
- 1598×1298 녹색 `#00FF00`, 원본의 55%, 고양이 폭 약 43%, 발 바닥선 y 941

## Runway 설정

| 항목 | 값 |
|---|---|
| 모델 | Seedance 2.5 **Flash** |
| 모드 | **Keyframe** |
| First Video Frame | `calico_tail_up_right.png` |
| Last Video Frame | **같은 파일** |
| 길이 | 4초 |
| 해상도 | 720 |
| 비율 | 이미지(약 1.23:1)에 가장 가까운 것. 고르면 고양이가 잘리지 않는지 미리보기로 확인 |
| 소리 | 끔 |
| 다운로드 | MOV |

## 붙여 넣을 문구 (876자, 900자 안)

```text
Locked wide shot, one 4s take, cat facing right. The first and last frames are the given keyframe; start and end in exactly that pose, scale and position so the clip loops seamlessly. In between, the cat walks in place as on a treadmill: body stays centered with no screen travel, and planted paws slide backward at a steady speed. Upright natural walk, exactly three full stride cycles. Footfall order: hind, same-side fore, opposite hind, opposite fore. Shoulders and hips rise and fall slightly; head steady with the keyframe's upward glance. Tail stays up with a gentle sway. Keep the exact face, outlines, patch shapes and positions, tail bands, cream-white base fur and watercolor texture of the keyframe; no pink tint, blur, simplification or repainting. Four distinct legs. Solid green #00FF00. No floor, shadow, props, cuts, zoom, pan, morphing, extra limbs or sound.
```

- **제자리 걷기:** 화면 이동은 앱이 준다(`VIDEO_MOTION_RULES.md` 3절).
- **땅에 닿은 발이 일정하게 뒤로 감:** 앱이 그 속도로 옮기면 발이 미끄러지지 않는다.
- **4초에 정확히 세 걸음 주기:** 끝 프레임을 처음과 같은 자세로 끝내기 위해서다. 기존 걷기는 약 1.23초 주기였다.
- **발 순서:** [`../walk_reference_analysis/README.md`](../../../../_archive/walk_reference_analysis/README.md)의 관찰(뒷발 → 같은 쪽 앞발 → 반대 뒷발 → 반대 앞발)을 따랐다.
- **Keyframe 모드:** `@Video` 참조를 함께 넣을 수 없다면 걸음새는 문구로만 전한다.

## 받은 뒤 확인

1. **첫·끝 프레임:** 기준 그림과 겹치는지 본다(무늬, 위치, 크기).
2. **걸음 주기:** 땅에 닿은 발 위치를 프레임별로 재서 주기가 일정한지, 4초에 몇 주기인지 본다. 정수가 아니면 반복할 때 튄다.
3. **같은 프레임 두 번:** Flash에서 같은 프레임이 두 번씩 나오는 구간이 있으면 걸음이 끊겨 보인다.
4. **흐름:** 중간에 무늬, 흰 털 색, 선이 흘러가지 않는지 본다(2초 근처가 기준 그림에서 가장 멀다).
5. **잘림:** 귀·꼬리·발·수염이 잘리지 않았는지, 녹색이 고르게 깔렸는지 본다.
6. **누끼:** 통과하면 [`../../../VIDEO_CHROMA_KEY_WORKFLOW.md`](../../../../../../VIDEO_CHROMA_KEY_WORKFLOW.md)로 누끼를 딴다. 기존 걷기 파일은 지우지 않는다. 새 이름은 `calico_walk_kf_v1`로 한다.

결과가 나오면 design-cat에서 실제 폰 크기 반복 시안으로 확인한다.
