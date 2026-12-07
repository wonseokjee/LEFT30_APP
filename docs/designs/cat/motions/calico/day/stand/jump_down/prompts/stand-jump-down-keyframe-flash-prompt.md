# 삼색 고양이 서서 아래로 뛰어내리기 (stand → stand) · Keyframe · Seedance 2.5 Flash

2026-12-07. 만드는 이유는 [서서 위로 뛰기](../../jump_up/prompts/stand-jump-up-keyframe-flash-prompt.md)와 같다. 12-05 [tail_up 아래 점프](../../../tail_up/jump_down/prompts/jump-down-keyframe-flash-prompt.md)에서 배운 단어를 그대로 쓴다.

- "아래로" 느낌: `a long jump down off a high ledge`, 머리가 선 높이보다 올라가지 않음, 머리 쪽으로 기울기(v2·v4)
- 위로 뛰는 도약이 되는 말 `leap`, `level`은 쓰지 않는다(v3)
- 긴 멈춤이 되는 `pause`는 쓰지 않는다(v2는 1.4초 멈춤)
- 내려가는 높이(90)와 앞으로 가는 거리는 앱이 준다. 영상 안에서는 같은 바닥선에 착지한다.
- 오른쪽을 보고 만든다. 홈에서는 왼쪽으로 뛰어내리니 **왼쪽 판이 실제로 쓰인다.** 오른쪽이 확정되면 방향만 바꾼다.

## v2 확정 (12-07)

v2로 확정한다. 좌우 반전해서 높은 발판 → 낮은 발판(왼쪽)으로 쓴다. 앱 배치 값(방 화면 393 기준, 기준점 = 몸 중심):
- 서 있는 자리: 기준점 x 293(높은 발판 위, 처음과 같음).
- 공중: 49~65프레임. 기준점이 비대칭 포물선을 따라감(오르는 반쪽·떨어지는 반쪽을 따로), 가로 빠르기 같음. **꼭대기 x 220, 꼭대기 높이 40(출발보다 위), 착지 자리(기준점 x) 78.** 뛰는 각도 약 47°, 떨어지는 각도 약 57°.
- 66프레임부터 가장 아래 점을 낮은 발판 윗면(y345)에 붙이고, 닿은 발이 움직인 만큼 반대로 옮겨 발판 위 한 자리에 둠. 빠르기는 1배.
- 꼭대기 x가 핵심이었다: 꼭대기를 발판 끝(x146) 바깥에 두면 뛰는 각도를 크게 올려야 뒷발이 발판을 안 뚫는다. 220이면 각도와 꼭대기 높이 모두 적당하다.
- 이어 보기: `cat-stand-20261207/stand-jump-down-v2.html`.

## v2 결과 (12-07)

[`stand_jump_down_right_v2.mov`](../videos/stand_jump_down_right_v2.mov), 이어 보기: `cat-stand-20261207/stand-jump-down-v2.html`. 모든 프레임이 움직인다(웅크린 채 멈춘 구간 몇 개만 정지).
- **바닥선 지킴:** 어느 프레임도 발이 첫 프레임 바닥선(641) 아래로 내려가지 않는다. 66프레임에 앞발, 72프레임에 뒷발이 같은 선에 닿는다(0.25초 차).
- **몸을 펴는 동작이 공중:** 49~65프레임(0.7초) 네 발이 다 떠 있고, 고양이가 화면 안에서 위로 솟았다가 내려온다.
- **시간이 밀림:** 내려다보며 웅크리는 구간이 0.5~2.0초로 길고, 서서 멈춘 구간은 3.6초부터 0.4초뿐이다.
- **착지 순간 꼬리가 위로 곧게 선다**(68~70프레임).
- 앞발은 원래 자리보다 85px 앞에 닿고, 81프레임에 한 걸음 뒤로 옮겨 선다.

## v1 결과 (12-07) → v2

[`stand_jump_down_right_v1.mov`](../videos/stand_jump_down_right_v1.mov), 이어 보기: `~/.gstack/projects/wonseokjee-LEFT30_APP/designs/cat-stand-20261207/stand-jump-down.html`.
- **앞발과 뒷발이 다른 높이에 착지:** 1.9초에 앞발이 바닥선에 닿은 뒤 105px(원본) 더 아래로 내려가 거기 딛고, 2.7~3.2초에 뒷발은 원래 바닥선에 내린다. 그 뒤 몸 전체가 원래 높이로 올라온다. 앱에서 닿은 발을 발판에 붙이면 뒷발이 공중에 떠 있다(12-05 아래 점프 v2도 53px 아래에 착지했다).
- **몸을 펴고 앞발을 뻗는 동작(46~64프레임)이 땅 위에서 일어남:** 이 동작은 공중이어야 하고, 서는 자세로 돌아오며 발판에 닿는 게 자연스럽다(사용자). 이어 보기에서는 닿는 프레임을 72로 미뤄 봤다.
- **떨어지는 시간이 길다:** 공중이 1.4~2.7초로 길다(사용자: 더 짧게).

v2:
- **바닥선 고정:** "어떤 프레임에서도 발이 첫 프레임의 발보다 아래로 내려가지 않는다"를 넣었다. 높이 차는 앱이 준다.
- **공중을 짧게, 뻗는 동작은 공중에서:** 0.8~1.4초(0.6초) 동안 네 발이 다 떠서 몸을 펴고 앞발을 뻗는다. 1.4~1.7초에 앞발이 닿고 뒷발이 바로 뒤따른다. 다리는 조금만 굽힌다(깊이 굽히면 몸이 바닥선 아래로 내려간다).
- **서서 오래 있기:** 2.4초부터 1.6초 동안 선다(사용자: 길어도 됨).
- `long jump down`의 `long`과 `elbows bend deeply`를 뺐다.

## 위로 뛰기 v2에서 배운 것 반영 (12-07)

- **길게:** 위로 뛰기 v1은 몸을 세워 솟기만 해서 제자리 뛰기처럼 보였다. v2는 "몸을 길게 펴고 30° 기울여, 앞다리는 멀리"로 자연스러워졌다. 아래로도 같은 말을 쓴다(머리 쪽으로 30°, 앞다리는 멀리 앞아래로).
- **잘림:** "높낮이는 화면 속 위치가 아니라 자세로, 귀 끝과 발까지 넓은 여백"을 넣었다. 위로 뛰기 v2는 앞발이 750 자르는 폭 밖으로 나갔으니 표시용으로 자를 때 폭을 넓게 잡는다.

## Runway 설정

| 항목 | 값 |
|---|---|
| 모델 · 모드 | Seedance 2.5 Flash · Keyframe |
| First · Last Video Frame | 둘 다 [`calico_stand_right_keyframe_green_v3.png`](../../images/calico_stand_right_keyframe_green_v3.png) |
| 길이 · 해상도 · 비율 | 4초 · 720 · 걷기와 같은 비율 |
| 소리 | 끔 |

## 붙여 넣을 문구

```text
One locked 4s take, cat facing right. Start and end in exactly the given standing keyframe: legs together, tail lowered, same scale and position. Treadmill shot: the chest stays at the same horizontal spot. Whole cat, ear tips and paws included, inside with wide margins. Fixed ground line: in every frame no paw is ever lower than the paws in the first frame. 0-0.3s: stand still. 0.3-0.8s: without walking, look down at a lower ledge ahead, weight onto the forelegs. 0.8-1.4s: a quick jump down, all four paws in the air: body stretched long and tilted nose-down, forelegs reaching forward and down, hind legs extended behind. 1.4-1.7s: forepaws touch the same ground line, hind paws land right behind them a moment later; legs bend only slightly. 1.7-2.4s: rise straight into the standing pose. 2.4-4s: stand still. Keep the face, patch sides, markings, tail bands, cream-white fur and watercolor texture. Four legs. Smooth motion on every frame. Solid green #00FF00. No walking steps, zoom, pan, crop, shadow, morphing or extra limbs.
```

## 받은 뒤 확인

1. 첫·끝 프레임이 stand v3 오른쪽과 겹치는지
2. 위로 솟지 않고 아래로 뛰어내리는 자세인지(머리가 선 높이 위로 안 올라감)
3. 앞발 → 뒷발 착지, 착지 뒤 다리를 모아 서는지, 멈춤이 길지 않은지
4. 매 프레임 움직이는지, 몸이 앞뒤로 밀리지 않는지

받은 영상은 `day/stand/jump_down/videos/`에 넣는다. 이름은 `stand_jump_down_right_v<번호>.mov`로 바꾼다.
