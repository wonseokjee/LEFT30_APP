# 삼색 고양이 내려 뛰기 (높은 발판 → 낮은 발판) · Keyframe · Seedance 2.5 Flash

2026-12-05. 공통 규칙: [VIDEO_MOTION_RULES.md](../../../../../../VIDEO_MOTION_RULES.md). 설정은 [위 점프 프롬프트](../../jump_up/prompts/jump-up-keyframe-flash-prompt.md)와 똑같이 한다(Flash, Keyframe, First = Last = [calico_tail_up_right.png](../../images/calico_tail_up_right.png), 4초, 720, 같은 비율, 소리 끔).

## 방향과 높이

- 홈에서 높은 발판(오른쪽, 발 y250) → 낮은 발판(왼쪽, 발 y340): 왼쪽으로 약 211, 아래로 90(393 기준).
- **영상은 오른쪽을 보고 만든다.** 앱이 좌우를 뒤집는다(10절).
- **영상 안에서는 같은 바닥선에 착지한다.** 내려가는 높이와 포물선은 앱이 준다. 올라가는 점프는 가운데에서 14px 더 뜨는 포물선으로 정했다(12-05 사용자).
- 올라가는 점프와 다른 점:
  - 내려다보기와 짧은 웅크림(올라가는 점프는 웅크림이 약 1.2초로 길었다)
  - 몸이 살짝 머리 쪽으로 숙여진 채 나간다
  - 앞발이 먼저 닿고 팔꿈치를 굽혀 받는다

## 붙여 넣을 문구 (890자)

```text
One locked 4s take, cat facing right. First and last frames are the given keyframe; start and end in exactly that pose, scale and position. Fixed scale, cat centered, minimal screen travel. Whole cat stays inside with margins; leap within the central 70%. 0-0.8s: one walking step from the keyframe pose; 0.8-1.3s: look down ahead, brief low crouch; 1.3-2.0s: hop forward and slightly downward, body slightly nose-down, forelegs reaching forward and down; 2.0-2.6s: forepaws touch down first on the original baseline, elbows bend to absorb, then hind paws land; 2.6-4s: walk back into the keyframe pose. Keep the exact face, outlines, patch shapes and positions, tail bands, cream-white base fur and watercolor texture of the keyframe; no pink tint, blur or repainting. Four distinct legs. Solid green #00FF00. No zoom, pan, crop, floor, shadow, props, cuts, morphing, extra limbs or sound.
```

## 받은 뒤 확인

1. 첫·끝 프레임이 기준 그림과 겹치는지
2. 앞발 → 뒷발 착지 순서, 착지할 때 몸이 바닥선 아래로 꺼지지 않는지
3. 잘림·확대 없음, 도약 중 무늬·얼굴이 바뀌지 않는지
4. 걷기·올라가는 점프와 같은 화질·흰 털 색인지
5. 녹색 지우기 뒤 배경 알파가 0인지(12-05 시안에서 `chroma_cutout.py` 결과에 배경 알파 1이 남아 네모 경계가 보였다. 24 미만은 0으로 지운다)

## v2 문구 (2026-12-05, 887자): 위로 뜨지 않고 바로 내려가기

v1 결과(`Seedance 2_5 Flash - jump down.mov`)는 도약할 때 몸이 화면 안에서 약 200px(원본 기준) 위로 솟았다가 내려온다. 내려 뛰기인데 한 번 뜨는 것처럼 보여서 다시 생성한다(사용자).

| v1 표현 | 문제 | v2 |
|---|---|---|
| `hop`, `leap` | 위로 뛰어오르는 동작으로 읽힌다 | `step off downward` |
| `brief low crouch` | 웅크림은 위로 튀어 오를 준비 동작이다 | 가장자리에서 멈추고 내려다보며 앞발로 무게를 옮김 |
| 위로 가는 것을 막는 말 없음 | | `no upward hop: head and back never rise above standing height` |
| `leap within the central 70%` | 크게 뛰는 동작을 부추긴다 | 뺌 |

높이 차는 여전히 앱이 준다. 영상 안에서는 몸이 서 있는 높이보다 올라가지 않으면 된다.

```text
One locked 4s take, cat facing right. First and last frames are the given keyframe; start and end in exactly that pose, scale and position. Fixed scale, no screen travel. Whole cat inside with margins. 0-0.8s: one walking step from the keyframe pose; 0.8-1.3s: pause at a ledge edge, look down, weight shifts onto the forelegs; 1.3-2.0s: step off downward with no upward hop: head and back never rise above standing height; body tips nose-down, forelegs reach forward and down; 2.0-2.6s: forepaws touch down first, elbows bend to absorb, then hind paws land; 2.6-4s: walk back into the keyframe pose. Keep the exact face, outlines, patch shapes and positions, tail bands, cream-white base fur and watercolor texture of the keyframe; no pink tint, blur or repainting. Four distinct legs. Solid green #00FF00. No zoom, pan, crop, floor, shadow, props, cuts, morphing, extra limbs or sound.
```

## v3 문구 (2026-12-05, 892자): 제자리 고정, 길게 뛰기, 뒤로 밀리지 않기

v2 결과(`Seedance 2_5 Flash jump down.mov`, 97프레임)를 프레임별로 쟀다. 원본 px, 1068×868 기준이다.

| 구간 | 프레임 | 실제 동작 |
|---|---|---|
| 걷기 | 0~18 | 고양이 전체가 화면 안에서 앞으로 65px 밀려남. 제자리가 아님 |
| 멈춤 | 19~52 (1.4초) | 발이 멈춘 채 몸이 47px 뒤로 미끄러짐 |
| 공중 | 57~60 (약 0.2초) | 발이 떨어져 있는 시간이 아주 짧음. 깡충 내려서기 정도 |
| 착지 | 61~76 | 바닥선보다 53px **아래**(y685)에 착지 |
| 돌아오기 | 77~95 | 화면 가운데·바닥선으로 돌아가려고 몸이 84px **뒤로** 가며 위로 올라옴 |

원인은 두 가지다.
1. 끝 프레임이 처음과 같은 자리라서, 앞으로 가거나 아래로 내려간 만큼을 모델이 끝에서 되돌린다. 그래서 뒤로 가는 것처럼 보인다.
2. "step off"와 "pause at a ledge edge"를 짧게 내려서기와 긴 멈춤으로 읽었다.

v3:
- **제자리 고정:** "Treadmill shot: 가슴이 모든 프레임에서 같은 자리"를 넣었다. 앞뒤 이동을 막는다.
- **길게 뛰기:** 내려다보기는 0.3초로 줄이고, `long forward leap`로 0.8초 동안 몸을 길게 펴서 뛰게 했다. 등은 서 있는 높이보다 올라가지 않는다(v2에서 위로 뜨지 않은 것은 유지).
- **같은 바닥선에 착지:** 아래로 내려가는 높이는 앱이 준다.
- **착지 뒤:** 제자리에서 앞으로 계속 걷게 했다.

```text
One locked 4s take, cat facing right. First and last frames are the given keyframe; start and end in exactly that pose, scale and position. Treadmill shot: the cat's chest stays at the same spot in every frame, never drifting forward or back. Whole cat inside with margins. 0-0.9s: walk in place; 0.9-1.2s: quick look down, weight onto forelegs; 1.2-2.0s: long forward leap, body stretched and level, back never higher than standing height, forelegs reaching forward and down; 2.0-2.5s: forepaws land first on the same baseline, elbows bend, hind paws follow; 2.5-4s: keep walking forward in place into the keyframe pose. Keep the exact face, outlines, patch shapes and positions, tail bands, cream-white base fur and watercolor texture; no pink tint, blur or repainting. Four distinct legs. Solid green #00FF00. No zoom, pan, crop, floor, shadow, props, cuts, morphing, extra limbs or sound.
```

## v2와 v3 결과 비교, v4 문구 (2026-12-05, 895자)

사용자 평가: jump down(v2)은 아래로 뛰어내리는 느낌이 자연스럽지만 짧다. jump down 2(v3)는 위로 뛰는 점프다.

| 부분 | v2 → 결과 | v3 → 결과 |
|---|---|---|
| 동작 이름 | `step off downward` → 내려가는 동작은 맞지만 깡충 내려서기(공중 0.2초) | `long forward leap` → 보통 도약(몸이 위로 크게 솟음) |
| 내려간다는 단서 | `ledge edge`, `look down`, `nose-down` | `look down`뿐. "내려간다"는 말이 없어짐 |
| 몸 자세 | `body slightly nose-down` | `body stretched and level`(수평 도약 자세) |
| 멈춤 | `pause at a ledge edge` → 1.4초 멈춤 | `quick look down` → 짧음 |
| 제자리 | 없음 → 앞으로 밀렸다가 끝에 뒤로 돌아옴 | `Treadmill shot` → 잘 지킴 |

정리: "아래로" 느낌은 v2의 단어(ledge, nose-down, step off/downward)에서 나왔다. 제자리와 길이는 v3의 단어(treadmill, long)에서 나왔다. v3는 `leap`와 `level` 때문에 위로 뛰는 도약이 됐다.

v4는 둘을 합친다.
- **제자리:** v3의 `Treadmill shot`
- **내려가기:** `a long jump down off a high ledge`. "길게"와 "아래로"를 한 동작 이름에 넣었다. `leap`, `level`, `pause`는 쓰지 않는다.
- **자세:** 머리는 서 있는 높이보다 올라가지 않는다. 몸은 머리 쪽으로 기울고, 앞다리는 앞아래로 뻗고, 뒷다리는 뒤위로 뻗는다(뛰어내릴 때의 대각선 자세).
- **멈춤 없음:** `no pause`

```text
One locked 4s take, cat facing right. First and last frames are the given keyframe; start and end in exactly that pose, scale and position. Treadmill shot: the cat's chest stays at the same spot in every frame. Whole cat inside with margins. 0-0.9s: walk in place; 0.9-1.2s: no pause, head lowers to look down; 1.2-2.0s: a long jump down off a high ledge: head never rises above standing height, body tilts nose-down, forelegs stretch forward and down, hind legs extend up behind; 2.0-2.5s: forepaws land first on the same baseline, elbows bend deeply, hind paws follow; 2.5-4s: walk forward in place into the keyframe pose. Keep the exact face, outlines, patch shapes and positions, tail bands, cream-white base fur and watercolor texture; no pink tint, blur or repainting. Four distinct legs. Solid green #00FF00. No zoom, pan, crop, floor, shadow, props, cuts, morphing, extra limbs or sound.
```
