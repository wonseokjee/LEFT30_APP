# 삼색 고양이 걷기 → stand 멈춤 (왼쪽) · Keyframe · Seedance 2.5 Flash

2026-12-07. [오른쪽 판](walk-to-stand-keyframe-flash-prompt.md)(v1 확정)에서 방향과 꼬리만 바꿨다. 짝 영상: [stand → 걷기 시작 (왼쪽)](../../../stand/to_tail_up/prompts/stand-to-walk-left-keyframe-flash-prompt.md).

- **방향:** `facing left`, 땅에 닿은 발은 화면 오른쪽(뒤쪽)으로 미끄러진다.
- **꼬리:** 왼쪽 stand v1의 꼬리는 뒤로 낮게 수평으로 뻗고 끝이 말려 있다(처음엔 "들려 있다"고 잘못 써서 12-07에 고침). 멈추면서 꼬리를 그 자세로 내린다.

## Runway 설정

| 항목 | 값 |
|---|---|
| 모델 · 모드 | Seedance 2.5 Flash · Keyframe |
| First Video Frame | [`calico_tail_up_left.png`](../../images/calico_tail_up_left.png) (왼쪽 H1) |
| Last Video Frame | [`calico_stand_left_keyframe_green_v1.png`](../../../stand/images/calico_stand_left_keyframe_green_v1.png) |
| 길이 · 해상도 · 비율 | 4초 · 720 · 걷기와 같은 비율 |
| 소리 | 끔 |

## 붙여 넣을 문구

```text
Locked wide shot, one 4s take, cat facing left. First frame: the given mid-stride tail-up pose; start in exactly that pose, scale and position. Last frame: the given standing pose, legs together, tail held low and level with a curled tip; end in exactly that pose. The cat walks in place as on a treadmill: no screen travel; planted paws slide toward screen-right. 0-1.3s: one stride cycle at a normal steady pace, footfall hind, same-side fore, opposite hind, opposite fore, tail up and swaying. 1.3-2.8s: slow down over two shorter steps while the tail lowers to the level curve of the last frame. 2.8-3.4s: a final small step brings front paws together and hind paws together, legs straight, hips up. 3.4-4s: stand still. Shoulders and hips level. Keep the exact face (brown on viewer-left, orange on viewer-right), outlines, markings, tail bands, cream-white fur, watercolor texture. Four legs. Solid green #00FF00. Never sit or crouch. No jumping, floor, shadow, zoom, pan, morphing, extra limbs or sound.
```

## 받은 뒤 확인

1. 첫 프레임은 왼쪽 H1, 끝 프레임은 stand 왼쪽 v1과 겹치는지
2. 첫 1초의 걸음이 왼쪽 걷기 반복과 같은 속도인지
3. 앉거나 웅크리지 않는지
4. 옆으로 움직이거나 확대되지 않는지, 얼굴 무늬 좌우가 바뀌지 않는지

받은 영상은 `day/tail_up/to_stand/videos/`에 넣는다. 이름은 `walk_to_stand_left_v1.mov`로 바꾼다.
