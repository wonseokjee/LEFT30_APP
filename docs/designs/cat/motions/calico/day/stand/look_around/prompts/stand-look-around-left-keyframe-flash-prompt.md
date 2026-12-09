# 삼색 고양이 서서 두리번 look_around (왼쪽, stand → stand) · Keyframe · Seedance 2.5 Flash

2026-12-09. 반복 화면에서 고양이가 멈춰 서 있는 구간(바닥, 발판 위, 책상 위)에 넣을 동작이다. 첫·끝이 stand 왼쪽 키프레임이라 어느 동작 앞뒤에도 이어 붙인다.

- 순서: 왼쪽을 보고 섬 → 고개 들어 위를 봄 → 어깨 너머로 뒤(꼬리 쪽)를 봄 → 다시 앞으로 고개를 돌려 섬.
- 네 발은 그 자리에 붙인다. 고개·목·귀만 움직이고 몸은 아주 조금만 따라간다.
- 꼬리 흔들기는 따로 만들 동작이라 넣지 않는다. 눈 깜빡임도 넣지 않는다(stand 왼쪽 깜빡임 뒤 눈이 작아진 적 있음).

## Runway 설정

| 항목 | 값 |
|---|---|
| 모델 · 모드 | Seedance 2.5 Flash · Keyframe |
| First · Last Video Frame | 둘 다 [`calico_stand_left_keyframe_green_v1.png`](../../images/calico_stand_left_keyframe_green_v1.png) |
| 길이 · 해상도 · 비율 | 4초 · 720 · 걷기와 같은 비율 |
| 소리 | 끔 |

## v1 확정 (12-09)

[`stand_look_around_left_v1.mp4`](../videos/stand_look_around_left_v1.mp4) 확정(사용자 "어 자연스러워"). 시안: `~/.gstack/projects/wonseokjee-LEFT30_APP/designs/cat-stand-20261207/look-around.html`(S23, 책상 위·바닥).
- **재생:** 0~96 전체를 쓰고, 고개가 멈춘 구간만 빠르게 돌린다. 한 번 약 2.6초(원본 4초).

  | 구간 | 프레임 | 빠르기 |
  |---|---|---|
  | 위 보기 시작 | 0~17 | 1배 |
  | 위 본 채 멈춤 | 18~49 | 2.5배 |
  | 뒤로 고개 돌리기 | 50~59 | 1배 |
  | 뒤 본 채 멈춤 | 60~83 | 2.5배 |
  | 앞 보고 서기 | 84~96 | 1배 |

- 고개 돌 때 54~56·86~88에서 눈을 잠깐 감는다(프롬프트에서 뺐지만 나옴). 그대로 쓴다.
- 몸 위치·크기는 stand 왼쪽과 같다(원본 발 자리 x567, y625). 첫·끝 프레임이 거의 같아 반복해도 튀지 않는다.

## 붙여 넣을 문구 v1

```text
One locked 4s take. Start and end in exactly the given keyframe: cat standing facing left, legs together, tail lowered, same scale and position. All four paws stay planted on the same spot the whole time; only the head, neck and ears move, the body follows very slightly. 0-0.3s: stand still. 0.3-1.1s: slowly lift the head and look up high, ears pricked forward, curious. 1.1-1.5s: hold the gaze, one small ear twitch. 1.5-2.5s: slowly turn the head back over the shoulder to look behind, toward the tail side, ears swivelling to follow. 2.5-2.8s: hold, gaze still. 2.8-3.6s: turn the head forward again and settle into the standing pose. 3.6-4s: stand still. Ear tips stay inside with a wide margin above. Keep the face, patch sides, markings, tail bands, cream-white fur and watercolor texture. Eyes stay open and the same size. Four legs. Smooth motion on every frame. Solid green #00FF00. No walking steps, sitting, tail swishing, blinking, zoom, pan, crop, shadow, morphing or extra limbs.
```

## 받은 뒤 확인

1. 첫·끝 프레임이 stand 왼쪽 v1과 겹치는지
2. 발이 미끄러지거나 걷지 않는지
3. 뒤를 볼 때 얼굴 무늬가 앞모습과 어긋나지 않는지
4. 귀 끝까지 화면 안에 있는지, 매 프레임 움직이는지

받은 영상은 `day/stand/look_around/videos/`에 넣는다. 이름은 `stand_look_around_left_v<번호>.mp4`로 바꾼다.
