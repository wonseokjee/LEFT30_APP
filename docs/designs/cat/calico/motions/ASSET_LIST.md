# 삼색이 그림·동작 목록

만들어야 할 정지 그림과 동작 영상 목록이다(12-07). 그림은 모두 55% 캔버스(1598 x 1298, `#00FF00` 바탕)로 맞춘다. 기준은 [`walk_video/reference_small_55pct/`](walk_video/reference_small_55pct/)의 H1이다.

## 공통 규칙

- **낮과 밤:** 정지 그림과 동작 영상 모두 낮 판과 밤 판을 따로 만든다.
- **왼쪽 판:** 단순 좌우 반전으로 만들지 않는다. 반전하면 얼굴 무늬 색이 뒤바뀐다(어느 쪽을 보든 고양이 자신의 오른쪽 얼굴이 갈색, 왼쪽 얼굴이 주황이어야 한다). 왼쪽 정지 그림을 먼저 만들고, 왼쪽 영상은 그 그림을 키프레임으로 써서 따로 생성한다. 왼쪽 tail_up 그림이 첫 예다: [`calico_tail_up_left_face_55pct.png`](walk_video/reference_small_55pct/calico_tail_up_left_face_55pct.png).
- **동작은 자세에서 시작해 자세로 끝난다.** 아래 표의 "시작"과 "끝" 열이 그 자세다.
- **생성 순서:** 꼬리 흔들기 동작(표에 "가장 나중"이라고 적은 줄)은 다른 동작을 모두 만든 뒤 가장 나중에 생성한다.

## 1. 정지 그림 (자세)

| 자세 | 모습 | 방향 | 장수(낮+밤) | 지금 있는 것 |
|---|---|---|---|---|
| tail_up | 다리 벌리고 꼬리 들고 섬 | 왼, 오 | 4 | 낮 오른쪽(H1)과 낮 왼쪽 완료. 밤 없음 |
| stand | 다리 붙이고 서고 꼬리는 내림 | 왼, 오 | 4 | 없음. [`walk_video/stand-keyframe-flash-prompt.md`](walk_video/stand-keyframe-flash-prompt.md)로 만든다 |
| loaf | 식빵 굽는 자세 | 오 | 2 | 옛 `calico_cat_loaf.png`(55% 기준 맞춤 미확인) |
| sleep | 누운 자세 | 오 | 2 | 옛 `calico_cat_sleep.png`(미확인) |
| sit_watch | 발 모으고 앉음 | 오 | 2 | 옛 `calico_cat_sit_watch.png`(미확인) |
| peek | 옆 화면을 살짝 봄 | 왼, 오 | 4 | 옛 `calico_cat_peek.png` 한 장(미확인) |

정지 그림은 모두 **18장**이다.

## 2. 동작 영상

| 시작 | 동작 | 방향 | 개수 | 끝 | 지금 있는 것 |
|---|---|---|---|---|---|
| tail_up | 돌기(왼→오, 오→왼) | 왼, 오 | 2 | 반대쪽 tail_up | 프롬프트 문서만 |
| tail_up | 걷기 | 왼, 오 | 2 | tail_up | 낮·밤 오른쪽 영상 |
| tail_up | 위 점프 | 왼, 오 | 2 | tail_up | 낮 오른쪽 영상, 배치·속도 시안 확정(58°) |
| tail_up | 아래 점프 | 왼, 오 | 2 | tail_up | 낮 영상 3개, 시안 확정(25°/55°, 시작 45프레임) |
| tail_up | stand로 바꾸기 | 왼, 오 | 2 | stand | 없음. stand 프롬프트 한 번으로 아래 줄과 함께 만든다 |
| stand | tail_up으로 바꾸기 | 왼, 오 | 2 | tail_up | 없음. 위 줄과 같은 영상 |
| stand | 돌기(왼→오, 오→왼) | 왼, 오 | 2 | 반대쪽 stand | 없음 |
| stand | 걷기 | 왼, 오 | 2 | stand | 없음 |
| stand | 스트레칭 | 왼, 오 | 2 | stand | 옛 `calico_cat_stretch.png` 정지 그림만 |
| stand | 두리번 | 왼, 오 | 2 | stand | 없음 |
| stand | 꼬리 흔들기 (가장 나중) | 왼, 오 | 2 | stand | 없음 |
| stand | 식빵 자세로 바꾸기 | 오 | 1 | loaf | 없음 |
| stand | 눕기 | 오 | 1 | sleep | 없음 |
| stand | 앉기 | 오 | 1 | sit_watch | 없음 |
| loaf | 일어서기 | 오 | 1 | stand | 없음 |
| loaf | 하품 | 오 | 1 | loaf | 옛 `calico_cat_yawn.png` 정지 그림만 |
| loaf | 눈 감기 | 오 | 1 | loaf | 없음 |
| loaf | 꼬리 흔들기 (가장 나중) | 오 | 1 | loaf | 없음 |
| sleep | 일어서기 | 오 | 1 | stand | 없음 |
| sleep | 눈 감기 | 오 | 1 | sleep | 없음 |
| sleep | 꼬리 흔들기 (가장 나중) | 오 | 1 | sleep | 없음 |
| sit_watch | 일어서기 | 오 | 1 | stand | 없음 |
| sit_watch | 그루밍 | 오 | 1 | sit_watch | 옛 `calico_cat_groom.png` 정지 그림만 |
| sit_watch | 꼬리 흔들기 (가장 나중) | 오 | 1 | sit_watch | 없음 |
| peek | 눈 깜빡이기 | 왼, 오 | 2 | peek | 없음 |
| (빈 화면) | peek 하며 나오기 | 왼, 오 | 2 | peek | 없음 |

동작은 **39개**다. 낮·밤을 따로 만들면 영상은 **78개**가 된다. tail_up과 stand를 오가는 동작은 한 영상에서 두 클립을 얻으므로 생성 횟수는 그보다 적다.

12-07에 처음 목록(동작 23개)에서 다음을 더했다.

- tail_up과 stand를 오가는 동작 4개. 점프한 뒤 앉거나 누우러 갈 길이 생긴다.
- stand 돌기 2개.
- loaf, sleep, sit_watch에서 stand로 돌아오는 동작 3개.
- peek 왼쪽 동작 2개(깜빡이기, 나오기).
- 동작 영상의 밤 판.
- 왼쪽 판은 반전하지 않고 따로 만든다는 규칙.
- stand, loaf, sleep, sit_watch의 꼬리 흔들기 5개. 가장 나중에 생성한다.
- stand의 꼬리는 내린다. stand 정지 그림과 tail_up↔stand 클립은 첫·끝 프레임을 tail_up으로 둔 영상 하나에서 얻는다(Keyframe 모드는 중간 프레임을 받지 않는다).

## 3. 목록에 없는 옛 그림

`calico_cat_eat.png`, `calico_cat_knead.png`, `calico_cat_climb_down.png`, `calico_cat_jump_up.png`는 이번 목록에 없다. 지우지 않고 둔다.
