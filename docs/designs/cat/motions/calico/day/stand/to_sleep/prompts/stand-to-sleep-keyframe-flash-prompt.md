# 삼색 고양이 눕기 to_sleep 테스트 (A 오른쪽 · B 왼쪽, stand → sleep) · Keyframe · Seedance 2.5 Flash

2026-12-10. 누운 자세는 두 가지 다 만든다(사용자): A 몸 말고 꼬리로 감싸기, B 옆으로 길게 뻗기. B는 왼쪽으로 만든다(사용자). 먼저 **2초 테스트**로 눕는 모양을 본다.

- 테스트는 첫 프레임만 stand 오른쪽 v3을 넣고 끝 프레임은 비운다. 끝의 누운 자세(1.4~2초)가 마음에 들면 거기서 누운 그림을 뽑을 수 있다.
- 확정 뒤 식빵·앉기처럼 stand → 눕기 → stand 한 편으로 다시 만들지, 테스트 영상을 그대로 쓸지 정한다.
- 얼굴이 아래로 가며 뒤통수만 보이기 쉬워서 "머리는 몸 오른쪽, 얼굴이 보이게"를 넣었다.

## A 4초 · stand → 몸 말고 잠 → stand (12-10)

A 2초 테스트가 잘 나와서(사용자 "a 잘 나오네") 식빵·앉기와 같은 방법으로 4초 한 편을 만든다. 첫·끝 프레임 둘 다 [`calico_stand_right_keyframe_green_v3.png`](../../images/calico_stand_right_keyframe_green_v3.png), 4초 · 720 · 소리 끔. 가운데 1.3초 자는 구간에서 누운 그림을 뽑고 반으로 잘라 눕기 / 일어서기로 쓴다. 2초 테스트 영상은 받지 않았다.

```text
One locked 4s take. Start and end in exactly the given keyframe: cat standing facing right, legs together, tail lowered, same scale and position. The head stays on the right side of the body and the face stays visible; the nose and muzzle keep their shape. 0-0.2s: stand still. 0.2-1.3s: lie down to sleep: the legs fold, the body lowers and rolls onto its side, then curls into a round ball with the head resting on the front paws and the tail wrapped around to the nose. Eyes close. 1.3-2.6s: hold the curled pose, eyes closed, still but breathing. 2.6-3.8s: wake up, eyes open, uncurl and get up in reverse back into the standing pose. 3.8-4s: stand still, eyes open at the same size as the keyframe. Keep the face, patch sides, markings, tail bands, cream-white fur and watercolor texture. Four legs. Smooth motion on every frame. Solid green #00FF00. No loaf, sitting, walking steps, turning toward the camera, showing the back of the head, zoom, pan, crop, shadow, morphing or extra limbs.
```

(995자) 받은 영상 이름: `stand_to_sleep_curl_right_v1.mp4`.

### v1 확정 · 누운 그림 뽑기와 자르기

[`stand_to_sleep_curl_right_v1.mp4`](../videos/stand_to_sleep_curl_right_v1.mp4)(1112×834, 24fps, 97프레임) 한 번에 나옴.
- 0~12 서 있음, 12~30 눕고 몸 말기, **34~62 자는 자세(눈 감음, 숨 쉬는 정도)**, 64~80 깨어 일어섬, 그 뒤 서 있음.
- **누운 그림:** 46프레임(움직임 가장 적음)을 뽑아 [`calico_sleep_curl_right_v1.png`](../../../sleep/images/calico_sleep_curl_right_v1.png)(투명), [`calico_sleep_curl_right_keyframe_green_v1.png`](../../../sleep/images/calico_sleep_curl_right_keyframe_green_v1.png)(초록판). 식빵과 같은 방법, 0프레임은 stand v3과 99.4% 겹침.
- **재생:** 눕기·일어서기 둘 다 0.8배(사용자).
- **자르기:** 0~46 → [`to_sleep_curl_right_v1.mp4`](../videos/to_sleep_curl_right_v1.mp4)(47프레임), 46~96 → [`sleep_curl_to_stand_right_v1.mp4`](../../../sleep/to_stand/videos/sleep_curl_to_stand_right_v1.mp4)(51프레임).

## Runway 설정 (2초 테스트)

| 항목 | 값 |
|---|---|
| 모델 · 모드 | Seedance 2.5 Flash · Keyframe |
| First Video Frame | A: [`calico_stand_right_keyframe_green_v3.png`](../../images/calico_stand_right_keyframe_green_v3.png) · B: [`calico_stand_left_keyframe_green_v1.png`](../../images/calico_stand_left_keyframe_green_v1.png) |
| Last Video Frame | 비움 |
| 길이 · 해상도 · 비율 | 2초 · 720 · 걷기와 같은 비율 |
| 소리 | 끔 |

## A. 몸 말기 curl 테스트 문구 (820자)

```text
One locked 2s take. Start in exactly the given keyframe: cat standing facing right, legs together, tail lowered, same scale and position. The head stays on the right side of the body and the face stays visible; the nose and muzzle keep their shape. 0-0.2s: stand still. 0.2-1.4s: lie down to sleep: the legs fold, the body lowers and rolls onto its side, then curls into a round ball with the head resting on the front paws and the tail wrapped around to the nose. 1.4-2s: hold the curled pose, eyes closed, still but breathing. Keep the face, patch sides, markings, tail bands, cream-white fur and watercolor texture. Four legs. Smooth motion on every frame. Solid green #00FF00. No loaf, sitting, walking steps, turning toward the camera, showing the back of the head, zoom, pan, crop, shadow, morphing or extra limbs.
```

## B. 길게 뻗기 stretch-out 테스트 문구 · 왼쪽 (834자)

```text
One locked 2s take. Start in exactly the given keyframe: cat standing facing left, legs together, tail lowered, same scale and position. The head stays on the left side of the body and the face stays visible; the nose and muzzle keep their shape. 0-0.2s: stand still. 0.2-1.4s: lie down to sleep: the legs fold, the body lowers and rolls onto its side, then stretches out long and relaxed, legs loosely extended to the front, head resting on the floor, tail lying straight behind. 1.4-2s: hold the stretched-out pose, eyes closed, still but breathing. Keep the face, patch sides, markings, tail bands, cream-white fur and watercolor texture. Four legs. Smooth motion on every frame. Solid green #00FF00. No loaf, sitting, curling into a ball, walking steps, turning toward the camera, zoom, pan, crop, shadow, morphing or extra limbs.
```

### B 테스트 v1 결과 (12-10) → v2

[`stand_to_sleep_stretch_left_test_v1.mp4`](../videos/stand_to_sleep_stretch_left_test_v1.mp4)(49프레임). 옆으로 구르지 않고 **배를 깔고 납작 엎드린 채** 다리만 뻗어서, 뒷발 두 개가 나란히 다 보인다. 옆으로 누운 고양이는 위쪽 뒷다리가 아래쪽을 덮어 하나만 보여야 해서 이상하다(사용자).

v2에 넣은 것:
- "옆으로 완전히 구른다(rolls fully onto its side)"를 분명히 함.
- 다리가 포개진다: 위쪽 뒷다리가 아래쪽 뒷다리 바로 위에 얹혀 가려서 **뒷다리는 하나만 보인다**.
- 금지어에 `lying flat on the belly, both hind paws side by side, sphinx pose`.
- 다리 둘이 겹쳐 안 보이는 것과 부딪히지 않게 `Four legs`를 뺐다.

## B 테스트 문구 v2 · 왼쪽 (1004자)

```text
One locked 2s take. Start in exactly the given keyframe: cat standing facing left, legs together, tail lowered, same scale and position. The head stays on the left side of the body and the face stays visible; the nose and muzzle keep their shape. 0-0.2s: stand still. 0.2-1.4s: lie down to sleep: the legs fold, the body lowers, then rolls fully onto its side and stretches out long and relaxed, head resting on the floor, tail lying straight behind. Lying on its side, the legs are stacked: the upper hind leg lies exactly on top of the lower one and hides it, so only one hind leg is visible; the front legs reach loosely forward. 1.4-2s: hold the pose, eyes closed, still but breathing. Keep the face, patch sides, markings, tail bands, cream-white fur and watercolor texture. Smooth motion on every frame. Solid green #00FF00. No lying flat on the belly, both hind paws side by side, sphinx pose, loaf, curling into a ball, turning toward the camera, zoom, pan, crop, shadow, morphing or extra limbs.
```

### B 테스트 v2 결과 (12-10) · 확정

[`stand_to_sleep_stretch_left_test_v2.mp4`](../videos/stand_to_sleep_stretch_left_test_v2.mp4)(49프레임). 완전히 옆으로 구르지는 못하고 여전히 엎드린 쪽에 가깝지만, 이걸로 쓴다(사용자 "완전히 구르기는 힘든가보네. 그냥 이걸로 하자").
- 0~18 서 있음, 18~36 눕기, 36~46 자는 자세. **48프레임(마지막)이 갑자기 stand로 튄다** → 뺀다. 30~46은 두 프레임마다 같은 그림(12fps처럼 움직임).
- 처음엔 이 영상 43프레임으로 누운 그림과 0~43 눕기(0.9배)를 만들었다가, 아래 4초 v1으로 바꿨다(커밋 전).

## B 4초 · 왼쪽 stand → 길게 뻗고 잠 → stand (12-10)

사용자 "왼쪽 4초짜리로 만들자". 오른쪽 몸 말기와 같은 방법(가운데서 그림 뽑고 반으로 자름). 첫·끝 프레임 둘 다 [`calico_stand_left_keyframe_green_v1.png`](../../images/calico_stand_left_keyframe_green_v1.png), 4초 · 720 · 소리 끔. 테스트 v2 문구를 바탕으로 시간만 나눔. 받은 영상 이름: `stand_to_sleep_stretch_left_v1.mp4`.

```text
One locked 4s take. Start and end in exactly the given keyframe: cat standing facing left, legs together, tail lowered, same scale and position. The head stays on the left side of the body and the face stays visible; the nose and muzzle keep their shape. 0-0.2s: stand still. 0.2-1.3s: lie down to sleep: the legs fold, the body lowers, rolls onto its side and stretches out long and relaxed, head resting on the floor, tail lying straight behind. The upper hind leg lies on top of the lower one and hides it, so only one hind leg is visible. Eyes close. 1.3-2.6s: hold the pose, eyes closed, still but breathing. 2.6-3.8s: wake up, eyes open, get up in reverse back into the standing pose. 3.8-4s: stand still, eyes open at the same size as the keyframe. Keep the face, patch sides, markings, tail bands, cream-white fur and watercolor texture. Smooth motion on every frame. Solid green #00FF00. No both hind paws side by side, sphinx pose, loaf, curling into a ball, turning toward the camera, zoom, pan, crop, shadow, morphing or extra limbs.
```

(1045자)

### B 4초 v1 확정 · 누운 그림 뽑기와 자르기

[`stand_to_sleep_stretch_left_v1.mp4`](../videos/stand_to_sleep_stretch_left_v1.mp4)(97프레임) 한 번에 나옴. 자세는 테스트 v2와 같다(완전히 옆으로 눕진 않음, 뒷발 하나만 보임). 마지막 프레임 튐 없음.
- 0~8 서 있음, 8~30 눕기, **34~60 자는 자세**, 60~88 깨어 일어섬, 그 뒤 서 있음.
- **누운 그림:** 50프레임 → [`calico_sleep_stretch_left_v1.png`](../../../sleep/images/calico_sleep_stretch_left_v1.png), [초록판](../../../sleep/images/calico_sleep_stretch_left_keyframe_green_v1.png). 0·96프레임은 stand 왼쪽 v1과 99.3% 겹침.
- **자르기:** 0~50 → [`to_sleep_stretch_left_v1.mp4`](../videos/to_sleep_stretch_left_v1.mp4)(51프레임), 50~96 → [`sleep_stretch_to_stand_left_v1.mp4`](../../../sleep/to_stand/videos/sleep_stretch_to_stand_left_v1.mp4)(47프레임). 둘 다 **0.9배 재생**.

## 받은 뒤 확인

1. 첫 프레임이 stand 그림(A 오른쪽 v3, B 왼쪽 v1)과 겹치는지
2. 끝 0.6초에 누운 자세가 멈춰 있고 눈을 감았는지
3. 얼굴이 보이는지(뒤통수만 보이지 않는지), 다리가 네 개인지
4. 몸이 화면 밖으로 나가지 않는지

받은 영상은 `day/stand/to_sleep/videos/`에 넣는다. 이름은 `stand_to_sleep_curl_right_test_v1.mp4`, `stand_to_sleep_stretch_left_test_v1.mp4`로 바꾼다.
