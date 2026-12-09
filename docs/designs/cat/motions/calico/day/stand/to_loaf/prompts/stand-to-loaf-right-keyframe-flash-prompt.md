# 삼색 고양이 식빵 자세로 앉았다 일어서기 to_loaf (오른쪽, stand → loaf → stand) · Keyframe · Seedance 2.5 Flash

2026-12-09. 사용자 "처음 마지막 키프레임 둘 다 stand 하고 식빵 시간을 좀 더 길게 해서 image도 뽑고 절반으로 자르면 되니까".

- 한 편에 stand → 식빵 → stand를 넣고, 가운데 식빵으로 버티는 구간에서 **식빵 키프레임 그림을 뽑는다**. 그러면 크기·무늬·자리가 stand와 저절로 맞는다.
- 영상은 **절반으로 잘라** 앞쪽은 `stand → loaf`(식빵 자세로 바꾸기), 뒤쪽은 `loaf → stand`(일어서기)로 쓴다.
- 식빵으로 버티는 시간을 1.3초 둬서 깨끗한 프레임을 고를 여유를 둔다. 5초(처음 6초로 썼다가 사용자 "5초로 해도 될듯").
- 얼굴 각도 묶기를 처음부터 넣었다.
- `ASSET_LIST.md`상 식빵은 오른쪽만 만든다.

## Runway 설정

| 항목 | 값 |
|---|---|
| 모델 · 모드 | Seedance 2.5 Flash · Keyframe |
| First · Last Video Frame | 둘 다 [`calico_stand_right_keyframe_green_v3.png`](../../images/calico_stand_right_keyframe_green_v3.png) |
| 길이 · 해상도 · 비율 | 5초 · 720 · 걷기와 같은 비율 |
| 소리 | 끔 |

## v2 확정 · 식빵 그림 뽑기와 자르기 (12-09)

[`stand_to_loaf_right_v2.mp4`](../videos/stand_to_loaf_right_v2.mp4)(1112×834, 24fps, 121프레임) 확정. 앞발이 조금 보이지만 이 정도면 타협 가능(사용자).
- 0~8 서 있음, 9~35 앉아 식빵, **36~80 식빵(숨 쉬는 정도만 움직임)**, 81~103 일어섬, 104~120 서 있음. 첫·끝 프레임은 stand 오른쪽 v3과 같다.
- **식빵 그림:** 60프레임(식빵 구간 가운데)을 뽑아 [`calico_loaf_right_v1.png`](../../../loaf/images/calico_loaf_right_v1.png)(투명), [`calico_loaf_right_keyframe_green_v1.png`](../../../loaf/images/calico_loaf_right_keyframe_green_v1.png)(초록판)으로 만들었다. stand 그림과 같은 방법: 누끼 → 1.437배(1598/1112)로 키워 1598×1298 캔버스 위 50에 놓기 → `tools/outline_fix.py`(띠 3px). 이 방법으로 0프레임을 만들면 stand v3과 99.4% 겹친다.
- **자르기:** 60프레임을 양쪽에 넣어 이음새가 같다.
  - 0~60 → [`to_loaf_right_v1.mp4`](../videos/to_loaf_right_v1.mp4)(stand → loaf, 61프레임 2.5초)
  - 60~120 → [`loaf_to_stand_right_v1.mp4`](../../../loaf/to_stand/videos/loaf_to_stand_right_v1.mp4)(loaf → stand, 61프레임 2.5초)
- 시안: `~/.gstack/projects/wonseokjee-LEFT30_APP/designs/cat-stand-20261207/look-around.html`(오른쪽 식빵: 앉기 → 식빵 그림 1.5초 → 일어서기).

## v1 결과 (12-09) → v2

[`stand_to_loaf_right_v1.mp4`](../videos/stand_to_loaf_right_v1.mp4)(1112×834, 24fps, 121프레임). 앉고 일어서는 흐름은 맞지만, 식빵 구간에서 **앞발이 가슴 앞으로 나와 잘 보인다**(스핑크스 자세에 가까움). 진짜 식빵은 앞발이 품 안으로 들어가 안 보여야 해서 어색하다(사용자).

**식빵 자세 분석(자료 참고):**
- 엎드려 배를 바닥에 대고, 앞발·뒷발을 모두 몸 밑에 접어 넣는다. 꼬리는 몸 옆으로 감는다. 앞발만 앞으로 내밀면 스핑크스, 앞발 하나만 내밀면 식빵 반쪽으로 따로 부른다.
- 앞다리는 손목(앞발목)에서 뒤로 꺾여 발이 가슴 밑으로 말려 들어가고, 가슴 털이 그 위를 덮는다. 그래서 옆에서 보면 턱 밑에서 바닥까지 가슴이 둥근 한 면으로 보이고 발이 안 보인다.
- 몸 전체가 네모난 빵처럼 둥글고 낮다. 머리는 가슴 위에 낮게 얹혀 목이 짧아 보인다.

**v2 문구에 넣은 것:**
- 자세 이름을 `full tucked loaf`로 하고, 앞다리가 **손목에서 뒤로 꺾여 발이 가슴 밑으로 말려 들어가 가슴 털에 가려진다**고 순서대로 적었다.
- 결과 모양을 `one smooth rounded front from chin to floor, no paws visible in front`로 적었다.
- 일어설 때도 발이 가슴 밑에서 풀려 나오게 했다.
- 금지어에 `sphinx pose, forepaws stretched forward`.
- 글자 수를 맞추려고 머리 위 여백 문장을 뺐다(v1에서 귀가 잘리지 않았음).

## 붙여 넣을 문구 v2 (1084자)

```text
One locked 5s take. Start and end in exactly the given keyframe: cat standing facing right, legs together, tail lowered, same scale and position. The face keeps the same three-quarter angle as the keyframe; it never turns into side profile, and the nose and muzzle keep their shape. 0-0.2s: stand still. 0.2-1.9s: settle into a full tucked loaf: hind legs fold under the body, then both front legs bend back at the wrists and the forepaws curl under the chest, fully hidden by the chest fur. The chest makes one smooth rounded front from chin to floor, no paws visible in front. Tail wraps along the side. 1.9-3.2s: hold the loaf, still but breathing. 3.2-4.8s: rise back up in reverse, forepaws unfolding from under the chest into the standing pose. 4.8-5s: stand still. Keep the face, patch sides, markings, tail bands, cream-white fur and watercolor texture. Eyes stay open at the same size. Four legs. Smooth motion on every frame. Solid green #00FF00. No sphinx pose, forepaws stretched forward, walking steps, lying on the side, zoom, pan, crop, shadow, morphing or extra limbs.
```

<details><summary>v1 문구 (1057자)</summary>

```text
One locked 5s take. Start and end in exactly the given keyframe: cat standing facing right, legs together, tail lowered, same scale and position. The cat stays on the same spot. The face keeps the same three-quarter angle as the keyframe the whole time; it never turns into side profile, and the nose and muzzle keep their shape. 0-0.2s: stand still. 0.2-1.9s: slowly settle into a loaf: fold the hind legs under the body, lower the chest, tuck both forepaws neatly under the chest out of sight, tail curling along the side of the body. 1.9-3.2s: hold a calm, round loaf, still except gentle breathing. 3.2-4.8s: rise back up the same way in reverse, forepaws out, chest up, legs straightening into the standing pose. 4.8-5s: stand still. Ear tips stay inside with a wide margin above. Keep the face, patch sides, markings, tail bands, cream-white fur and watercolor texture. Eyes stay open at the same size. Four legs. Smooth motion on every frame. Solid green #00FF00. No walking steps, lying on the side, zoom, pan, crop, shadow, morphing or extra limbs.
```

</details>

## 받은 뒤 확인

1. 첫·끝 프레임이 stand 오른쪽 v3과 겹치는지
2. 발이 자리에서 벗어나지 않는지, 옆으로 눕지 않는지
3. 식빵 구간에서 앞발이 가슴 밑으로 숨고, 거의 움직이지 않는 깨끗한 프레임이 있는지(키프레임으로 뽑음)
4. 앉을 때와 일어설 때 다리 수가 네 개로 유지되는지

받은 영상은 `day/stand/to_loaf/videos/`에 넣는다. 이름은 `stand_to_loaf_right_v<번호>.mp4`로 바꾼다.
