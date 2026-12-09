# 삼색 고양이 제자리 위로 뛰기 jump_vertical (왼쪽, stand → stand) · Keyframe · Seedance 2.5 Flash

2026-12-09. 사용자 "서서 위로 뛰는데 등을 보이고 돌아서 폴짝 뛰는 동작이었으면 좋겠어". 옆으로 길게 뛰는 [왼쪽 판](../../jump_up/prompts/stand-jump-up-left-keyframe-flash-prompt.md) 대신 쓰는 안이다. 옆으로 뛰는 `jump_up`과 헷갈리지 않게 이름을 `jump_vertical`로 따로 둔다(사용자).

- 순서: 왼쪽을 보고 섬 → 벽 쪽으로 돌아 등을 보임 → 웅크림 → 위로 폴짝 → 등 보인 채 착지 → 다시 왼쪽으로 돌아 섬.
- 등을 보이는 정지 그림이 없어서 Keyframe 첫·끝은 왼쪽 stand로 두고, 등 보이기는 중간 동작으로 넣었다.
- 돌기 두 번이 들어가서 4초 대신 5초로 했다.
- 올라가는 높이는 앱이 준다. 영상 안에서는 같은 바닥선에 착지한다(다른 점프와 같음).

## Runway 설정

| 항목 | 값 |
|---|---|
| 모델 · 모드 | Seedance 2.5 Flash · Keyframe |
| First · Last Video Frame | 둘 다 [`calico_stand_left_keyframe_green_v1.png`](../../images/calico_stand_left_keyframe_green_v1.png) |
| 길이 · 해상도 · 비율 | 5초 · 720 · 걷기와 같은 비율 |
| 소리 | 끔 |

## v2 확정 · 바닥 → 책상 배치 (12-09)

[`stand_jump_vertical_left_v2.mp4`](../videos/stand_jump_vertical_left_v2.mp4) 확정(사용자 "어 좋다"). 시안: `~/.gstack/projects/wonseokjee-LEFT30_APP/designs/cat-stand-20261207/floor-desk-jump.html`(v2 끌어올리기).
- **재생 프레임:** 4~62 → (63~75 자름) → 76~120 → 120 정지. 공중에서 앞발 뻗고 버티는 구간을 자른다. 62와 76이 자세가 가장 닮아(차이 15.6, 58↔76은 23.4) 이음새가 튀지 않는다.
- **올리는 높이(앱):** 바닥 발 자리 → 책상 윗면(S23 약 126dp). 뛰어오를 때(47~62)는 몸통 가운데가 책상 윗면에 닿을 만큼만 올리고, 착지 동작(76~94) 동안 나머지를 올려 뒷발이 책상 위로 끌려 올라오게 한다. 발이 다 올라올 때까지 한 번에 올리면 덜 자연스럽다(사용자). 높이는 이음새에서 멈추지 않는 한 곡선(Hermite)으로 잇는다.
- **구간별 재생 빠르기:** 처음~웅크림(4~46) 1배, 점프(47~62) **2배**, 착지·끌어올리기(76~94) **2.5배**, 착지 후 돌기(95~120) **1.3배**.
- 영상은 같은 프레임을 두 번씩 넣은 12fps에 가깝다. 끌어올리는 높이가 매 프레임 바뀌어 괜찮게 보였다.

## v1 결과 (12-09) → v2

[`stand_jump_vertical_left_v1.mp4`](../videos/stand_jump_vertical_left_v1.mp4)(1112×834, 24fps, 121프레임). 등을 보이며 돌고 폴짝 뛰는 흐름은 맞다. 등 무늬도 크게 어긋나지 않는다. 시안: `~/.gstack/projects/wonseokjee-LEFT30_APP/designs/cat-stand-20261207/floor-desk-jump.html`(S23, 바닥 → 책상, 발이 뜬 58~72프레임 동안 앱이 책상 높이 126dp를 올려 줌).
- 사용자: **처음 서 있는 시간을 줄이고**(v1은 약 0.5초 멈춤), **뛰는 시간을 길게**(v1은 발이 뜬 시간 0.6초), **앞발을 휘적이지 말고 쭉 뻗게**.
- v2 문구: 처음 정지 0~0.2초, 공중 1.5~3.0초(1.5초), "both forelegs stretched straight up together, held still and fully extended", 금지어에 `pawing, swiping`.

## 붙여 넣을 문구 v2 (1,080자)

```text
One locked 5s take. Start and end in exactly the given keyframe: cat standing facing left, legs together, tail lowered, same scale and position. Treadmill shot: the cat stays on the same spot. The leap's height shows in the pose, not in frame position: the body rises only a little, ear tips stay inside with a wide margin above. 0-0.2s: stand still. 0.2-1.0s: turn in place to face away from the viewer, showing its back and tail. 1.0-1.5s: crouch low, back to the viewer. 1.5-3.0s: one long, slow leap straight up, seen from behind: both forelegs stretched straight up together, held still and fully extended, body long and taut, hind legs extended straight down, tail flowing behind. 3.0-3.4s: land softly on the same baseline, forepaws first. 3.4-4.6s: turn in place to face left again and rise into the standing pose. 4.6-5s: stand still. Keep the face, patch sides, markings, tail bands, cream-white fur and watercolor texture. Four legs. Smooth motion on every frame. Solid green #00FF00. No pawing, swiping, walking steps, zoom, pan, crop, shadow, morphing or extra limbs.
```

<details><summary>v1 문구</summary>

```text
One locked 5s take. Start and end in exactly the given keyframe: cat standing facing left, legs together, tail lowered, same scale and position. Treadmill shot: the cat stays on the same spot. The hop's height shows in the pose, not in frame position: the body rises only a little, and the whole cat, ear tips included, stays inside with a wide margin above the head. 0-0.4s: stand still, then glance up at a high ledge behind it. 0.4-1.4s: turn in place to face away from the viewer, showing its back and tail. 1.4-2.0s: crouch low, back to the viewer, a small hip wiggle. 2.0-2.8s: a light, springy hop straight up: hind legs push off, forelegs reach up, body stretched upward, seen from behind. 2.8-3.3s: land softly on the same baseline, forepaws first, back to the viewer. 3.3-4.4s: turn in place to face left again and rise into the standing pose. 4.4-5s: stand still. Keep the face, patch sides, markings, tail bands, cream-white fur and watercolor texture. Four legs. Smooth motion on every frame. Solid green #00FF00. No walking steps, zoom, pan, crop, shadow, morphing or extra limbs.
```

</details>


## 받은 뒤 확인

1. 첫·끝 프레임이 stand 왼쪽 v1과 겹치는지
2. 등을 보이며 돌고, 등 쪽 무늬가 앞모습과 어긋나지 않는지
3. 귀 끝까지 화면 안에 있는지
4. 제자리에서 위로 뛰는지(앞뒤로 밀리지 않는지), 매 프레임 움직이는지

받은 영상은 `day/stand/jump_vertical/videos/`에 넣는다. 이름은 `stand_jump_vertical_left_v<번호>.mp4`로 바꾼다.
