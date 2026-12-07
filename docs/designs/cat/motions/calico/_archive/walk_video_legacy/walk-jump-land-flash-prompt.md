# Calico walk → jump → land · Seedance 2.5 Flash

## 목표와 이전 결과

한 영상 안에서 **걷기 → 뒷다리로 도약 → 앞으로 길게 뻗은 공중 자세 → 착지 → 안정된 tail-up 자세**를 완성한다. 영상은 고양이의 자세와 발 접점을 만들고, 실제 화면상의 출발점·도착점·포물선은 앱에서 자리마다 제어한다.
기존 `Seedance 2_5 Flash - jump.mov`는 착지를 지시하지 않았고, 후반에 고양이가 화면 위·오른쪽으로 잘린다. 새 `Seedance 2_5 Flash - long jump.mov`도 약 2–2.5초에 꼬리·귀·앞발이 화면 밖으로 잘렸다. **잘린 원본은 누끼나 WebM 변환으로 복원할 수 없으므로 두 영상 모두 제작용으로 사용하지 않는다.** 새 생성의 동작 참조에도 사용하지 않는다.

## 홈 화면의 실제 점프 높이와 방향

기준은 앱 `roomLayout.ts`의 393dp 폭 배치다. 아래 y는 **홈 영역 상단부터 발 접점까지**의 값이며, 홈 영역 높이 651dp를 예시로 계산했다. 화면이 달라지면 y값은 바뀌지만 발판 간 간격은 화면 폭에 비례한다. 수평선 기준 각도는 두 자리의 발 접점 사이 기울기이고, 고양이 몸의 순간 기울기와 같을 필요는 없다.

| 자리 | 발 접점 y | 바닥선보다 높은 정도 |
|---|---:|---:|
| 바닥선 | 약 410 | 0 |
| 책상/타이머 숫자 | 약 301 | 약 109 |
| 낮은 발판(왼쪽) | 약 179 | 약 231 |
| 높은 발판(오른쪽) | 약 129 | 약 281 |
| 시간 위 라벨 | 약 207 | 약 203 |

| 앱에서 허용한 이동 | 가로·세로 차이(393dp 기준) | 두 접점 사이 각도 |
|---|---|---:|
| 책상 → 낮은 발판 | 왼쪽 약 49, 위 약 122 | 위로 약 68° |
| 라벨 → 높은 발판 | 왼쪽 약 37, 위 약 78 | 위로 약 64° |
| 낮은 → 높은 발판 | 오른쪽 약 211, 위 50 | 위로 약 13° |
| 높은 발판 → 라벨 | 오른쪽 약 37, **아래 약 78** | 아래로 약 64° |
| 낮은 발판 → 라벨 | 오른쪽 약 249, **아래 약 28** | 아래로 약 6° |

바닥은 발판·라벨과 높이가 모두 다르지만, 현재 앱의 `CAT_PATHS`에는 **바닥에서 바로 뛰는 경로가 없다**. 책상에서 낮은 발판을 거쳐 이동한다. 높은 발판은 작은 홈 화면에서 생략될 수 있다. 라벨은 글자 위에 고양이 발을 맞추는 앱 내 자리다. 생성 영상에 글자나 발판을 그려 넣지 않는다.

### 점프 영상 묶음

| 영상 | 공유할 경로 | 공통 동작 |
|---|---|---|
| **A · 가파른 상승** | 책상 → 낮은 발판(약 68°), 라벨 → 높은 발판(약 64°) | 낮은 자세에서 강하게 위로 차고 앞발을 높은 곳으로 뻗는다. 가로 이동량과 높이는 앱에서 각각 지정한다. |
| **B · 긴 가로 도약** | 낮은 발판 ↔ 높은 발판(약 13°), 낮은 발판 ↔ 라벨(약 6°) | 몸을 앞으로 길게 뻗어 건너뛴다. 왼쪽 이동에는 영상을 좌우 반전하고, 작은 높이 차는 앱 경로로 처리한다. |
| **C · 가파른 하강** | 낮은 발판 → 책상, 높은 발판 → 라벨 | 위 두 상승 경로의 역방향. 앞발을 아래로 내밀고 뒷발로 착지를 잇는 별도 동작이 필요하면 제작한다. A 영상을 시간 역재생하지 않는다. |

먼저 A와 B를 제작·실제 화면 크기로 확인한다. C는 하강 경로를 붙일 때 별도로 판단한다. **아래 영어 프롬프트는 B용**이다. A는 위쪽을 향한 추진·앞발 뻗기·높은 곳 착지에 맞춰 별도 프롬프트를 작성한다. 68°·13° 등은 두 발 접점 사이 직선 기울기이며 포물선의 정점이나 고양이 몸의 고정 각도가 아니다. 영상 안에 화면 이동을 구워 넣지 않고 앱이 경로·최고점·착지 높이를 지정한다.

## 생성 전 입력과 설정

| 역할 | 파일 | 용도 |
|---|---|---|
| `@Video 1` | [`reference_small_35pct/calico_walk_small_35pct.mp4`](reference_small_35pct/calico_walk_small_35pct.mp4) | 기존 고양이의 자연스러운 걸음과 움직이는 외형. 흰 도입 2프레임을 뺀 투명 보행본을 35%로 줄여 녹색 배경에 합성했다. |
| `@Image 1` | [`reference_small_35pct/calico_tail_up_small_35pct.png`](reference_small_35pct/calico_tail_up_small_35pct.png) | 승인된 얼굴·무늬·비율·수채화 선의 기준을 작은 구도로 배치한 참조본. |
| `@Image 2` | [`reference_small_35pct/calico_jump_up_small_35pct.png`](reference_small_35pct/calico_jump_up_small_35pct.png) | 공중에서 뻗은 팔다리와 꼬리만 참조. B 영상에서는 이미지의 가파른 상승 각도·캔버스·배경을 복사하지 않는다. |

- **Seedance 2.5 Flash / Reference 모드 / 4초 / Audio 끄기 / MOV 다운로드.**
- 입력용 영상에서는 처음 2프레임의 흰 배경을 잘라낸 복사본을 사용한다. 원본은 보존한다.
- **필수: 위 표의 준비된 참조본을 그대로 업로드한다.** 원본 걷기 영상의 고양이가 화면 너비의 약 94%를 차지해 55% 축소만으로는 점프 여백이 부족하다. 준비된 복사본은 같은 1598×1298 녹색 캔버스에 고양이를 원본의 **35%** 크기로 배치했다. 축소를 다시 적용하지 않는다. 걷는 자세에서 고양이 전체가 화면 너비의 약 33%, 최대 도약 자세에서도 60% 이내가 목표다. 몸을 가로세로로 늘이지 않고, 꼬리·귀·수염·발 모두 사방에 여백을 남긴다. 원본 파일은 보존한다.
- 출력 비율을 선택할 수 있다면 긴 가로 도약에 맞게 넓은 화면을 사용한다. **고양이 전체가 프레임에 들어오는 것이 화면 속 크기보다 우선**이다.
- 화면 안에서 고양이가 크게 이동할 필요는 없다. 앱에서 캐릭터의 화면 이동은 별도로 제어할 수 있으므로, 영상에서는 강한 추진, 앞으로 뻗는 공중 자세, 착지와 발 접점이 분명해야 한다. 영상의 착지는 출발과 같은 내부 기준선에 두어 앱이 도착 자리의 높이에 맞춰 옮길 수 있게 한다.

## B · 긴 가로 도약: Runway에 붙여 넣을 영어 프롬프트

입력 프롬프트는 **공백과 문장부호를 포함해 900자 이내**로 유지한다. 아래 문구는 그대로 복사해 붙여 넣는다.

```text
Wide locked shot, one continuous 4s take, cat facing right. Match the small centered cat in @Video 1; keep its scale fixed. Standing width about 33% of frame; fully stretched jump within central 60%. Keep tail, ears, whiskers and all paws inside the frame with wide margins. If needed, make the cat smaller. Never crop, zoom or pan.

Use @Video 1 for gait, @Image 1 for exact face, markings and watercolor style, @Image 2 only for extended airborne limbs, not its steep angle. 0-1s: two steps; 1-1.4s: crouch; 1.4-2.2s: push off with hind legs into a long, shallow leap, torso nearly horizontal, forepaws forward; 2.2-2.8s: prepare to land; 2.8-3.3s: front then hind paws land on the original baseline; 3.3-4s: settle tail-up.

Minimal screen travel. Four distinct legs and paws. Solid green #00FF00. No floor, shadow, props, cuts, morphing, extra limbs or sound.
```

타임코드는 **동작 순서와 대략적인 비율**을 전달하기 위한 것이다. 생성 모델이 프레임 단위로 정확히 지키는 값은 아니다.

## 결과 확인 기준

1. 4초 안에 착지가 끝나고, 마지막에 네 발이 같은 바닥 기준선으로 돌아온다.
2. **출력 영상의 모든 프레임에서** 고양이 크기가 일정하고, 걷는 자세는 화면 너비 약 33%, 가장 길게 뻗은 점프 자세는 화면 너비 60% 이내다. 꼬리·귀·수염·앞발·뒷발 중 하나라도 잘리거나 경계에 닿으면 제작용으로 불합격이다. 점프 순간 확대·카메라 이동도 불합격이다.
   B 영상에서는 몸통이 거의 수평으로 길게 뻗고, `jump_up` 참조 이미지처럼 가파르게 솟지 않는다.
3. 걷기·도약·착지 중 무늬, 얼굴, 다리 연결이 바뀌지 않는다. 점프 그림으로 갑자기 바뀌는 장면이 없다.
4. 모든 프레임의 배경이 누끼 가능한 녹색이고 흰색 도입·그라데이션·바닥 그림자가 없다.
5. 통과한 결과만 [`../../../VIDEO_CHROMA_KEY_WORKFLOW.md`](../../../../VIDEO_CHROMA_KEY_WORKFLOW.md)에 따라 누끼·WebM으로 처리한다.

Runway 공식 안내: [Seedance 2.5 생성 모드](https://help.runwayml.com/hc/en-us/articles/53542207042323-Creating-with-Seedance-2-5), [Seedance 2.5 Flash 입력과 영상 참조](https://docs.byteplus.com/en/docs/modelark/seedance-2-5-prompt-guide).
