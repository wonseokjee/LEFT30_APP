# 삼색 고양이 서서 두리번 look_around (오른쪽, stand → stand) · Keyframe · Seedance 2.5 Flash

2026-12-09. 사용자 "오른쪽 얼굴은 약간 다른 동작으로 해볼까". 왼쪽([v1 확정](stand-look-around-left-keyframe-flash-prompt.md): 위 보기 → 어깨 너머 뒤 보기, 4초)과 겹치지 않게, 오른쪽은 **공기 냄새 맡기**(처음엔 바닥 냄새 맡기)와 **하품**(처음엔 화면 보고 갸웃, 왼쪽 변형으로 옮김)으로 했다.

- 처음엔 둘을 이은 4초 한 편이었으나, 사용자와 정해 **동작 하나씩 2초 두 편**으로 나눴다(Runway 2초 생성 가능, 12-09).
- 둘 다 stand 오른쪽 키프레임에서 시작해 끝나므로 하나만 반복하든, 번갈아 쓰든, 걷기·점프 사이에 끼우든 이어진다. 앱이 그때그때 하나를 고르면 늘 같은 두리번이 되풀이되는 느낌이 준다.
- 네 발은 그 자리에 붙인다. 고개·목·귀만 움직인다.
- 2초에 급해 보이면 3초로 늘린다.
- 눈 깜빡임은 금지어에서 뺐다. 왼쪽에서 금지해도 고개 돌 때 감았고, 그게 자연스러웠다.

## Runway 설정 (두 편 같음)

| 항목 | 값 |
|---|---|
| 모델 · 모드 | Seedance 2.5 Flash · Keyframe |
| First · Last Video Frame | 둘 다 [`calico_stand_right_keyframe_green_v3.png`](../../images/calico_stand_right_keyframe_green_v3.png) |
| 길이 · 해상도 · 비율 | 2초 · 720 · 걷기와 같은 비율 |
| 소리 | 끔 |

## A. 공기 냄새 맡기 air · 붙여 넣을 문구 v1 (1010자)

[`stand_look_around_right_air_v1.mp4`](../videos/stand_look_around_right_air_v1.mp4) 확정(12-09, 사용자 "이제 자연스럽다"). 처음 문구(코 씰룩, 얼굴 각도 안 묶음)는 턱을 들며 얼굴이 옆모습으로 돌아 코가 틀어져서 지웠다. 그래서 **얼굴을 키프레임의 비스듬한 각도로 묶고**, 코 대신 수염만 떨게 하고, 금지어에 `nose distortion`을 넣었다. 다른 동작에서도 얼굴이 옆으로 돌면 코가 무너지기 쉽다.

```text
One locked 2s take. Start and end in exactly the given keyframe: cat standing facing right, legs together, tail lowered, same scale and position. All four paws stay planted on the same spot the whole time; only the head, neck and ears move, the body follows very slightly. The face keeps the same three-quarter angle as the keyframe the whole time; it never turns into side profile, and the nose and muzzle keep their exact shape. 0-0.2s: stand still. 0.2-0.7s: raise the chin a little and sniff the air, only the whiskers quiver. 0.7-1.1s: one quick flick of both ears. 1.1-1.8s: lower the chin back into the standing pose. 1.8-2s: stand still. Ear tips stay inside with a wide margin above. Keep the face, patch sides, markings, tail bands, cream-white fur and watercolor texture. Eyes stay open and the same size. Mouth closed. Four legs. Smooth motion on every frame. Solid green #00FF00. No walking steps, sitting, licking, tail swishing, nose distortion, zoom, pan, crop, shadow, morphing or extra limbs.
```

<details><summary>버린 안: 바닥 냄새 맡기 sniff (839자)</summary>

```text
One locked 2s take. Start and end in exactly the given keyframe: cat standing facing right, legs together, tail lowered, same scale and position. All four paws stay planted on the same spot the whole time; only the head, neck and ears move, the body follows very slightly. 0-0.2s: stand still. 0.2-0.8s: lower the head and sniff the ground just in front of the forepaws, nose twitching. 0.8-1.1s: hold low, sniffing. 1.1-1.8s: raise the head back into the standing pose, facing right. 1.8-2s: stand still. Ear tips stay inside with a wide margin above. Keep the face, patch sides, markings, tail bands, cream-white fur and watercolor texture. Eyes stay open and the same size. Four legs. Smooth motion on every frame. Solid green #00FF00. No walking steps, sitting, licking, tail swishing, zoom, pan, crop, shadow, morphing or extra limbs.
```

</details>

## B. 하품 yawn · 붙여 넣을 문구 v1 (1074자)

[`stand_look_around_right_yawn_v1.mp4`](../videos/stand_look_around_right_yawn_v1.mp4) 확정(12-09, 사용자 "지금 속도 좋아"). **0.7배로 재생**한다(원본 2초는 너무 빠름, 한 번 약 2.9초). 시안: `~/.gstack/projects/wonseokjee-LEFT30_APP/designs/cat-stand-20261207/look-around.html`(오른쪽 하품).

12-09 사용자 "왼쪽하고는 다른 동작이었으면". 화면 보고 갸웃은 왼쪽 2초 변형(tilt)으로 이미 있어서 하품으로 바꿨다. 입을 크게 벌려 모양이 무너지기 쉬워 금지어에 `extra teeth`를 넣었다. 공기 냄새 맡기에서 얼굴이 옆모습으로 돌며 코가 무너졌던 것을 막으려고, 생성 전에 같은 얼굴 각도 묶기 문구와 `nose distortion`을 넣었다.

```text
One locked 2s take. Start and end in exactly the given keyframe: cat standing facing right, legs together, tail lowered, same scale and position. All four paws stay planted on the same spot the whole time; only the head, neck and ears move, the body follows very slightly. The face keeps the same three-quarter angle as the keyframe the whole time; it never turns into side profile, and the nose and muzzle keep their shape. 0-0.2s: stand still. 0.2-0.6s: lift the chin a little, eyes narrowing. 0.6-1.3s: one big slow yawn, mouth opening wide to show a small pink tongue, eyes shut, ears tipped back slightly. 1.3-1.8s: close the mouth, open the eyes and settle back into the standing pose. 1.8-2s: stand still. Ear tips stay inside with a wide margin above. Keep the face, patch sides, markings, tail bands, cream-white fur and watercolor texture. Eyes end open at the same size. Four legs. Smooth motion on every frame. Solid green #00FF00. No walking steps, sitting, licking, tail swishing, extra teeth, nose distortion, zoom, pan, crop, shadow, morphing or extra limbs.
```

<details><summary>왼쪽으로 옮긴 안: 화면 보고 갸웃 tilt (839자)</summary>

```text
One locked 2s take. Start and end in exactly the given keyframe: cat standing facing right, legs together, tail lowered, same scale and position. All four paws stay planted on the same spot the whole time; only the head, neck and ears move, the body follows very slightly. 0-0.2s: stand still. 0.2-0.8s: turn the face toward the viewer with a small curious head tilt, ears up. 0.8-1.2s: hold, looking at the viewer. 1.2-1.8s: turn the head back to face right and settle into the standing pose. 1.8-2s: stand still. Ear tips stay inside with a wide margin above. Keep the face, patch sides, markings, tail bands, cream-white fur and watercolor texture. Eyes stay open and the same size. Four legs. Smooth motion on every frame. Solid green #00FF00. No walking steps, sitting, tail swishing, zoom, pan, crop, shadow, morphing or extra limbs.
```

</details>

## 생성 기록

- 12-09 B(그때는 화면 보고 갸웃)를 왼쪽 키프레임으로 잘못 넣어 생성 → 왼쪽을 보는 고양이가 화면 쪽을 봤다 돌아옴. 깔끔해서 왼쪽 두리번 2초 변형 [`stand_look_around_left_tilt_v1.mp4`](../videos/stand_look_around_left_tilt_v1.mp4)으로 씀(사용자). 프롬프트의 "facing right"보다 키프레임이 이긴다. 오른쪽 B는 하품으로 바꿨다.

## 받은 뒤 확인

1. 첫·끝 프레임이 stand 오른쪽 v3과 겹치는지
2. 발이 미끄러지거나 걷지 않는지, 입을 벌리거나 핥지 않는지(A)
3. 하품할 때 입·이가 무너지지 않고, 끝에 눈이 원래 크기로 돌아오는지(B)
4. 귀 끝까지 화면 안에 있는지, 2초에 급해 보이지 않는지

받은 영상은 `day/stand/look_around/videos/`에 넣는다. 이름은 `stand_look_around_right_air_v<번호>.mp4`, `stand_look_around_right_yawn_v<번호>.mp4`로 바꾼다.
