# 삼색 고양이 자는 중 숨쉬기 idle (오른쪽 몸 말기, sleep → sleep) · Keyframe · Seedance 2.5 Flash

2026-12-10. `ASSET_LIST.md`의 "sleep 눈 감기"는 누운 그림이 이미 눈을 감고 있어서, 자는 동안 반복할 작은 움직임(깊은 숨 한 번, 귀 한 번 쫑긋, 꼬리 끝 한 번)으로 바꿨다.

- 짧은 동작이라 2초로 만들고 앱에서 느리게 튼다.
- 첫·끝 프레임 둘 다 누운 그림이라 반복할 수 있다. 깨거나 눈 뜨는 것을 막았다.

## Runway 설정

| 항목 | 값 |
|---|---|
| 모델 · 모드 | Seedance 2.5 Flash · Keyframe |
| First · Last Video Frame | 둘 다 [`calico_sleep_curl_right_keyframe_green_v1.png`](../../images/calico_sleep_curl_right_keyframe_green_v1.png) |
| 길이 · 해상도 · 비율 | 2초 · 720 · 걷기와 같은 비율 |
| 소리 | 끔 |

## 붙여 넣을 문구 v1 (855자)

```text
One locked 2s take. Start and end in exactly the given keyframe: cat curled up asleep facing right, eyes closed, tail wrapped around to the nose, same scale and position. The face keeps the same angle as the keyframe and the nose and muzzle keep their shape. The cat stays asleep the whole time with eyes closed. 0-0.6s: one slow deep breath, the round body gently rising and falling. 0.6-1.1s: the near ear gives one small flick. 1.1-1.6s: the tail tip twitches once. 1.6-2s: settle back exactly into the keyframe pose. Nothing else moves; legs, paws and head stay in place. Keep the face, patch sides, markings, tail bands, cream-white fur and watercolor texture. Smooth motion on every frame. Solid green #00FF00. No opening eyes, waking up, lifting the head, stretching, rolling over, nose distortion, zoom, pan, crop, shadow, morphing or extra limbs.
```

## v1 결과 (12-10)

[`sleep_idle_curl_right_v1.mp4`](../videos/sleep_idle_curl_right_v1.mp4)(49프레임) 받음. 숨·귀·꼬리가 움직이고 눈은 끝까지 감음. 다만 자는 동안 귀가 계속 움직이면 산만해서, **숨만 쉬는 영상(breath)**도 만든다(사용자). 평소엔 breath를 돌리고 v1은 가끔 섞는다.

## 숨만 쉬기 breath 문구 v1 (846자)

설정 같음(첫·끝 프레임 누운 그림, 2초). 받은 영상 이름: `sleep_breath_curl_right_v1.mp4`.

```text
One locked 2s take. Start and end in exactly the given keyframe: cat curled up asleep facing right, eyes closed, tail wrapped around to the nose, same scale and position. The face keeps the same angle as the keyframe and the nose and muzzle keep their shape. The cat stays fast asleep the whole time with eyes closed. Only breathing: 0-1s: the round body slowly rises with one deep breath in. 1-2s: it slowly sinks back as the breath goes out, ending exactly in the keyframe pose. The ears, tail, head, legs and paws stay completely still. Keep the face, patch sides, markings, tail bands, cream-white fur and watercolor texture. Smooth motion on every frame. Solid green #00FF00. No ear flicks, tail twitches, opening eyes, waking up, lifting the head, stretching, rolling over, nose distortion, zoom, pan, crop, shadow, morphing or extra limbs.
```

## breath v1 결과 (12-10)

[`sleep_breath_curl_right_v1.mp4`](../videos/sleep_breath_curl_right_v1.mp4)(49프레임) 받음. 귀·꼬리는 안 움직이고 몸만 아주 조금 부푼다(윤곽 넓이 약 1% 차이). 시안에선 둘 다 0.7배로 틀고, 흐름은 눕기 → 숨쉬기 3번 → 귀·꼬리 1번 → 숨쉬기 2번 → 일어서기.

## 받은 뒤 확인

1. 첫·끝 프레임이 누운 그림과 겹치는지
2. 끝까지 눈을 감고 있는지, 머리를 들지 않는지
3. 숨·귀·꼬리 움직임이 너무 작아 안 보이거나 너무 크지 않은지

받은 영상은 `day/sleep/idle/videos/`에 넣는다. 이름은 `sleep_idle_curl_right_v<번호>.mp4`로 바꾼다.
