# 삼색 고양이 앉았다 일어서기 to_sit (오른쪽, stand → sit_watch → stand) · Keyframe · Seedance 2.5 Flash

2026-12-10. 식빵(to_loaf)과 같은 방법.

- 한 편에 stand → 앉기 → stand를 넣고, 가운데 앉아 버티는 구간(1.4초)에서 **sit_watch 키프레임 그림을 뽑는다**. 크기·무늬·자리가 stand와 저절로 맞는다.
- 영상을 **절반으로 잘라** 앞쪽은 `stand → sit_watch`(앉기), 뒤쪽은 `sit_watch → stand`(일어서기)로 쓴다.
- 자세 바꾸기라 4초(처음 5초로 썼다가 사용자 "4초로". 짧은 동작만 2초 규칙). 얼굴 각도 묶기를 처음부터 넣었다.
- 앉을 때 몸이 화면 쪽으로 돌기 쉬워서 "몸은 계속 오른쪽"과 `turning toward the camera` 금지를 넣었다. 식빵과 헷갈리지 않게 `lying down, loaf`도 금지.
- `ASSET_LIST.md`상 앉기는 오른쪽만 만든다.

## Runway 설정

| 항목 | 값 |
|---|---|
| 모델 · 모드 | Seedance 2.5 Flash · Keyframe |
| First · Last Video Frame | 둘 다 [`calico_stand_right_keyframe_green_v3.png`](../../images/calico_stand_right_keyframe_green_v3.png) |
| 길이 · 해상도 · 비율 | 4초 · 720 · 걷기와 같은 비율 |
| 소리 | 끔 |

## v2 확정 · 앉은 그림 뽑기와 자르기 (12-10)

[`stand_to_sit_right_v2.mp4`](../videos/stand_to_sit_right_v2.mp4)(1112×834, 24fps, 97프레임) 확정(사용자).
- 0~16 서 있음, 16~24 앉음(빠름), **38~62 앉아 있음(거의 정지)**, 64~76 일어섬, 그 뒤 서 있음. 앉고 일어서는 순간에 눈을 잠깐 감는다.
- **앉은 그림:** 50프레임(움직임 가장 적음, 눈 뜸)을 뽑아 [`calico_sit_watch_right_v1.png`](../../../sit_watch/images/calico_sit_watch_right_v1.png)(투명), [`calico_sit_watch_right_keyframe_green_v1.png`](../../../sit_watch/images/calico_sit_watch_right_keyframe_green_v1.png)(초록판). 식빵과 같은 방법.
- **자르기:** 50프레임을 양쪽에 넣었다.
  - 0~50 → [`to_sit_right_v1.mp4`](../videos/to_sit_right_v1.mp4)(stand → sit_watch, 51프레임)
  - 50~96 → [`sit_watch_to_stand_right_v1.mp4`](../../../sit_watch/to_stand/videos/sit_watch_to_stand_right_v1.mp4)(sit_watch → stand, 47프레임)

## 붙여 넣을 문구 v2 (1095자)

v1은 뒷다리 둘이 한꺼번에 접혀 털썩 앉고, 일어설 때도 한 번에 일어섰다(사용자 "발이 한짝씩 앉고 일어서야 하는데"). v2는 뒷다리를 앞쪽(화면 가까운 쪽) 먼저, 그다음 먼 쪽 순서로 접고, 일어설 때는 먼 쪽 먼저 편다. 글자 수를 맞추려고 가슴·머리를 든다는 문장을 뺐다.

```text
One locked 4s take. Start and end in exactly the given keyframe: cat standing facing right, legs together, tail lowered, same scale and position. The face keeps the same three-quarter angle as the keyframe; it never turns into side profile, and the nose and muzzle keep their shape. 0-0.2s: stand still. 0.2-1.3s: sit down one hind leg at a time, not both at once: the near hind leg bends first, then the far hind leg folds and the rump settles on the floor. The front legs stay straight, forepaws together on the same spot. Tail curls around the front paws. 1.3-2.7s: hold the upright sit, still but breathing. 2.7-3.8s: rise one hind leg at a time: the far hind leg pushes up first, then the near one, back into the standing pose. 3.8-4s: stand still. The body keeps facing right the whole time. Keep the face, patch sides, markings, tail bands, cream-white fur and watercolor texture. Eyes stay open at the same size. Four legs. Smooth motion on every frame. Solid green #00FF00. No lying down, loaf, paws stepping, turning toward the camera, zoom, pan, crop, shadow, morphing or extra limbs.
```

<details><summary>v1 문구 (4초, 1023자)</summary>

```text
One locked 4s take. Start and end in exactly the given keyframe: cat standing facing right, legs together, tail lowered, same scale and position. The face keeps the same three-quarter angle as the keyframe; it never turns into side profile, and the nose and muzzle keep their shape. 0-0.2s: stand still. 0.2-1.3s: sit down upright: the hindquarters lower to the floor while the front legs stay straight, forepaws together on the same spot. The chest stays high and the head up, watching ahead. Tail curls around the front paws. 1.3-2.7s: hold the upright sit, still but breathing. 2.7-3.8s: rise back up in reverse, hindquarters lifting into the standing pose. 3.8-4s: stand still. The body keeps facing right the whole time. Keep the face, patch sides, markings, tail bands, cream-white fur and watercolor texture. Eyes stay open at the same size. Four legs. Smooth motion on every frame. Solid green #00FF00. No lying down, loaf, paws stepping, turning toward the camera, zoom, pan, crop, shadow, morphing or extra limbs.
```

</details>

## 받은 뒤 확인

1. 첫·끝 프레임이 stand 오른쪽 v3과 겹치는지
2. 앞발이 자리에서 벗어나지 않는지, 엎드리지 않는지
3. 앉은 구간에 앞다리가 곧고 꼬리가 앞발을 감은, 거의 안 움직이는 깨끗한 프레임이 있는지(키프레임으로 뽑음)
4. 몸과 얼굴이 계속 오른쪽 3/4 각도인지

받은 영상은 `day/stand/to_sit/videos/`에 넣는다. 이름은 `stand_to_sit_right_v<번호>.mp4`로 바꾼다.
