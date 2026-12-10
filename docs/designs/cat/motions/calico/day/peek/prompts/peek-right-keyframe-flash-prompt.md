# 삼색 고양이 빼꼼 peek (오른쪽 보기, 화면 왼쪽 끝에서) · Keyframe · Seedance 2.5 Flash

2026-12-10. 사용자가 A(옛 `calico_cat_peek.png`처럼 얼굴·앞발 하나만 내밀기)를 골랐다. 새 화풍 빼꼼 그림이 없어서, 영상 한 편에서 그림과 동작을 같이 얻는다.

- **첫 프레임:** stand 오른쪽 v3을 왼쪽으로 777px 밀어 몸 앞쪽 45%만 보이게 한 초록판 [`calico_peek_start_right_keyframe_green_v1.png`](../images/calico_peek_start_right_keyframe_green_v1.png). 무늬·크기를 잡아 주는 용도.
- **한 편의 흐름:** 왼쪽으로 물러나 사라짐 → 빈 화면 → 얼굴·앞발만 빼꼼 → 버티며 천천히 한 번 깜빡.
- **나눠 쓰기:** 빈 화면 ~ 빼꼼 = "peek 하며 나오기", 버티는 구간 = **빼꼼 그림**, 깜빡이는 구간 = "peek 눈 깜빡이기".
- 끝 프레임은 비운다(빼꼼 자세가 없으므로).
- 왼쪽 판(화면 오른쪽 끝에서)은 이게 확정된 뒤 따로 생성한다.

## 2초 테스트 (먼저)

사용자 "2초로 테스트해보자". 사라졌다 나오는 부분은 빼고, **반쯤 보이는 몸이 뒤로 숨으며 얼굴·앞발만 남는 빼꼼 자세**가 나오는지만 본다. 설정은 아래와 같고 길이만 2초. 받은 영상 이름: `peek_right_test_v1.mp4`.

```text
One locked 2s take. Start in exactly the given keyframe: calico cat facing right, half its body cut off by the left edge of the frame, same scale. The left frame edge is an invisible wall the cat hides behind. The camera never moves. 0-0.2s: stay still. 0.2-1.3s: the cat draws its body back behind the left edge and lowers a little, until only the head and one front paw stick out, the paw resting on the edge. 1.3-2s: hold the peek: head tilted, looking toward the viewer with big curious eyes, still but breathing. The rest of the body stays hidden past the left edge. Keep the face, patch sides, markings, cream-white fur and watercolor texture, same head size as the keyframe. Smooth motion on every frame. Solid green #00FF00. No full body, walking into the frame, zoom, pan, crop change, shadow, morphing, nose distortion or extra paws.
```

(843자)

### 테스트 v1 결과 (12-10) → 빼꼼 그림부터

[`peek_right_test_v1.mp4`](../videos/peek_right_test_v1.mp4)(49프레임). 서 있는 자세 그대로 조금 물러날 뿐, 앞발을 들어 끝에 걸치거나 몸을 숨기지 않는다(사용자 "앞발은 안 움직이네"). Keyframe 영상은 첫 프레임 자세에서 크게 벗어나지 않으므로, **빼꼼 그림을 먼저 이미지 생성으로 만들고** 그 그림을 첫·끝 프레임으로 써서 나오기·깜빡이기 영상을 만든다.

**빼꼼 그림 문구** (이미지 생성, 참고 그림 [`calico_stand_right_v3.png`](../../stand/images/calico_stand_right_v3.png) 첨부):

```text
Use the attached calico cat image as the exact character reference: same face, eyes, nose, smile, whiskers, ear colors, chocolate and orange patches, cream-white fur, soft watercolor texture and warm brown contours. Keep the same canvas size and the same head size and head height as the reference. Change only the pose: the cat is peeking in from behind the left edge of the image. Only the head, a little of the neck and chest, and one front paw are visible; the rest of the body is hidden past the left image edge. The front paw curls around the left edge at about chest height, like holding a door frame. The head leans out to the right and tilts slightly, three-quarter view, looking toward the viewer with big curious eyes and the small smile. Solid flat green #00FF00 background, no shadow, no objects, no wall drawn.
```

받은 그림은 `day/peek/images/calico_peek_right_raw_v1.png`로 넣는다. 누끼 따고 stand와 머리 크기를 맞춰 1598×1298로 만든다.

### 테스트 v2 확정 · 빼꼼 그림 (12-10)

같은 2초 문구로 다시 생성한 [`peek_right_test_v2.mp4`](../videos/peek_right_test_v2.mp4)(49프레임)에서 몸이 왼쪽 끝 뒤로 숨고 **얼굴과 앞다리 하나만 남는 빼꼼**이 나왔다. 확정(사용자 "이거로 확정하자"). 그래서 위의 이미지 생성 문구는 쓰지 않았다.
- 0~4 첫 프레임, 4~32 뒤로 숨으며 빼꼼 자세로, **33~48 빼꼼(거의 정지)**. 앞발은 끝에 걸치지 않고 바닥을 디딘 채 보인다.
- **빼꼼 그림:** 44프레임 → [`calico_peek_right_v1.png`](../images/calico_peek_right_v1.png)(투명), [`calico_peek_right_keyframe_green_v1.png`](../images/calico_peek_right_keyframe_green_v1.png)(초록판). stand와 같은 방법이라 머리 크기가 같다. 몸이 캔버스 왼쪽 끝(x=0)에서 잘려 있으므로, 앱에서는 캔버스 왼쪽 끝을 화면 왼쪽 끝에 붙인다.
- 다음: 이 그림을 첫·끝 프레임으로 "빼꼼 눈 깜빡이기", 빈 화면 → 빼꼼 "나오기".

## Runway 설정

| 항목 | 값 |
|---|---|
| 모델 · 모드 | Seedance 2.5 Flash · Keyframe |
| First Video Frame | [`calico_peek_start_right_keyframe_green_v1.png`](../images/calico_peek_start_right_keyframe_green_v1.png) |
| Last Video Frame | 비움 |
| 길이 · 해상도 · 비율 | 4초 · 720 · 걷기와 같은 비율 |
| 소리 | 끔 |

## 붙여 넣을 문구 v1 (930자)

```text
One locked 4s take. Start in exactly the given keyframe: calico cat facing right, half its body cut off by the left edge of the frame, same scale. The left frame edge is an invisible wall the cat hides behind. The camera never moves. 0-0.2s: stay still. 0.2-1.2s: the cat backs out to the left until it is completely gone. 1.2-1.5s: empty green frame. 1.5-2.5s: it peeks back in from the left edge: only the head and one front paw come out, the paw resting on the edge, head tilted, looking toward the viewer with big curious eyes. 2.5-4s: hold the peek, still but breathing, with one slow blink at 3.2s. The rest of the body stays hidden past the left edge. Keep the face, patch sides, markings, cream-white fur and watercolor texture, same head size as the keyframe. Smooth motion on every frame. Solid green #00FF00. No full body, walking into the frame, zoom, pan, crop change, shadow, morphing, nose distortion or extra paws.
```

## 받은 뒤 확인

1. 화면(카메라)이 움직이지 않는지
2. 1.2~1.5초에 화면이 비는지
3. 빼꼼할 때 얼굴·앞발 하나만 왼쪽 끝에서 나오고, 머리 크기가 첫 프레임과 같은지
4. 버티는 구간에 눈 뜬 깨끗한 프레임이 있는지(빼꼼 그림으로 뽑음)

받은 영상은 `day/peek/videos/peek_right_v1.mp4`로 넣는다.
