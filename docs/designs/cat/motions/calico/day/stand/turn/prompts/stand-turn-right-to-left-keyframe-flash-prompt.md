# 삼색 고양이 stand 돌기(오른쪽 → 왼쪽) · Keyframe · Seedance 2.5 Flash

2026-12-07. 방향은 stand에서만 바꾼다([ASSET_LIST.md](../../../../ASSET_LIST.md)). 걷다가 돌아설 때는 걷기 → stand → 돌기 → stand → 걷기로 잇는다. 예전 tail_up 돌기 프롬프트는 [`_archive/turn/`](../../../../_archive/turn/tail-up-turn-right-to-left-keyframe-flash-prompt.md)에 있다.

## 끝 프레임

왼쪽 stand v1(12-07 확정). 왼쪽 tail_up으로 만든 to_stand 영상 45프레임에서 뽑았다([to-stand 프롬프트의 "왼쪽 판"](../../../tail_up/to_stand/prompts/to-stand-keyframe-flash-prompt.md)). 꼬리가 오른쪽 stand보다 높게 휘어 있어서, 돌면서 꼬리가 올라가게 썼다.

## Runway 설정

| 항목 | 값 |
|---|---|
| 모델 · 모드 | Seedance 2.5 Flash · Keyframe |
| First Video Frame | [`calico_stand_right_keyframe_green_v3.png`](../../images/calico_stand_right_keyframe_green_v3.png) |
| Last Video Frame | [`calico_stand_left_keyframe_green_v1.png`](../../images/calico_stand_left_keyframe_green_v1.png) |
| 길이 · 해상도 · 비율 | 4초 · 720 · 다른 55% 클립과 같은 비율 |
| 소리 | 끔 |

## 붙여 넣을 문구

```text
Locked shot, one 4s take. Start in the given right-facing standing pose, end in the given left-facing standing pose; same scale, center and paw baseline. Head and gaze lead. 0-0.2s: hold. 0.2-0.8s: only the head turns: the cat looks over its shoulder toward screen-left; body and paws stay facing right. 0.8-2.8s: the body follows: front paws step around in small steps, the spine bends into a soft C-curve, then hind paws step around. The head keeps looking screen-left and slightly up the whole time, never at the camera, never locked to the body. The tail swings around and rises into the left keyframe's curve. 2.8-3.6s: the body straightens under the turned head. 3.6-4s: settle into the left keyframe. Stay upright; never sit or crouch. Facial colors as in both keyframes: brown on viewer-left of the face, orange on viewer-right. Keep markings, tail bands, cream fur, watercolor texture. Four legs. Solid green #00FF00. No sideways travel, jump, instant flip, turntable or statue-like rotation, zoom, pan, crop, morph, extra limbs, shadow or sound.
```

- **v2로 확정(12-07): [`turn_right_to_left_v2.mov`](../videos/turn_right_to_left_v2.mov).** 고개가 먼저 왼쪽을 보고 몸이 따라 돌아 자연스럽다. "뒤에서 소리를 들은 고양이처럼"을 넣었더니 귀가 쫑긋 섰는데, 없어도 돼서 위 문구에서는 그 부분(`like a real cat hearing something behind it`, `ears swivel`)을 뺐다. 왼쪽 → 오른쪽 돌기도 이 문구로 만든다. 처음 약 1.2초는 거의 멈춰 있으니 앱에서는 고개가 돌기 시작하는 곳부터 재생해도 된다.
- **v2에서 바꾼 것: 고개가 먼저.** v1(지움)은 고양이 동작 같지 않았다. 처음 1.2초는 가만히 있고, 그 뒤 몸 전체가 회전판 위 인형처럼 한 덩어리로 돌았다. 고개가 몸에 붙은 채 따라 돌아 정면(카메라)을 바라보다가 마지막에야 왼쪽을 봐서 시선이 어색했다. 진짜 고양이는 고개와 눈이 먼저 새 방향을 보고, 앞발 → 등(C자로 휨) → 뒷발 순으로 몸이 따라온다. v2는 0.2초부터 고개만 먼저 돌리고, 몸이 도는 내내 고개가 왼쪽 위를 보게 했다. `turntable rotation`, `rotating statue`, 카메라 응시를 금지했다.
- **stand에서 돈다:** 꼬리를 든 걸음 자세(H1)보다 다리를 모으고 선 자세가 제자리에서 돌기 자연스럽다.
- **앉지 않기:** 첫 stand 시도에서 앉는 자세가 나와서 금지 문구를 넣었다.
- **얼굴 색:** 두 키프레임 모두 화면 왼쪽 얼굴이 갈색, 오른쪽이 주황이다(고양이 자신의 오른쪽 얼굴이 갈색).

## 받은 뒤 확인

1. 첫 프레임은 stand v3 오른쪽, 끝 프레임은 왼쪽 stand와 겹치는지
2. 고개와 눈이 먼저 왼쪽을 보고(몸은 아직 오른쪽), 몸이 따라 도는 동안 고개가 계속 왼쪽을 보는지. 몸 전체가 한 덩어리로 돌거나 카메라를 바라보지 않는지. 발이 땅에 붙어 있는지
3. 정면을 보는 순간에 없던 무늬나 다리가 생기지 않는지. 왼쪽을 볼 때 얼굴이 화면 왼쪽 갈색, 오른쪽 주황인지
4. 앉거나 웅크리지 않는지, 옆으로 움직이지 않는지
5. 이음매: 앞뒤 stand 정지와 이을 때 키프레임 근처의 거의 멈춘 프레임을 뺀다([VIDEO_MOTION_RULES.md](../../../../../../VIDEO_MOTION_RULES.md) 4절)

받은 영상 이름: `day/stand/turn/videos/turn_right_to_left_v<번호>.mov` (v1은 위 설명대로 어색함)
