# 삼색 고양이 자며 숨쉬기 breath (왼쪽 길게 뻗기, sleep → sleep) · Keyframe · Seedance 2.5 Flash

2026-12-10. 오른쪽 몸 말기 [breath v1](sleep-idle-curl-right-keyframe-flash-prompt.md)과 같은 문구에 자세·방향만 바꿈. 숨만 쉬고 귀·꼬리는 움직이지 않는다(자는 동안 귀가 움직이면 산만함, 사용자).

## Runway 설정

| 항목 | 값 |
|---|---|
| 모델 · 모드 | Seedance 2.5 Flash · Keyframe |
| First · Last Video Frame | 둘 다 [`calico_sleep_stretch_left_keyframe_green_v1.png`](../../images/calico_sleep_stretch_left_keyframe_green_v1.png) |
| 길이 · 해상도 · 비율 | 2초 · 720 · 걷기와 같은 비율 |
| 소리 | 끔 |

## 붙여 넣을 문구 v1 (876자)

```text
One locked 2s take. Start and end in exactly the given keyframe: cat lying stretched out asleep facing left, eyes closed, head resting on the front paws, tail lying straight behind, same scale and position. The face keeps the same angle as the keyframe and the nose and muzzle keep their shape. The cat stays fast asleep the whole time with eyes closed. Only breathing: 0-1s: the body slowly rises with one deep breath in. 1-2s: it slowly sinks back as the breath goes out, ending exactly in the keyframe pose. The ears, tail, head, legs and paws stay completely still. Keep the face, patch sides, markings, tail bands, cream-white fur and watercolor texture. Smooth motion on every frame. Solid green #00FF00. No ear flicks, tail twitches, opening eyes, waking up, lifting the head, stretching, rolling over, nose distortion, zoom, pan, crop, shadow, morphing or extra limbs.
```

받은 영상은 `day/sleep/idle/videos/sleep_breath_stretch_left_v1.mp4`로 넣는다.

## v1 결과 (12-10)

받음(49프레임). 귀·꼬리 안 움직이고 몸만 살짝 부풂(윤곽 넓이 약 2%). 시안 0.7배, 왼쪽 자기 흐름: 눕기 → 숨쉬기 5번 → 일어서기.
