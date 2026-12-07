# 삼색이 동작 폴더 정리 · cat-image 작업 넘김

2026-12-07, design-cat 세션이 씀. 사용자가 정한 구조다. 옮기는 일은 cat-image 워크트리(Codex)가 맡는다.

## 왜

`cat/calico/motions/` 아래에 md, png, mov, webm, py, html이 섞여 있다. 어느 동작의 프롬프트와 영상인지 찾기 어렵다. 사용자는 **동물 → 낮/밤 → 기본 자세 → 동작 → 프롬프트/영상** 순서로 찾고 싶어 한다.

## 목표 구조

```
docs/designs/cat/motions/calico/
├── README.md              폴더 안내(새로 씀)
├── ASSET_LIST.md          그림·동작 목록(옮김)
├── day/
│   ├── tail_up/
│   │   ├── images/        정지 그림(왼·오)과 미리보기
│   │   ├── prompts/       정지 그림을 만든 프롬프트
│   │   ├── walk/          prompts/  videos/
│   │   ├── jump_up/       prompts/  videos/
│   │   ├── jump_down/     prompts/  videos/
│   │   ├── turn/          prompts/  videos/
│   │   └── to_stand/      prompts/  videos/
│   ├── stand/
│   │   ├── images/  prompts/
│   │   └── to_tail_up/  walk/  turn/  stretch/  look_around/  to_loaf/  to_sleep/  to_sit_watch/  tail_wag/
│   ├── loaf/              images/  prompts/  to_stand/  yawn/  eyes_close/  tail_wag/
│   ├── sleep/             images/  prompts/  to_stand/  eyes_close/  tail_wag/
│   ├── sit_watch/         images/  prompts/  to_stand/  groom/  tail_wag/
│   └── peek/              images/  prompts/  blink/  appear/
├── night/                 day와 같은 구조
├── tools/                 영상 처리 스크립트
└── _archive/              지금 쓰지 않는 옛 파일
```

동작 폴더 이름과 자세 이름은 [`calico/motions/ASSET_LIST.md`](motions/calico/ASSET_LIST.md)의 표를 따른다.

## 규칙

1. **동작 폴더는 시작 자세 폴더에 둔다.** 앉기는 `stand/to_sit_watch/`, 일어서기는 `sit_watch/to_stand/`이다.
2. **동작 폴더 안에는 `prompts/`와 `videos/` 두 개만 둔다.**
   - `prompts/`: Runway 프롬프트 문서
   - `videos/`: 받은 원본 MOV, 누끼 webm, 미리보기 html·png
3. **자세 폴더의 `images/`에는 정지 그림만 둔다.** 투명판, `#00FF00` 키프레임판, 짝 비교 미리보기가 여기 들어간다. 그 그림을 만든 프롬프트는 자세 폴더의 `prompts/`에 둔다.
4. **영상 하나에서 클립 둘을 얻는 경우** 원본 MOV는 앞 동작 폴더에 한 번만 둔다. 뒷 동작 폴더에는 잘라 낸 클립과 원본 위치를 적은 한 줄만 둔다. 예: `tail_up/to_stand/` ↔ `stand/to_tail_up/`.
5. **아직 파일이 없는 폴더는 만들지 않는다.** 빈 폴더는 git에 남지 않고, 첫 파일이 생길 때 만든다. 위 구조는 자리만 정한 것이다.
6. **파일 이름은 `<동작>_<방향>_v<번호>.<확장자>`로 바꾼다.** 낮/밤과 자세는 폴더가 말해 주므로 이름에 넣지 않는다. 정지 그림만 `calico_<자세>_<방향>.png`로 쓴다. 이름에 공백을 쓰지 않는다. 받은 원래 이름은 각 `videos/README.md`에 적어 둔다.

## 옮길 목록

옛 경로는 `docs/designs/cat/motions/calico/` 기준이고, 새 경로는 `docs/designs/cat/motions/calico/` 기준이다. 표에 없는 파일이 생겼으면 위 규칙대로 두고 README에 적는다.

### 낮 tail_up

| 옛 경로 | 새 경로 |
|---|---|
| `walk_video/reference_small_55pct/calico_tail_up_small_55pct.png` | `day/tail_up/images/calico_tail_up_right.png` |
| `walk_video/reference_small_55pct/calico_tail_up_left_face_55pct.png` | `day/tail_up/images/calico_tail_up_left.png` |
| `walk_video/reference_small_55pct/preview-tail-up-pair-55pct.html` | `day/tail_up/images/preview-tail-up-pair.html` |
| `walk_video/reference_small_55pct/README.md` | 내용을 `day/tail_up/images/README.md`로 옮기고 MOV 줄은 각 동작 `videos/README.md`로 나눈다 |
| `walk_video/walk-keyframe-flash-prompt.md` | `day/tail_up/walk/prompts/walk-keyframe-flash-prompt.md` |
| `walk_video/reference_small_55pct/Seedance 2_5 Flash - walk.mov` | `day/tail_up/walk/videos/walk_right_v2.mov` |
| `walk_video/Seedance 2_5 - Animate the attached calico_cat_tail_up_png into a natural walking loop_ Preserve its.mov` | `day/tail_up/walk/videos/walk_right_v1.mov` |
| `walk_video/calico_tail_up_walk_cutout.webm`, `..._3x.webm` | `day/tail_up/walk/videos/walk_right_v1_cutout.webm`, `..._cutout_3x.webm` |
| `preview_walk_light_dark.html` | `day/tail_up/walk/videos/preview-walk-day-night.html` |
| `walk_video/jump-keyframe-flash-prompt.md` | `day/tail_up/jump_up/prompts/jump-up-keyframe-flash-prompt.md` |
| `walk_video/reference_small_55pct/Seedance 2_5 Flash - jump.mov` | `day/tail_up/jump_up/videos/jump_up_right_v1.mov` |
| `walk_video/jump-down-keyframe-flash-prompt.md` | `day/tail_up/jump_down/prompts/jump-down-keyframe-flash-prompt.md` |
| `walk_video/Seedance 2_5 Flash jump down.mov` | `day/tail_up/jump_down/videos/jump_down_right_v1.mov` |
| `walk_video/Seedance 2_5 Flash - jump down 2.mov` | `day/tail_up/jump_down/videos/jump_down_right_v2.mov` |
| `walk_video/Seedance 2_5 Flash - jump down 3.mov` | `day/tail_up/jump_down/videos/jump_down_right_v3.mov` |
| `walk_video/turn-right-to-left-keyframe-flash-prompt.md` | `day/tail_up/turn/prompts/turn-right-to-left-keyframe-flash-prompt.md` |
| `walk_video/stand-keyframe-flash-prompt.md` | `day/tail_up/to_stand/prompts/to-stand-keyframe-flash-prompt.md` |

### 낮 stand

| 옛 경로 | 새 경로 |
|---|---|
| `walk_video/reference_small_55pct/calico_stand_right_day_v2.png` | `day/stand/images/calico_stand_right.png` |
| `walk_video/reference_small_55pct/calico_stand_right_day_keyframe_green_v2.png` | `day/stand/images/calico_stand_right_keyframe_green.png` |
| `walk_video/reference_small_55pct/calico_stand_right_day_v2_prompt.md` | `day/stand/prompts/calico_stand_right_v2_prompt.md` |

stand 그림은 아직 초안이다. 확정 전이라면 이름에 `_v2`를 남겨도 된다.

### 밤

| 옛 경로 | 새 경로 |
|---|---|
| `darkMode/Seedance 2_5 Flash - Animate the attached calico_cat_tail_up_png into a natural walking loop_ Preser.mov` | `night/tail_up/walk/videos/walk_right_v1.mov` |
| `darkMode/calico_tail_up_walk_dark_cutout.webm`, `..._3x.webm` | `night/tail_up/walk/videos/walk_right_v1_cutout.webm`, `..._cutout_3x.webm` |
| `darkMode/preview_calico_tail_up_walk_dark_70dp_light_dark.png`, `darkMode/preview_cutout.html` | `night/tail_up/walk/videos/` |
| `darkMode/README.md` | `night/tail_up/walk/videos/README.md` |

### 공통, 도구, 보관

| 옛 경로 | 새 경로 |
|---|---|
| `ASSET_LIST.md` | `ASSET_LIST.md` |
| `walk_video/build_cutout.py` | `tools/build_cutout.py` |
| `README.md` (sit_to_yawn, walk_v21~v29 설명. 그 폴더들은 이미 없다) | `_archive/old-motions-README.md`. 새 `README.md`를 쓴다 |
| `walk_video/README.md`, `walk_video/HANDOFF.md` | `_archive/walk_video/`. 지금도 맞는 내용만 새 README와 각 동작 `videos/README.md`로 옮긴다 |
| `walk_video/turn-left-image-gen-runway-prompt.md` | `_archive/walk_video/` (왼쪽 그림을 사용자가 직접 고쳐 확정해서 더 쓰지 않음) |
| `walk_video/preview-tail-up-left-v1.html`, `.png` | `_archive/walk_video/` |
| `calico_cat_*.png` 11장(옛 정지 그림) | `_archive/old_stills/` (지우지 않는다) |
| `walk_video_legacy/` 전체 | `_archive/walk_video_legacy/` |
| `walk_reference_analysis/` 전체 | `_archive/walk_reference_analysis/` |

다 옮긴 뒤 빈 `cat/calico/` 폴더를 지운다.

### 옮기지 않는 것

`cat/` 바로 아래 파일은 이번 범위가 아니다. 여러 고양이가 같이 쓰거나 원본이다.
- `calico_cat_tail_up.png`, `calico_cat_tail_up_dark_v3.png`, `calico_cat_tail_up_left_v1.png`, `calico_walk_video.mp4`
- `chroma_cutout.py`, `VIDEO_MOTION_RULES.md`, `VIDEO_CHROMA_KEY_WORKFLOW.md`, `*-regeneration-guide.md`

## 고칠 링크

옮긴 파일 안의 상대 링크와, 옛 경로를 가리키는 다른 파일을 모두 고친다. 12-07에 옛 경로를 쓰는 파일은 아래와 같다.

- `calico/motions/` 안의 md·html·py 전부(`ASSET_LIST.md`, 각 README, HANDOFF, 프롬프트 문서, `walk_video_legacy/prepare_small_references.py`, `preview_cutout.html`)
- `cat/calico-cat-regeneration-guide.md`
- `cat/VIDEO_MOTION_RULES.md`
- `room/preview-calico-walk-and-shelf-jump.html`
- 프롬프트 문서 안의 `../../../VIDEO_MOTION_RULES.md`, `../../../../calico_cat_tail_up.png` 같은 위로 올라가는 링크는 깊이가 바뀐다

다른 브랜치의 `docs/designs/left30-visual.md`(refactor/architecture)도 옛 경로를 쓴다(옛 정지 그림 표, 걷기 프롬프트 경로). 그 문서는 design-cat 세션이 고친다. 옮긴 뒤 새 경로를 알려 주면 된다.

## git

- 지금 git에 올라간 파일은 `ASSET_LIST.md`, `reference_small_55pct/README.md`, `walk_video/stand-keyframe-flash-prompt.md`, tail_up 그림 두 장, 이 문서다. 이 파일들은 `git mv`로 옮긴다. 나머지는 git에 없으니 그냥 옮긴다.
- 커밋 범위와 MOV(약 7MB씩)를 git에 넣을지는 사용자에게 묻는다. 커밋 메시지는 `[Chore]` 접두어와 한국어 요약으로 쓴다.

## 함께 확인할 것

- `day/tail_up/to_stand/prompts/to-stand-keyframe-flash-prompt.md`는 첫·끝 프레임을 모두 tail_up으로 두고 stand를 문구로만 시키는 방식이다. v1은 앉는 자세가 나왔고, v2 문구는 아직 생성하지 않았다. 그 사이 stand 그림(`calico_stand_right_day_v2.png`)이 따로 만들어졌다. 이 그림을 확정하면 to_stand는 "첫 프레임 tail_up, 끝 프레임 stand" 방식으로 바꾸는 편이 낫다. 어느 쪽으로 갈지 사용자에게 묻는다.
- `turn-right-to-left-keyframe-flash-prompt.md`는 아직 "왼쪽 그림 대기 중"이라고 적혀 있다. 왼쪽 그림은 확정됐으니 Last Frame을 `day/tail_up/images/calico_tail_up_left.png`로 고친다.

## 끝나면

새 `README.md`에 폴더 트리와 위 규칙 6개를 적는다. 옮긴 결과(옮긴 파일 수, 바꾼 이름, 고친 링크 파일)를 사용자에게 알린다.
