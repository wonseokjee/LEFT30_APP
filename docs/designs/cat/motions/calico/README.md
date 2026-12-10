# 삼색이 동작 에셋

자료는 **동물 → 낮/밤 → 시작 자세 → 동작 → 프롬프트/영상** 순서로 찾는다. 전체 계획은 [ASSET_LIST.md](ASSET_LIST.md), 영상 공통 규칙은 [VIDEO_MOTION_RULES.md](../../VIDEO_MOTION_RULES.md)를 본다.

```text
calico/
├── day/
│   ├── tail_up/   images/ · walk/ · jump_up/ · jump_down/ · to_stand/
│   └── stand/     images/ · to_tail_up/ · turn/
├── night/
│   └── tail_up/   walk/
├── tools/         영상 처리 스크립트
└── _archive/      옛 정지 그림·영상·분석 자료
```

- 동작은 **시작 자세** 폴더에 둔다. 예를 들어 앉기는 `stand/to_sit_watch/`, 일어서기는 `sit_watch/to_stand/`이다.
- 동작 폴더에는 `prompts/`와 `videos/`를 사용한다. 받은 MOV 원본, 누끼 WebM, 영상 미리보기는 `videos/`에 둔다.
- 자세 폴더의 `images/`에는 정지 그림, 투명판, 초록 키프레임판과 짝 비교 미리보기를 둔다. 정지 그림 프롬프트는 자세 폴더의 `prompts/`에 둔다.
- 영상 하나에서 전환 클립 둘을 얻으면 원본 MOV는 앞 동작에 한 번만 두고, 뒷 동작에는 잘라 낸 클립과 원본 위치를 기록한다.
- 파일이 생기기 전에는 빈 동작 폴더를 만들지 않는다.
- 영상 이름은 `<동작>_<방향>_v<번호>.<확장자>`, 정지 그림은 `calico_<자세>_<방향>.png`를 기본으로 한다. 미확정 시안은 버전 번호를 남긴다. 받은 원래 이름은 해당 `videos/README.md`에 기록한다.

현재 [오른쪽 tail_up](day/tail_up/images/calico_tail_up_right.png)과 [왼쪽 tail_up](day/tail_up/images/calico_tail_up_left.png)은 기준 그림이다. [stand v3](day/stand/images/calico_stand_right_v3.png)는 [to_stand 영상](day/tail_up/to_stand/videos/to_stand_right_v1.mov) 64프레임에서 뽑아 1598 x 1298로 키운 그림이다. 걷기 시작·멈춤 영상의 키프레임으로 쓴다. [왼쪽 stand v1](day/stand/images/calico_stand_left_v1.png)은 왼쪽 tail_up으로 만든 [to_stand_left 영상](day/stand/blink/videos/to_stand_left_v1.mov) 45프레임에서 같은 방법으로 뽑았다. 테두리는 [`tools/outline_fix.py`](tools/outline_fix.py)로 H1 선 색에 맞췄다. (Codex가 이미지 편집으로 만든 v2는 사용자가 거절해 12-07에 지웠다.) [낮 걷기 v2](day/tail_up/walk/videos/walk_right_v2.mov)와 [위 점프 v1](day/tail_up/jump_up/videos/jump_up_right_v1.mov)은 받은 원본이고 동작 품질 검토가 남아 있다.

## 서 있다가 걷기, 걷다가 서기 (12-07 확정)

- 영상: [stand → 걷기 시작](day/stand/to_tail_up/videos/stand_to_walk_right_v1.mov)(첫 stand v3, 끝 H1), [걷기 → stand](day/tail_up/to_stand/videos/walk_to_stand_right_v1.mov)(첫 H1, 끝 stand v3). 둘 다 24fps, 같은 프레임 반복 없음.
- 잇기: `stand_to_walk` 0~91 → (걷기 반복 1~93 × n) → `walk_to_stand` 1~88 → stand 정지. 이음매에서 H1이 겹치는 프레임과 키프레임 근처에서 거의 멈추는 프레임을 뺐다. 규칙과 근거는 [VIDEO_MOTION_RULES.md](../../VIDEO_MOTION_RULES.md) 4절.
- 바닥 이동: 영상 옆 `*_speed.json`의 프레임별 이동 거리를 쓴다. 땅에 닿은 발이 미끄러지지 않는다.
- [to_stand_right_v1.mov](day/tail_up/to_stand/videos/to_stand_right_v1.mov)(tail_up → stand → tail_up)는 stand v3 그림을 뽑는 데만 썼다. 잘라 잇는 방식은 어색해서 쓰지 않는다.
- 확인한 미리보기(design-cat): `~/.gstack/projects/wonseokjee-LEFT30_APP/designs/cat-stand-20261207/index.html`. 이전 시도는 같은 폴더 `index-v1~v3.html`.

## 밤 판 = 낮 프레임 변환 (12-10 확정)

밤 동작은 영상을 새로 생성하지 않는다. 확정한 낮 누끼 프레임을 [`tools/night_frames.py`](tools/night_frames.py)로 바꾼다(사용자 "따로 영상 만들 필요는 없을 것 같은데", "이걸로 확정").
- 몸: `brightness(.4) saturate(.7) contrast(.95) sepia(.1)`. 처음 .5로 시험했다가 "좀 더 어두운 방처럼" 해서 .4.
- 눈: 홍채 둘레 고리만 밝은 아이보리로 남긴다(11-16 밤 고양이 방향: 몸은 어둡게, 눈은 밝게). 색으로 찾기(짙은 갈색 무늬 쪽 눈)와 동공부터 찾기(주황·흰 털 쪽 먼 눈)를 합친다. 처음엔 색으로만 찾아 먼 눈이 안 빛났다. 감은 눈은 빛나지 않는다.
- 테두리 초록 기운은 `outline_fix`로 먼저 뺀다(어두운 방에서 잘 보임).
- 시험 시안: `~/.gstack/projects/wonseokjee-LEFT30_APP/designs/cat-stand-20261207/night-test.html#n=1`(21개 동작, 밤 방 = 앱 `room-dark.jpg` 75% 밝기, 책상·발판은 밤 그림이 없어 낮 그림을 .42로 어둡게).
- [night/tail_up/walk](night/tail_up/walk/videos/)의 생성한 밤 걷기는 옛 시험이며 쓰지 않는다.
