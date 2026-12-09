# 삼색 고양이 서서 스트레칭 stretch (왼쪽, stand → stand) · Keyframe · Seedance 2.5 Flash

2026-12-09. 멈춰 서 있는 구간에 끼울 동작. 옛 `calico_cat_stretch.png` 정지 그림만 있던 것을 영상으로 만든다.

- 순서: 왼쪽을 보고 섬 → 앞발을 왼쪽 앞으로 쭉 밀고 가슴을 낮춤, 엉덩이는 높게(앞으로 엎드려 기지개) → 잠깐 버팀 → 앞발을 당겨 다시 섬.
- 뒷발은 그 자리에 붙인다. 앞발만 앞으로 나갔다 돌아온다.
- 동작 하나라 3초. 2초는 급하다.
- 얼굴 각도 묶기를 처음부터 넣었다(두리번 오른쪽에서 얼굴이 옆모습으로 돌며 코가 무너졌음).
- 하품은 오른쪽 두리번에 있어서 금지어에 넣었다.

## Runway 설정

| 항목 | 값 |
|---|---|
| 모델 · 모드 | Seedance 2.5 Flash · Keyframe |
| First · Last Video Frame | 둘 다 [`calico_stand_left_keyframe_green_v1.png`](../../images/calico_stand_left_keyframe_green_v1.png) |
| 길이 · 해상도 · 비율 | 3초 · 720 · 걷기와 같은 비율 |
| 소리 | 끔 |

## v1 확정 (12-09)

[`stand_stretch_left_v1.mp4`](../videos/stand_stretch_left_v1.mp4)(1112×834, 24fps, 73프레임) 확정. **0.8배로 재생**한다(사용자, 한 번 약 3.8초). 0~4 서 있음, 5~23 앞발 밀고 엎드림, 24~43 버팀, 44~65 앞발 당겨 섬. 첫·끝 프레임 차이 4.4로 반복해도 튀지 않는다. 몸 위치는 stand 왼쪽과 같다(원본 발 자리 x567, y625). 시안: `~/.gstack/projects/wonseokjee-LEFT30_APP/designs/cat-stand-20261207/look-around.html`(왼쪽 스트레칭).

## 붙여 넣을 문구 v1 (1085자)

```text
One locked 3s take. Start and end in exactly the given keyframe: cat standing facing left, legs together, tail lowered, same scale and position. The hind paws stay planted on the same spot the whole time. The face keeps the same three-quarter angle as the keyframe; it never turns into side profile, and the nose and muzzle keep their shape. 0-0.2s: stand still. 0.2-1.0s: slide both forepaws forward to the left and lower the chest close to the ground, hindquarters staying high, back dipping in one long play-bow stretch, tail lifting. 1.0-1.8s: hold the stretch, toes spread a little, eyes half closed. 1.8-2.7s: pull the forepaws back under the body and rise into the standing pose, tail lowering. 2.7-3s: stand still. Ear tips stay inside with a wide margin above; the stretched forepaws stay inside the frame. Keep the face, patch sides, markings, tail bands, cream-white fur and watercolor texture. Eyes end open at the same size. Four legs. Smooth motion on every frame. Solid green #00FF00. No walking steps, sitting, yawning, zoom, pan, crop, shadow, morphing or extra limbs.
```

## 받은 뒤 확인

1. 첫·끝 프레임이 stand 왼쪽 v1과 겹치는지
2. 뒷발이 미끄러지지 않는지, 앞발이 화면 밖으로 나가지 않는지
3. 엎드릴 때 얼굴이 옆모습으로 돌거나 코가 무너지지 않는지
4. 다리가 네 개인지, 매 프레임 움직이는지

받은 영상은 `day/stand/stretch/videos/`에 넣는다. 이름은 `stand_stretch_left_v<번호>.mp4`로 바꾼다.
