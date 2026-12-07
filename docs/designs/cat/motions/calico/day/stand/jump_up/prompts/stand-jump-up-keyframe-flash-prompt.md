# 삼색 고양이 서서 위로 뛰기 (stand → stand) · Keyframe · Seedance 2.5 Flash

2026-12-07. 걷다가 뛰는 [tail_up 위 점프](../../../tail_up/jump_up/prompts/jump-up-keyframe-flash-prompt.md)를 발판 이어 보기에 넣어 보니, 발판 위에서 서고 돌고 다시 걷기에 공간이 모자랐다. 걷기 시작·멈춤만 100~155px를 가는데 발판은 보이는 부분이 200px 남짓이다. 그래서 **선 자리에서 웅크렸다 뛰고, 착지해서 다시 서는** 점프를 만든다. 진짜 고양이도 선 자리에서 뛴다.

- 앞뒤: 낮은 발판에서 걷다 멈춤 → stand → **이 점프** → 높은 발판에서 stand → 돌기
- 높이 차(위로 90)와 앞으로 가는 거리는 앱이 준다. 영상 안에서는 같은 바닥선에 착지한다.
- 오른쪽부터 만든다. 왼쪽은 오른쪽이 확정되면 방향만 바꾼다.

## 앱 배치 확정 (12-07)

v2 영상을 이렇게 놓는다(방 화면 393 기준, 기준점 = 몸 중심). 이어 보기: `cat-stand-20261207/stand-jump-up-fix.html`, 한 바퀴: `shelf-loop.html`.
- 출발: 낮은 발판, 발 가운데 x 81(아래로 뛰기 착지 자리). 0~38프레임 발 고정.
- 공중 39~64프레임: 기준점이 비대칭 포물선(꼭대기 x 215, 착지 때 기준점보다 30 위)을 따라감. **길 위 빠르기는 출발 2배 → 꼭대기 1배 → 착지 1.8배로 점점 바뀜**(공중 전체 26프레임은 그대로).
- 65프레임부터 높은 발판. 착지하며 영상 속 몸이 뒤로 앉아 몸 중심이 3.5px 되돌아오는데, 이 꺾임을 없애려고 몸 중심이 뒤로 가지 않게 둔다(발이 착지 직후 최대 5.3px 앞으로 밀림, 착지 힘을 받는 미끄러짐으로 봄). 밀린 만큼 거리를 206.9로 줄여 끝 자리(발 가운데 x 291.5)는 한 바퀴와 맞춘다.
- **재생은 1.2배 빠르게**(97프레임을 약 3.4초에, 한 바퀴에서 확인 12-07). 공중 빠르기도 같은 비율로 빨라진다.
- 예전 배치(가로 천천히 출발·멈춤, 사인 높이)는 출발 때 제자리에서 솟고 가운데서 휙 지나가 어색했다.

## v2로 확정 (12-07)

[`stand_jump_up_right_v2.mov`](../videos/stand_jump_up_right_v2.mov). v1보다 훨씬 자연스럽다(사용자).
- 몸을 길게 펴 비스듬히 위로 뻗고, 발이 1.6~2.6초 떠 있다(v1은 0.7초).
- 가장 높을 때 머리 위 여백 21px(원본). 귀가 잘리지 않는다.
- 앞발이 원본 x910까지 뻗는다. 표시용으로 자를 때 폭을 750이 아니라 830(x130~960)으로 잡는다.
- 1.5초(36프레임) 앞발을 들 때 한두 프레임 번짐이 있다. 앱 크기에서는 괜찮다고 봤다.
- 앱 배치: 발이 뜬 39~64프레임 동안 높이 90, 앞으로 177, 위로 24 볼록한 포물선.

## v1 결과 (12-07) → v2

[`stand_jump_up_right_v1.mov`](../videos/stand_jump_up_right_v1.mov).
- **좋음:** 걷지 않고 웅크렸다 뛰고, 앞발부터 착지해 다리를 모아 선다. 웅크린 채 0.45초 멈추는 것은 어색하지 않다(사용자). 입을 벌리는 것도 상관없다.
- **거리가 짧아 보임:** 몸을 위로 세워 솟구쳐서 거의 제자리 뛰기처럼 보인다. 앱이 사선으로 옮기니 이상하다. `spring up`, `body stretched upward at an angle`, `forelegs reaching up` 때문으로 본다.
- **귀 잘림:** 영상 안에서 163px(원본) 솟아 2.0~2.2초에 머리가 영상 위 끝에 닿았다. 잘리면 안 된다(사용자).

v2:
- **길고 높게:** 높은 발판으로 오르는 점프니 길고 높아야 한다(사용자). v1은 높기만 하고 길지 않았다. 몸을 **길게 펴고 약 30° 위로 기울여**, 앞다리는 멀리 앞위로, 뒷다리는 뒤로 곧게 뻗게 했다.
- **귀 잘림:** 높이는 자세로 보여 주고, 실제로 올라가는 거리(90)는 앱이 준다. 그래서 "높이는 화면 속 위치가 아니라 자세로 보여 준다, 몸은 화면 안에서 조금만 솟는다, 귀 끝까지 안에, 머리 위 넓은 여백"을 넣었다. "카메라가 따라 올라간다"는 말은 Keyframe의 고정 화면과 부딪혀 쓰지 않았다.

## Runway 설정

| 항목 | 값 |
|---|---|
| 모델 · 모드 | Seedance 2.5 Flash · Keyframe |
| First · Last Video Frame | 둘 다 [`calico_stand_right_keyframe_green_v3.png`](../../images/calico_stand_right_keyframe_green_v3.png) |
| 길이 · 해상도 · 비율 | 4초 · 720 · 걷기와 같은 비율 |
| 소리 | 끔 |

## 붙여 넣을 문구

```text
One locked 4s take, cat facing right. Start and end in exactly the given standing keyframe: legs together, tail lowered, same scale and position. Treadmill shot: the cat's chest stays at the same horizontal spot. The leap's height shows in the pose, not in frame position: the body moves up only a little, and the whole cat, ear tips included, stays inside with a wide margin above the head. 0-0.3s: stand still, eyes on a high ledge far ahead. 0.3-1.1s: without walking, crouch low, a small hip wiggle. 1.1-1.9s: a long, high leap up onto that ledge: body stretched out long and angled upward about 30 degrees, forelegs reaching far forward and up, hind legs extended straight back, tail streaming behind. 1.9-2.5s: forepaws land first on the same baseline, then hind paws. 2.5-3.3s: bring the paws together and rise into the standing pose. 3.3-4s: stand still. Keep the face, patch sides, markings, tail bands, cream-white fur and watercolor texture. Four legs. Smooth motion on every frame. Solid green #00FF00. No walking steps, zoom, pan, crop, shadow, morphing or extra limbs.
```

- **제자리:** 12-05 아래 점프 v3에서 `Treadmill shot: 가슴이 같은 자리`가 앞뒤 밀림을 막았다.
- **걷지 않기:** 걸음이 들어가면 다시 자리를 차지한다. `without walking`, `No walking steps`.
- **바닥선:** 높이 차는 앱이 준다(12-05 위 점프와 같다).

## 받은 뒤 확인

1. 첫·끝 프레임이 stand v3 오른쪽과 겹치는지
2. 걷는 걸음 없이 웅크렸다 뛰는지, 몸이 앞뒤로 밀리지 않는지
3. 앞발 → 뒷발 착지, 착지 뒤 다리를 모아 서는지
4. 매 프레임 움직이는지, 흰 털 색(앱에서 맞춤)
5. 귀·꼬리·발이 잘리지 않는지

받은 영상은 `day/stand/jump_up/videos/`에 넣는다. 이름은 `stand_jump_up_right_v<번호>.mov`로 바꾼다.
