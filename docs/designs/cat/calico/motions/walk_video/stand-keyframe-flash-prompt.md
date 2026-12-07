# 삼색 고양이 stand 자세 · Keyframe · Seedance 2.5 Flash

2026-12-07. 목록: [`../ASSET_LIST.md`](../ASSET_LIST.md). 공통 규칙: [`../../../VIDEO_MOTION_RULES.md`](../../../VIDEO_MOTION_RULES.md).

Keyframe 모드는 중간 프레임을 받지 않는다. 그래서 첫·끝 프레임을 모두 tail_up(H1)으로 두고, stand 자세는 문구로만 시킨다. 한 번 생성해서 세 가지를 얻는다.

- 서 있는 구간 가운데 프레임 → **stand 정지 그림**(1598 x 1298 캔버스로 키우고 다듬는다)
- 앞부분 → **tail_up → stand** 클립
- 뒷부분 → **stand → tail_up** 클립

## Runway 설정

| 항목 | 값 |
|---|---|
| 모델 · 모드 | Seedance 2.5 Flash · Keyframe |
| First · Last Video Frame | 둘 다 [`reference_small_55pct/calico_tail_up_small_55pct.png`](reference_small_55pct/calico_tail_up_small_55pct.png) |
| 길이 · 해상도 · 비율 | 5초 · 720 · 다른 55% 클립과 같은 비율. 5초가 없으면 4초로 하고 서 있는 구간을 1.5초로 줄인다 |
| 소리 | 끔 |

## 붙여 넣을 문구

```text
Locked shot, one continuous 5s take, cat facing right. First and last frames are the given tail-up keyframe; start and end in exactly that pose, scale, position and paw baseline. The cat stays on all four feet the whole time. 0-0.3s: hold. 0.3-1.5s: still fully upright, take two small in-place steps that narrow the stance into a square standing pose: all four legs straight and vertical, front paws side by side, hind paws side by side, shoulders and hips at the same height as in the first frame; the tail lowers and hangs in a relaxed curve behind the hind legs. 1.5-3.5s: hold this standing pose for two full seconds, legs straight, hips up, paws fixed; only slow breathing and one soft blink. 3.5-4.7s: step the paws back apart and raise the tail into the keyframe pose. 4.7-5s: hold the exact keyframe. Never sit, crouch, lie down, bend the hind legs or lower the hips or belly. No sideways travel. Keep the exact face, facial patch sides, outlines, markings, tail bands, cream-white fur and watercolor texture. Four distinct legs. Solid green #00FF00. No zoom, pan, crop, floor, shadow, props, cuts, morphing, extra limbs or sound.
```

- 서 있는 시간 2초: 멈춘 구간이 길어야 깨끗한 정지 프레임을 고르고 자를 곳을 잡기 쉽다.
- 자세 바꾸기 각 1.2초: 제자리 걸음 두 번으로 다리를 모으고 꼬리를 내린다.
- stand의 꼬리는 내린다(느슨하게 굽은 모양). tail_up과 꼬리로도 구분된다.
- 12-07 첫 시도(v1)는 앉는 자세(sit_watch)가 나왔다. "앞발·뒷발을 몸 아래로 모은다"와 "꼬리를 내린다"를 앉기로 읽은 것으로 보인다. v2는 네 다리를 곧게 펴고 엉덩이 높이를 첫 프레임과 같게 두라고 적고, 앉기·웅크리기·눕기를 금지했다. "몸 아래"라는 말은 뺐다.

## 받은 뒤 확인

1. 1.5~3.5초에 네 발로 선 채(엉덩이가 내려가지 않음) 앞발끼리, 뒷발끼리 붙어 있고 발이 움직이지 않는지
2. 꼬리가 내려가 있고, 끝에서 다시 H1처럼 올라가는지
3. 첫·끝 프레임이 H1과 겹치는지
4. 얼굴 무늬 좌우, 흰 털 색, 무늬 위치가 바뀌지 않는지
5. 옆으로 움직이거나 확대되지 않는지

## 왼쪽 판

오른쪽 판이 확정된 뒤 같은 문구로 만든다. 첫·끝 프레임은 [`reference_small_55pct/calico_tail_up_left_face_55pct.png`](reference_small_55pct/calico_tail_up_left_face_55pct.png)로 바꾸고, 문구의 `facing right`를 `facing left`로 바꾼다.
