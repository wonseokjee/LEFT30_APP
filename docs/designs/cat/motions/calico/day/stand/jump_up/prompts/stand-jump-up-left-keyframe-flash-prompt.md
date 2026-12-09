# 삼색 고양이 서서 위로 뛰기 (왼쪽, stand → stand) · Keyframe · Seedance 2.5 Flash

2026-12-07. [오른쪽 판](stand-jump-up-keyframe-flash-prompt.md)(v2 확정)에서 `facing right`만 `facing left`로 바꿨다. 목록 규칙대로 왼쪽 판은 반전하지 않고 따로 만든다.

- 꼬리·얼굴은 키프레임 그림이 정하므로 오른쪽 문구를 그대로 둔다(`tail lowered`, `Keep the face, patch sides, ...`).
- 지금 한 바퀴(낮은 발판 왼쪽, 높은 발판 오른쪽)에서는 오른쪽으로만 올라가서 이 판은 다른 동선(예: 오른쪽에서 왼쪽 발판으로)에 쓴다. 급하지 않다.

## Runway 설정

| 항목 | 값 |
|---|---|
| 모델 · 모드 | Seedance 2.5 Flash · Keyframe |
| First · Last Video Frame | 둘 다 [`calico_stand_left_keyframe_green_v1.png`](../../images/calico_stand_left_keyframe_green_v1.png) |
| 길이 · 해상도 · 비율 | 4초 · 720 · 걷기와 같은 비율 |
| 소리 | 끔 |

## 붙여 넣을 문구 (1,081자)

```text
One locked 4s take, cat facing left. Start and end in exactly the given standing keyframe: legs together, tail lowered, same scale and position. Treadmill shot: the cat's chest stays at the same horizontal spot. The leap's height shows in the pose, not in frame position: the body moves up only a little, and the whole cat, ear tips included, stays inside with a wide margin above the head. 0-0.3s: stand still, eyes on a high ledge far ahead. 0.3-1.1s: without walking, crouch low, a small hip wiggle. 1.1-1.9s: a long, high leap up onto that ledge: body stretched out long and angled upward about 30 degrees, forelegs reaching far forward and up, hind legs extended straight back, tail streaming behind. 1.9-2.5s: forepaws land first on the same baseline, then hind paws. 2.5-3.3s: bring the paws together and rise into the standing pose. 3.3-4s: stand still. Keep the face, patch sides, markings, tail bands, cream-white fur and watercolor texture. Four legs. Smooth motion on every frame. Solid green #00FF00. No walking steps, zoom, pan, crop, shadow, morphing or extra limbs.
```

## 받은 뒤 확인

1. 첫·끝 프레임이 stand 왼쪽 v1과 겹치는지
2. 귀 끝까지 화면 안에 있는지
3. 길고 높게(위로 30도쯤) 뛰는지, 앞발 → 뒷발 착지인지
4. 매 프레임 움직이는지

받은 영상은 `day/stand/jump_up/videos/`에 넣는다. 이름은 `stand_jump_up_left_v<번호>.mov`로 바꾼다.
