# 삼색 고양이 식빵 하품 yawn (오른쪽, loaf → loaf) · Keyframe · Seedance 2.5 Flash

2026-12-09. 식빵 상태에서 쓰는 동작. 첫·끝이 식빵 그림이라 식빵으로 앉은 뒤 반복하거나 일어서기 앞에 끼운다.

- 순서: 식빵으로 쉼 → 턱 살짝 들고 눈 가늘게 → 크게 하품 → 입 다물고 눈 떠 처음 자세.
- 서서 하품(stand 오른쪽 두리번)은 2초로 만들어 너무 빨라 0.7배로 썼다. 식빵 하품도 2초로 생성하고 앱에서 느리게 재생한다(사용자: 짧게 만들고 느리게, 생성 비용 최소).
- 얼굴 각도 묶기, 금지어 `extra teeth, nose distortion`은 서서 하품과 같다.

## v1 확정 (12-09)

[`loaf_yawn_right_v1.mp4`](../videos/loaf_yawn_right_v1.mp4)(1112×834, 24fps, 49프레임) 확정, 한 번에 나옴. 크게 하품. **0.8배로 재생**(사용자, 한 번 약 2.5초). 첫 프레임이 식빵 그림과 거의 같고(차이 4.0~4.1) 첫·끝 차이 4.8~4.9라 반복해도 튀지 않는다. 시안: `~/.gstack/projects/wonseokjee-LEFT30_APP/designs/cat-stand-20261207/look-around.html`(식빵 흐름: 앉기 → 식빵 1초 → 눈 감기 → 식빵 1초 → 하품 → 식빵 0.5초 → 일어서기).

## Runway 설정

| 항목 | 값 |
|---|---|
| 모델 · 모드 | Seedance 2.5 Flash · Keyframe |
| First · Last Video Frame | 둘 다 [`calico_loaf_right_keyframe_green_v1.png`](../../images/calico_loaf_right_keyframe_green_v1.png) |
| 길이 · 해상도 · 비율 | 2초 · 720 · 걷기와 같은 비율 |
| 소리 | 끔 |

## 붙여 넣을 문구 v1 (1093자)

```text
One locked 2s take. Start and end in exactly the given keyframe: cat resting in a loaf facing right, legs tucked under the body, same scale and position. The body stays in the loaf the whole time; the legs and forepaws stay exactly as in the keyframe, only the head, eyes and ears move, plus gentle breathing. The face keeps the same three-quarter angle as the keyframe; it never turns into side profile, and the nose and muzzle keep their shape. 0-0.2s: rest still. 0.2-0.5s: lift the chin a little, eyes narrowing. 0.5-1.3s: one big slow yawn, mouth opening wide to show a small pink tongue, eyes shut, ears tipped back slightly. 1.3-1.8s: close the mouth, open the eyes and settle back into the keyframe pose. 1.8-2s: rest still. Ear tips stay inside with a wide margin above. Keep the face, patch sides, markings, tail bands, cream-white fur and watercolor texture. Eyes end open at the same size. Four legs. Smooth motion on every frame. Solid green #00FF00. No standing up, lying on the side, extra teeth, nose distortion, tail swishing, zoom, pan, crop, shadow, morphing or extra limbs.
```

## 받은 뒤 확인

1. 첫·끝 프레임이 식빵 그림 v1과 겹치는지
2. 몸과 앞발이 식빵 그대로인지(일어서거나 앞발을 내밀지 않는지)
3. 얼굴이 옆모습으로 돌거나 코가 무너지지 않는지, 끝에 눈 크기가 처음과 같은지
4. 귀 끝까지 화면 안에 있는지

받은 영상은 `day/loaf/yawn/videos/`에 넣는다. 이름은 `loaf_yawn_right_v<번호>.mp4`로 바꾼다.
