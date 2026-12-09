# 삼색 고양이 서서 아래로 뛰어내리기 (왼쪽, stand → stand) · Keyframe · Seedance 2.5 Flash

2026-12-07. [오른쪽 판](stand-jump-down-keyframe-flash-prompt.md)(v2 확정)에서 `facing right`만 `facing left`로 바꿨다. 목록 규칙대로 왼쪽 판은 반전하지 않고 따로 만든다.

- 꼬리·얼굴은 키프레임 그림이 정하므로 오른쪽 문구를 그대로 둔다(`tail lowered`, `Keep the face, patch sides, ...`).
- 앱 배치는 오른쪽 v2 확정 값을 그대로 쓴다(꼭대기 x 220, 높이 40, 착지 자리 78). 영상 타이밍이 다르면 공중 프레임만 다시 잰다.

## 책상 → 바닥 배치 (12-09)

새 영상 없이 v2를 그대로 쓴다(사용자 "나쁘지 않았는데 일단 그거 쓰고"). 시안: `~/.gstack/projects/wonseokjee-LEFT30_APP/designs/cat-stand-20261207/floor-desk-jump.html`(jump_vertical로 올라간 뒤 내려오기).
- **시작 자리:** 책상 위, 올라간 자리(S23 W×0.36)에서 0~96 전체를 재생한다. 빠르기 1배.
- **떨어지는 높이:** 영상은 발판 차 90에 맞춰져 있다. 책상 높이(S23 약 126dp)와의 차이는 앞으로 나아가는 비율(0~60프레임의 가로 진행, smoothstep)에 맞춰 더 떨어뜨린다.
- **가로 거리:** 원래 배치 210의 **0.35배**. 그대로면 화면 왼쪽 밖으로 나간다.
- 어색해지면 책상 높이에 맞춘 내려오기 영상을 따로 만든다.

## v2 결과 (12-07)

[`stand_jump_down_left_v2.mov`](../videos/stand_jump_down_left_v2.mov). 바닥 줄이 없고 거의 모든 프레임이 움직인다(앞쪽 1초 서 있기만 정지).
- 1.9초(46프레임)에 뒷발이 떨어지고, 2.5초(60프레임)에 앞발이 닿고, 2.75초(66프레임)에 뒷발이 닿는다. 3.5초부터 선다.
- 앞발이 처음 바닥선보다 11px(원본, 화면 2px) 아래에 닿는다. 앱에서는 가장 아래 점을 발판에 붙여서 보이지 않는다.
- 착지 때 꼬리가 위로 서는 건 오른쪽 v2와 같다.
- **앱 배치 확정(12-07):** 출발(높은 발판 기준점 x 293)과 다 선 자리(낮은 발판 발 가운데 83.1, 위로 뛰기 출발이 받는 자리)는 고정. 이 영상에 맞게 **꼭대기 x 240, 높이 20**, 닿는 프레임 60(뛰는 프레임 46). 착지 자리(앞발 닿을 때 몸 중심)는 다 선 자리에 맞춰 자동으로 87.4. 착지 뒤 엉덩이를 뒤로 앉히며 몸 중심이 3.4px 뒤로 갔다 앞으로 오는 걸 없애려고 뒤로 가지 않게 둠(발 최대 3.6px 밀림). 뛰는 각도 38°, 떨어지는 각도 54°. **공중 길 위 빠르기는 출발 1.6배 → 꼭대기 1배 → 착지 1.9배**(프레임당 약 20.7 → 12.9 → 24.6px, 공중 13프레임은 그대로).

## v1 결과 (12-07) → v2

[`stand_jump_down_left_v1.mov`](../videos/stand_jump_down_left_v1.mov). 동작 순서는 오른쪽 v2와 비슷하다(1.6초에 뛰어 2.5초쯤 앞발 착지, 3.3초에 섬).
- **2프레임에 한 번 움직임:** 0.6초부터 끝까지 같은 그림이 두 장씩 나온다(12fps). 왼쪽 걷기 v1과 같은 문제.
- **바닥 줄이 생김:** 2.4~3.2초에 회색 바닥 줄이 나타나 누끼 뒤에도 남는다. 줄 높이도 프레임마다 다르다.
- **착지 때 발이 바닥선 아래로 내려감:** 2.5~2.8초에 발이 처음 바닥선보다 약 25px(원본) 아래, 그 줄 위에 닿는다.
- 착지 때 꼬리가 위로 곧게 서는 건 오른쪽 v2와 같다.

v2: 문구의 `ground line`(두 곳)이 바닥 줄을 그리게 만든 것으로 본다(오른쪽 v2에도 옅은 줄이 있었는데 누끼에서 지워졌다). "Fixed ground line:"을 빼고 착지는 `touch down at that same level`로 바꿨다. 금지 목록에 `floor line`을 넣었다.

## Runway 설정

| 항목 | 값 |
|---|---|
| 모델 · 모드 | Seedance 2.5 Flash · Keyframe |
| First · Last Video Frame | 둘 다 [`calico_stand_left_keyframe_green_v1.png`](../../images/calico_stand_left_keyframe_green_v1.png) |
| 길이 · 해상도 · 비율 | 4초 · 720 · 걷기와 같은 비율 |
| 소리 | 끔 |

## 붙여 넣을 문구 (1,033자, v2)

```text
One locked 4s take, cat facing left. Start and end in exactly the given standing keyframe: legs together, tail lowered, same scale and position. Treadmill shot: the chest stays at the same horizontal spot. Whole cat, ear tips and paws included, inside with wide margins. In every frame no paw is ever lower than the paws in the first frame. 0-0.3s: stand still. 0.3-0.8s: without walking, look down at a lower ledge ahead, weight onto the forelegs. 0.8-1.4s: a quick jump down, all four paws in the air: body stretched long and tilted nose-down, forelegs reaching forward and down, hind legs extended behind. 1.4-1.7s: forepaws touch down at that same level, hind paws land right behind them a moment later; legs bend only slightly. 1.7-2.4s: rise straight into the standing pose. 2.4-4s: stand still. Keep the face, patch sides, markings, tail bands, cream-white fur and watercolor texture. Four legs. Smooth motion on every frame. Solid green #00FF00. No walking steps, zoom, pan, crop, floor line, shadow, morphing or extra limbs.
```

## 받은 뒤 확인

1. 첫·끝 프레임이 stand 왼쪽 v1과 겹치는지
2. 어느 프레임에서도 발이 처음 바닥선 아래로 내려가지 않는지
3. 몸을 펴고 앞발을 뻗는 동작이 공중에서 나오는지, 앞발 → 뒷발이 바로 이어 닿는지
4. 매 프레임 움직이는지, 착지 때 꼬리가 크게 튀지 않는지(오른쪽 v2는 위로 곧게 섰다)

받은 영상은 `day/stand/jump_down/videos/`에 넣는다. 이름은 `stand_jump_down_left_v<번호>.mov`로 바꾼다.
