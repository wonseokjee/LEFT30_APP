# 삼색 고양이 서서 스트레칭 stretch (오른쪽, stand → stand) · Keyframe · Seedance 2.5 Flash

2026-12-09. 사용자 "오른쪽은 스트레칭하면서 눈감는 걸로 하자". [왼쪽](stand-stretch-left-keyframe-flash-prompt.md)과 같은 앞으로 엎드려 기지개지만, 엎드리며 눈을 천천히 감고 버티는 동안 꼭 감은 채 편안한 얼굴을 한다(왼쪽은 반쯤 감음).

- 뒷발은 그 자리에 붙이고 앞발만 오른쪽 앞으로 나갔다 돌아온다.
- 3초로 생성하고 왼쪽처럼 0.8배 재생을 먼저 본다.
- 얼굴 각도 묶기를 넣었다.

## v1 확정 (12-09)

[`stand_stretch_right_v1.mp4`](../videos/stand_stretch_right_v1.mp4)(1112×834, 24fps, 73프레임) 확정. 왼쪽과 같이 **0.8배로 재생**(한 번 약 3.8초). 엎드리며 눈을 감고 약 20~50 동안 꼭 감은 채 버티다 일어서며 뜬다. 첫·끝 차이 4.8. 몸 위치는 stand 오른쪽과 같다(원본 발 자리 x569, y629).

## Runway 설정

| 항목 | 값 |
|---|---|
| 모델 · 모드 | Seedance 2.5 Flash · Keyframe |
| First · Last Video Frame | 둘 다 [`calico_stand_right_keyframe_green_v3.png`](../../images/calico_stand_right_keyframe_green_v3.png) |
| 길이 · 해상도 · 비율 | 3초 · 720 · 걷기와 같은 비율 |
| 소리 | 끔 |

## 붙여 넣을 문구 v1 (1071자)

```text
One locked 3s take. Start and end in exactly the given keyframe: cat standing facing right, legs together, tail lowered, same scale and position. The hind paws stay planted on the same spot the whole time. The face keeps the same three-quarter angle as the keyframe; it never turns into side profile, and the nose and muzzle keep their shape. 0-0.2s: stand still. 0.2-1.0s: slide both forepaws forward to the right and lower the chest close to the ground, hindquarters staying high, one long play-bow stretch, tail lifting, eyes slowly closing. 1.0-1.9s: hold the stretch with the eyes fully shut, a blissful face. 1.9-2.7s: open the eyes, pull the forepaws back under the body and rise into the standing pose, tail lowering. 2.7-3s: stand still. Ear tips and stretched forepaws stay inside the frame. Keep the face, patch sides, markings, tail bands, cream-white fur and watercolor texture. Eyes end open at the same size. Four legs. Smooth motion on every frame. Solid green #00FF00. No walking steps, sitting, yawning, zoom, pan, crop, shadow, morphing or extra limbs.
```

## 받은 뒤 확인

1. 첫·끝 프레임이 stand 오른쪽 v3과 겹치는지
2. 뒷발이 미끄러지지 않는지, 앞발이 화면 밖으로 나가지 않는지
3. 눈을 감았다 뜬 뒤 눈 크기가 처음과 같은지, 코가 무너지지 않는지
4. 다리가 네 개인지

받은 영상은 `day/stand/stretch/videos/`에 넣는다. 이름은 `stand_stretch_right_v<번호>.mp4`로 바꾼다.
