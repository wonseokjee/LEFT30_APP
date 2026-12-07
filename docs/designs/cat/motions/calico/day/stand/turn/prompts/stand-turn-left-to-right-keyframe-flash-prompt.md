# 삼색 고양이 stand 돌기(왼쪽 → 오른쪽) · Keyframe · Seedance 2.5 Flash

2026-12-07. 짝 영상 [오른쪽 → 왼쪽](stand-turn-right-to-left-keyframe-flash-prompt.md)(v2 확정)의 문구에서 방향만 바꿨다. 고개와 시선이 먼저 새 방향을 보고 몸이 따라 도는 순서는 그대로다. 귀 쫑긋("뒤에서 소리를 들은 고양이처럼")은 넣지 않는다.

## Runway 설정

| 항목 | 값 |
|---|---|
| 모델 · 모드 | Seedance 2.5 Flash · Keyframe |
| First Video Frame | [`calico_stand_left_keyframe_green_v1.png`](../../images/calico_stand_left_keyframe_green_v1.png) |
| Last Video Frame | [`calico_stand_right_keyframe_green_v3.png`](../../images/calico_stand_right_keyframe_green_v3.png) |
| 길이 · 해상도 · 비율 | 4초 · 720 · 다른 55% 클립과 같은 비율 |
| 소리 | 끔 |

## 붙여 넣을 문구

```text
Locked shot, one 4s take. Start in the given left-facing standing pose, end in the given right-facing standing pose; same scale, center and paw baseline. Head and gaze lead. 0-0.2s: hold. 0.2-0.8s: only the head turns: the cat looks over its shoulder toward screen-right; body and paws stay facing left. 0.8-2.8s: the body follows: front paws step around in small steps, the spine bends into a soft C-curve, then hind paws step around. The head keeps looking screen-right and slightly up the whole time, never at the camera, never locked to the body. The tail swings around and lowers into the right keyframe's relaxed low curve. 2.8-3.6s: the body straightens under the turned head. 3.6-4s: settle into the right keyframe. Stay upright; never sit or crouch. Facial colors as in both keyframes: brown on viewer-left of the face, orange on viewer-right. Keep markings, tail bands, cream fur, watercolor texture. Four legs. Solid green #00FF00. No sideways travel, jump, instant flip, turntable or statue-like rotation, zoom, pan, crop, morph, extra limbs, shadow or sound.
```

- **v1로 확정(12-07): [`turn_left_to_right_v1.mov`](../videos/turn_left_to_right_v1.mov).** 오른쪽 → 왼쪽(v2)보다 조금 빠르게 돈다. 두 방향이 똑같으면 더 어색해서 그대로 쓴다.
- **꼬리:** 왼쪽 stand는 꼬리가 높게 휘어 있고 오른쪽 stand는 낮게 늘어져 있다. 그래서 돌면서 꼬리가 내려가게 썼다(오른쪽 → 왼쪽은 올라가게).

## 받은 뒤 확인

1. 첫 프레임은 stand 왼쪽 v1, 끝 프레임은 stand 오른쪽 v3와 겹치는지
2. 고개와 눈이 먼저 오른쪽을 보고(몸은 아직 왼쪽), 몸이 따라 도는 동안 고개가 계속 오른쪽을 보는지. 카메라를 바라보거나 몸 전체가 한 덩어리로 돌지 않는지
3. 정면을 보는 순간에 없던 무늬나 다리가 생기지 않는지. 얼굴이 화면 왼쪽 갈색, 오른쪽 주황인지
4. 앉거나 웅크리지 않는지, 옆으로 움직이지 않는지

받은 영상은 `day/stand/turn/videos/`에 넣는다. 이름은 `turn_left_to_right_v1.mov`로 바꾼다.
