# 삼색 고양이 긴 가로 점프 · Keyframe · Seedance 2.5 Flash

2026-12-05. 공통 규칙: [`../../../VIDEO_MOTION_RULES.md`](../../../../../../VIDEO_MOTION_RULES.md). 걷기와 같은 설정으로 만들어야 이을 때 화질이 맞는다: [`walk-keyframe-flash-prompt.md`](../../walk/prompts/walk-keyframe-flash-prompt.md).

## Runway 설정 (걷기와 똑같이)

| 항목 | 값 |
|---|---|
| 모델 · 모드 | Seedance 2.5 Flash · Keyframe |
| First · Last Video Frame | 둘 다 [`reference_small_55pct/calico_tail_up_small_55pct.png`](../../images/calico_tail_up_right.png) |
| 길이 · 해상도 · 비율 | 4초 · 720 · 걷기 때 고른 비율 그대로 |
| 소리 | 끔 |

## 붙여 넣을 문구 (894자)

```text
Locked shot, one 4s take, cat facing right. First and last frames are the given keyframe; start and end in exactly that pose, scale and position. Fixed scale, cat centered, minimal screen travel. The stretched leap stays within the central 70%; tail, ears, whiskers and paws stay inside with margins. 0-0.8s: one walking step from the keyframe pose; 0.8-1.3s: crouch; 1.3-2.1s: push off with hind legs into a long, shallow leap, torso nearly horizontal, forepaws reaching forward; 2.1-2.7s: front then hind paws land on the original baseline; 2.7-4s: absorb the landing and walk back into the keyframe pose. Keep the exact face, outlines, patch shapes and positions, tail bands, cream-white base fur and watercolor texture of the keyframe; no pink tint, blur or repainting. Four distinct legs. Solid green #00FF00. No zoom, pan, crop, floor, shadow, props, cuts, morphing, extra limbs or sound.
```

- 시작과 끝이 걷기와 같은 자세라, 걷기 → 점프 → 걷기로 바로 이어진다.
- 착지 뒤 "걸어서 기준 자세로 돌아오기"를 넣었다. 서서 끝나면 걷기로 넘어갈 때 멈칫한다.
- 가장 길게 뻗은 자세는 화면의 70% 안. 이전 55% 점프는 63.9%였고 잘리지 않았다.

## 받은 뒤 확인

1. 첫·끝 프레임이 기준 그림과 겹치는지
2. 귀·꼬리·발·수염 잘림 없음, 점프 순간 확대 없음
3. 걷기 새 영상과 같은 화질·흰 털 색인지(같은 크기로 나란히)
4. 도약 중 무늬·얼굴이 바뀌지 않는지
