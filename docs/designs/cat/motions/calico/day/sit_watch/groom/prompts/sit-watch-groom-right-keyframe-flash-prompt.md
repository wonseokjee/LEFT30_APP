# 삼색 고양이 앉아서 그루밍 groom (오른쪽, sit_watch → sit_watch) · Keyframe · Seedance 2.5 Flash

2026-12-10. 앞발 핥고 볼 한 번 닦기. 처음 3초로 잡았다가 사용자 "2초로 해도 될듯". 짧게 만들고 앱에서 느리게 튼다(0.6배로 정함).

- 첫·끝 프레임 둘 다 앉은 그림이라 반복 재생할 수 있다.
- 얼굴 각도 묶기, `extra teeth`, `nose distortion`을 처음부터 넣었다. 핥을 때 머리를 조금 숙이는 것만 허용.
- 핥는 동안 눈이 가늘어져도 되고, 끝에는 다 뜬다(끝 프레임이 키프레임과 맞게).
- 옛 `calico_cat_groom.png`은 정지 그림만 있어 쓰지 않는다.

## Runway 설정

| 항목 | 값 |
|---|---|
| 모델 · 모드 | Seedance 2.5 Flash · Keyframe |
| First · Last Video Frame | 둘 다 [`calico_sit_watch_right_keyframe_green_v1.png`](../../images/calico_sit_watch_right_keyframe_green_v1.png) |
| 길이 · 해상도 · 비율 | 2초 · 720 · 걷기와 같은 비율 |
| 소리 | 끔 |

## 붙여 넣을 문구 v1 (970자)

```text
One locked 2s take. Start and end in exactly the given keyframe: cat sitting upright facing right, front legs straight, tail around the paws, same scale and position. The face keeps the same three-quarter angle as the keyframe; it never turns into side profile, and the nose and muzzle keep their shape. 0-0.2s: sit still. 0.2-0.6s: lift the near forepaw to the mouth, head tipping down a little. 0.6-1.0s: lick the paw twice with a small pink tongue. 1.0-1.5s: wipe the paw once over the cheek. 1.5-1.8s: put the paw back down on the same spot, head back up. 1.8-2s: sit still. The body, hind legs and tail stay in place. Eyes may narrow while licking and are fully open at the end. Keep the face, patch sides, markings, tail bands, cream-white fur and watercolor texture. Four legs. Smooth motion on every frame. Solid green #00FF00. No standing up, lying down, turning toward the camera, extra teeth, nose distortion, zoom, pan, crop, shadow, morphing or extra limbs.
```

## 생성 기록

- 12-10 첫 생성: 첫·끝 프레임에 stand 오른쪽 v3을 잘못 넣어 서서 그루밍이 나옴. 서서 한 발 들고 핥는 동작으로 쓸 만해 [`stand_groom_right_v1.mp4`](../../../stand/groom/videos/stand_groom_right_v1.mp4)로 옮겨 남김(사용자). 앉아서 그루밍은 앉은 그림으로 다시 생성한다.
- 12-10 앉은 그림으로 다시 생성: [`sit_watch_groom_right_v1.mp4`](../videos/sit_watch_groom_right_v1.mp4)(49프레임) 확정. 앞발 들어 핥고 내림, 첫·끝이 앉은 그림. 서서 그루밍과 함께 **0.6배 재생**(처음 0.8배 → 사용자 "0.6배로").

## 받은 뒤 확인

1. 첫·끝 프레임이 앉은 그림과 겹치는지
2. 앞발 하나만 올라가고 다리가 네 개인지, 혀·이가 이상하지 않은지
3. 얼굴이 옆모습으로 돌지 않는지
4. 0.6배로 틀었을 때 속도가 자연스러운지

받은 영상은 `day/sit_watch/groom/videos/`에 넣는다. 이름은 `sit_watch_groom_right_v<번호>.mp4`로 바꾼다.
