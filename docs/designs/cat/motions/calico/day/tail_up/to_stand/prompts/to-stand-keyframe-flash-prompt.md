# 삼색 고양이 stand 자세 · Keyframe · Seedance 2.5 Flash

> 12-07: 이 영상(`to_stand_right_v1.mov`)은 stand 정지 그림(v3, 64프레임)을 뽑는 데만 쓴다. 왼쪽 stand 그림도 같은 방법으로 뽑는다(아래 "왼쪽 판"). 잘라서 이어 보니 서 있다가 걷기가 어색해서, 이음 동작은 [걷기 → stand](walk-to-stand-keyframe-flash-prompt.md)와 [stand → 걷기 시작](../../../stand/to_tail_up/prompts/stand-to-walk-keyframe-flash-prompt.md) 두 영상으로 새로 만든다.

2026-12-07. 목록: [`../ASSET_LIST.md`](../../../../ASSET_LIST.md). 공통 규칙: [`../../../VIDEO_MOTION_RULES.md`](../../../../../../VIDEO_MOTION_RULES.md).

Keyframe 모드는 중간 프레임을 받지 않는다. 그래서 첫·끝 프레임을 모두 tail_up(H1)으로 두고, stand 자세는 문구로만 시킨다. 한 번 생성해서 세 가지를 얻는다.

- 서 있는 구간 가운데 프레임 → **stand 정지 그림**(1598 x 1298 캔버스로 키우고 다듬는다)
- 앞부분 → **tail_up → stand** 클립
- 뒷부분 → **stand → tail_up** 클립

## Runway 설정

| 항목 | 값 |
|---|---|
| 모델 · 모드 | Seedance 2.5 Flash · Keyframe |
| First · Last Video Frame | 둘 다 [`reference_small_55pct/calico_tail_up_small_55pct.png`](../../images/calico_tail_up_right.png) |
| 길이 · 해상도 · 비율 | 4초 · 720 · 다른 55% 클립과 같은 비율 |
| 소리 | 끔 |

## 붙여 넣을 문구

```text
Locked shot, one continuous 4s take, cat facing right. First and last frames are the given tail-up keyframe; start and end in exactly that pose, scale, position and paw baseline. The cat stays on all four feet the whole time. 0-0.25s: hold. 0.25-1.25s: still fully upright, take two small in-place steps that narrow the stance into a square standing pose: all four legs straight and vertical, front paws side by side, hind paws side by side, shoulders and hips at the same height as in the first frame; the tail lowers and hangs in a relaxed curve behind the hind legs. 1.25-2.75s: hold this standing pose for one and a half seconds, legs straight, hips up, paws fixed; only slow breathing and one soft blink. 2.75-3.75s: step the paws back apart and raise the tail into the keyframe pose. 3.75-4s: hold the exact keyframe. Never sit, crouch, lie down, bend the hind legs or lower the hips or belly. No sideways travel. Keep the exact face, facial patch sides, outlines, markings, tail bands, cream-white fur and watercolor texture. Four distinct legs. Solid green #00FF00. No zoom, pan, crop, floor, shadow, props, cuts, morphing, extra limbs or sound.
```

- 길이 4초: 다른 클립과 같고, 생성 비용(토큰)이 알맞다. 12-07에 5초에서 4초로 줄였다.
- 서 있는 시간 1.5초: 멈춘 구간이 있어야 깨끗한 정지 프레임을 고르고 자를 곳을 잡기 쉽다. 4초 안에서 자세 바꾸기 시간을 지키며 남길 수 있는 가장 긴 길이다.
- 자세 바꾸기 각 1초: 제자리 걸음 두 번으로 다리를 모으고 꼬리를 내린다.
- stand의 꼬리는 내린다(느슨하게 굽은 모양). tail_up과 꼬리로도 구분된다.
- 12-07 첫 시도(v1)는 앉는 자세(sit_watch)가 나왔다. "앞발·뒷발을 몸 아래로 모은다"와 "꼬리를 내린다"를 앉기로 읽은 것으로 보인다. v2는 네 다리를 곧게 펴고 엉덩이 높이를 첫 프레임과 같게 두라고 적고, 앉기·웅크리기·눕기를 금지했다. "몸 아래"라는 말은 뺐다.

## 받은 뒤 확인

1. 1.25~2.75초에 네 발로 선 채(엉덩이가 내려가지 않음) 앞발끼리, 뒷발끼리 붙어 있고 발이 움직이지 않는지
2. 꼬리가 내려가 있고, 끝에서 다시 H1처럼 올라가는지
3. 첫·끝 프레임이 H1과 겹치는지
4. 얼굴 무늬 좌우, 흰 털 색, 무늬 위치가 바뀌지 않는지
5. 옆으로 움직이거나 확대되지 않는지

## 왼쪽 판 (왼쪽 stand 그림 뽑기용)

오른쪽 stand v3를 뽑은 방법 그대로 왼쪽 stand 그림을 만든다. 직접 다듬지 않는다. 뽑은 그림은 stand 돌기와 왼쪽 걷기 시작·멈춤 영상의 키프레임이 된다.

| 항목 | 값 |
|---|---|
| First · Last Video Frame | 둘 다 [`calico_tail_up_left.png`](../../images/calico_tail_up_left.png) |
| 나머지 설정 | 오른쪽과 같음(4초 · 720 · 소리 끔) |

```text
Locked shot, one continuous 4s take, cat facing left. First and last frames are the given tail-up keyframe; start and end in exactly that pose, scale, position and paw baseline. The cat stays on all four feet the whole time. 0-0.25s: hold. 0.25-1.25s: still fully upright, take two small in-place steps that narrow the stance into a square standing pose: all four legs straight and vertical, front paws side by side, hind paws side by side, shoulders and hips at the same height as in the first frame; the tail lowers and hangs in a relaxed curve behind the hind legs. 1.25-2.75s: hold this standing pose for one and a half seconds, legs straight, hips up, paws fixed; only slow breathing and one soft blink. 2.75-3.75s: step the paws back apart and raise the tail into the keyframe pose. 3.75-4s: hold the exact keyframe. Never sit, crouch, lie down, bend the hind legs or lower the hips or belly. No sideways travel. Keep the exact face, facial patch sides, outlines, markings, tail bands, cream-white fur and watercolor texture. Four distinct legs. Solid green #00FF00. No zoom, pan, crop, floor, shadow, props, cuts, morphing, extra limbs or sound.
```

받은 영상: [`day/stand/blink/videos/to_stand_left_v1.mov`](../../../stand/blink/videos/to_stand_left_v1.mov)(12-07에 눈 깜빡임을 뽑으려고 stand/blink로 옮김). 서 있는 구간에서 눈 뜬 프레임을 골라 1598 x 1298로 키우고 [`tools/outline_fix.py`](../../../../tools/outline_fix.py)로 테두리를 맞춘다. 그림 이름은 `day/stand/images/calico_stand_left_v1.png`(초록판 `calico_stand_left_keyframe_green_v1.png`). 얼굴이 화면 왼쪽 갈색, 오른쪽 주황인지 확인한다.
