# stand 눈 깜빡임

**보류(12-07):** 잘라 두기만 했다. 쓸지는 나중에 정한다.

2026-12-07. 따로 생성하지 않고, stand 그림을 뽑으려고 만든 to_stand 영상의 서 있는 구간에서 잘라 낸다.

| 파일 | 내용 |
|---|---|
| [`videos/to_stand_left_v1.mov`](videos/to_stand_left_v1.mov) | 원본. 왼쪽 tail_up → stand → tail_up. 동작은 어색해 걷기에는 안 쓰고, 왼쪽 stand v1(45프레임)과 깜빡임만 뽑았다. 원래 `tail_up/to_stand/videos/`에 있었다 |
| [`videos/blink_left_v1.mov`](videos/blink_left_v1.mov) | 원본 45~62프레임(18프레임, 0.75초). 45 눈 뜸(= 왼쪽 stand v1) → 50~53 감기 → 54~58 감음 → 59~62 뜨기 |

## 앱에서 잇기

stand 정지(왼쪽 v1) 중에 가끔 이 18프레임을 재생하고 다시 정지 그림으로 돌아간다. 첫 프레임이 정지 그림과 같은 프레임이라 들어갈 때 튀지 않는다. 62는 눈이 거의 다 떠진 상태라 정지 그림으로 돌아가면 눈이 마저 떠지는 것처럼 보인다. 63 뒤로는 눈이 정지 그림보다 작아져서 쓰지 않는다.

## 오른쪽

오른쪽 to_stand 영상([`to_stand_right_v1.mov`](../../tail_up/to_stand/videos/to_stand_right_v1.mov))의 서 있는 구간에도 깜빡임이 있으면 같은 방법으로 뽑는다.
