# 삼색이 그림·동작 목록

만들어야 할 정지 그림과 동작 영상 목록이다(12-07). 키프레임 그림은 55% 캔버스(1598 x 1298, `#00FF00` 바탕)로 맞춘다. 기준은 [오른쪽 tail_up](day/tail_up/images/calico_tail_up_right.png)이다.

## 공통 규칙

- **낮과 밤:** 정지 그림과 동작 영상 모두 낮 판과 밤 판을 따로 만든다. **12-10: 밤 판은 새로 생성하지 않고 낮 프레임을 [`tools/night_frames.py`](tools/night_frames.py)로 변환한다(몸 어둡게, 눈 고리만 밝게, [README](README.md) 밤 판 절).** 그래서 아래 표의 "밤 없음"은 따로 만들 일이 아니다.
- **왼쪽 판:** 단순 좌우 반전으로 만들지 않는다. 반전하면 얼굴 무늬 색이 뒤바뀐다(어느 쪽을 보든 고양이 자신의 오른쪽 얼굴이 갈색, 왼쪽 얼굴이 주황이어야 한다). 왼쪽 정지 그림을 먼저 만들고, 왼쪽 영상은 그 그림을 키프레임으로 써서 따로 생성한다. 왼쪽 tail_up 그림이 첫 예다: [calico_tail_up_left.png](day/tail_up/images/calico_tail_up_left.png).
- **동작은 자세에서 시작해 자세로 끝난다.** 아래 표의 "시작"과 "끝" 열이 그 자세다.
- **생성 순서:** 꼬리 흔들기 동작(표에 "가장 나중"이라고 적은 줄)은 다른 동작을 모두 만든 뒤 가장 나중에 생성한다.

## 1. 정지 그림 (자세)

| 자세 | 모습 | 방향 | 장수(낮+밤) | 지금 있는 것 |
|---|---|---|---|---|
| tail_up | 다리 벌리고 꼬리 들고 섬 | 왼, 오 | 4 | 낮 오른쪽(H1)과 낮 왼쪽 완료. 밤 없음 |
| stand | 다리 붙이고 서고 꼬리는 내림 | 왼, 오 | 4 | 낮 오른쪽 [v3](day/stand/images/calico_stand_right_v3.png): [to_stand 영상](day/tail_up/to_stand/videos/to_stand_right_v1.mov) 64프레임에서 뽑음. 낮 왼쪽 [v1](day/stand/images/calico_stand_left_v1.png): [to_stand_left 영상](day/stand/blink/videos/to_stand_left_v1.mov) 45프레임(눈 깜빡이기 전, 깜빡인 뒤는 눈이 작아짐)에서 뽑음. 꼬리는 오른쪽보다 높게 휘었지만 괜찮음. 12-07 확정 |
| loaf | 식빵 굽는 자세 | 오 | 2 | 낮 오른쪽 [v1](day/loaf/images/calico_loaf_right_v1.png): [stand → 식빵 → stand 영상 v2](day/stand/to_loaf/videos/stand_to_loaf_right_v2.mp4) 60프레임에서 뽑음(12-09, 앞발 조금 보임, 타협). 밤 없음 |
| sleep | 누운 자세 | 오, 왼 | 2 | 두 가지(사용자): 오른쪽 몸 말기, 왼쪽 길게 뻗기. 낮 오른쪽 몸 말기 [v1](day/sleep/images/calico_sleep_curl_right_v1.png): [stand → 잠 → stand 영상 v1](day/stand/to_sleep/videos/stand_to_sleep_curl_right_v1.mp4) 46프레임에서 뽑음(12-10). 낮 왼쪽 길게 뻗기 [v1](day/sleep/images/calico_sleep_stretch_left_v1.png): [stand → 잠 → stand 영상 v1](day/stand/to_sleep/videos/stand_to_sleep_stretch_left_v1.mp4) 50프레임에서 뽑음(12-10, 완전히 옆으로 눕진 않음, 사용자 타협). 밤 없음 |
| sit_watch | 발 모으고 앉음 | 오 | 2 | 낮 오른쪽 [v1](day/sit_watch/images/calico_sit_watch_right_v1.png): [stand → 앉기 → stand 영상 v2](day/stand/to_sit/videos/stand_to_sit_right_v2.mp4) 50프레임에서 뽑음(12-10). 밤 없음 |
| peek | 옆 화면을 살짝 봄 | 왼, 오 | 4 | 낮 오른쪽 [v2](day/peek/images/calico_peek_right_v2.png): 화면 왼쪽 끝에서 얼굴·앞다리 하나, 사용자 쪽 봄. [나오기 영상](day/peek/videos/peek_appear_right_v1.mp4) 30프레임에서 뽑음(12-10). v1은 [2초 테스트 v2](day/peek/videos/peek_right_test_v2.mp4) 44프레임. 낮 왼쪽 [v1](day/peek/images/calico_peek_left_v1.png): 화면 오른쪽 끝에서, 몸 낮추고 앞발 뻗음. [테스트](day/peek/videos/peek_left_test_v1.mp4) 46프레임, [프롬프트](day/peek/prompts/peek-left-keyframe-flash-prompt.md), [프롬프트](day/peek/prompts/peek-right-keyframe-flash-prompt.md). 옛 `calico_cat_peek.png`(얼굴·앞발 걸치기)는 참고만 |

정지 그림은 모두 **18장**이다.

## 2. 동작 영상

| 시작 | 동작 | 방향 | 개수 | 끝 | 지금 있는 것 |
|---|---|---|---|---|---|
| tail_up | 걷기 | 왼, 오 | 2 | tail_up | 낮·밤 오른쪽 영상. 낮 왼쪽 [v1](day/tail_up/walk/videos/walk_left_v1.mov) 일단 씀(12-07, 2프레임에 한 번 움직임. 테스트하다 어색하면 다시 만듦), [프롬프트](day/tail_up/walk/prompts/walk-left-keyframe-flash-prompt.md) |
| tail_up | 위 점프 | 왼, 오 | 2 | tail_up | 낮 오른쪽 영상, 배치·속도 시안 확정(58°) |
| tail_up | 아래 점프 | 왼, 오 | 2 | tail_up | 낮 영상 3개, 시안 확정(25°/55°, 시작 45프레임) |
| tail_up | 걷다 멈춰 stand | 왼, 오 | 2 | stand | 낮 오른쪽 [v1](day/tail_up/to_stand/videos/walk_to_stand_right_v1.mov) 확정(12-07), [프롬프트](day/tail_up/to_stand/prompts/walk-to-stand-keyframe-flash-prompt.md). 낮 왼쪽 [v1](day/tail_up/to_stand/videos/walk_to_stand_left_v1.mov) 받음(12-07), [프롬프트](day/tail_up/to_stand/prompts/walk-to-stand-left-keyframe-flash-prompt.md) |
| stand | 걷기 시작해 tail_up | 왼, 오 | 2 | tail_up | 낮 오른쪽 [v1](day/stand/to_tail_up/videos/stand_to_walk_right_v1.mov) 확정(12-07), [프롬프트](day/stand/to_tail_up/prompts/stand-to-walk-keyframe-flash-prompt.md). 낮 왼쪽 [v3](day/stand/to_tail_up/videos/stand_to_walk_left_v3.mov) 확정(12-07), [프롬프트](day/stand/to_tail_up/prompts/stand-to-walk-left-keyframe-flash-prompt.md) |
| stand | 돌기(오→왼, 왼→오) | 왼, 오 | 2 | 반대쪽 stand | 낮 오→왼 [v2](day/stand/turn/videos/turn_right_to_left_v2.mov) 확정(12-07), [프롬프트](day/stand/turn/prompts/stand-turn-right-to-left-keyframe-flash-prompt.md). 왼→오 [v1](day/stand/turn/videos/turn_left_to_right_v1.mov) 확정(12-07), [프롬프트](day/stand/turn/prompts/stand-turn-left-to-right-keyframe-flash-prompt.md). 오→왼은 느긋하게, 왼→오는 조금 빠르게 돈다. 똑같으면 더 어색해서 그대로 둔다 |
| stand | 걷기 | 왼, 오 | 2 | stand | 12-07 바닥에서 짧게 오가는 단위로 씀(걷기 시작·멈춤을 잘라 이으면 이음새가 튐). 꼬리는 걷는 동안 올림. 낮 왼쪽 [v1](day/stand/walk/videos/stand_walk_left_v1.mov) 확정(12-07, 0.8배 재생, 짧게·전체·쭉 걷기 세 길이로 씀). [오른쪽 프롬프트](day/stand/walk/prompts/stand-walk-right-keyframe-flash-prompt.md), [왼쪽 프롬프트](day/stand/walk/prompts/stand-walk-left-keyframe-flash-prompt.md) |
| stand | 스트레칭 stretch | 왼, 오 | 2 | stand | 옛 `calico_cat_stretch.png` 정지 그림만. 12-09 낮 왼쪽 [v1](day/stand/stretch/videos/stand_stretch_left_v1.mp4) 확정(3초, 앞으로 엎드려 기지개, 뒷발은 붙임, 0.8배 재생), [프롬프트](day/stand/stretch/prompts/stand-stretch-left-keyframe-flash-prompt.md). 오른쪽 [v1](day/stand/stretch/videos/stand_stretch_right_v1.mp4) 확정(엎드리며 눈 감기, 0.8배 재생), [프롬프트](day/stand/stretch/prompts/stand-stretch-right-keyframe-flash-prompt.md) |
| stand | 두리번 look_around | 왼, 오 | 2 | stand | 12-09 낮 왼쪽 [v1](day/stand/look_around/videos/stand_look_around_left_v1.mp4) 확정(12-09, 위 보기 → 어깨 너머 뒤 보기, 발은 붙임. 멈춘 18~49·60~83만 2.5배로 한 번 약 2.6초), [프롬프트](day/stand/look_around/prompts/stand-look-around-left-keyframe-flash-prompt.md). 왼쪽 2초 변형 [tilt v1](day/stand/look_around/videos/stand_look_around_left_tilt_v1.mp4) 받음(12-09, 오른쪽 B 프롬프트를 왼쪽 키프레임으로 생성, 화면 쪽 보고 돌아옴). 오른쪽은 다른 동작을 2초 두 편으로(공기 냄새 맡기 air, 하품 yawn. 왼쪽과 다른 동작으로. 바닥 냄새 맡기는 영상이 이상해 버림). air [v1](day/stand/look_around/videos/stand_look_around_right_air_v1.mp4) 확정(12-09, 얼굴 각도를 키프레임대로 묶음), yawn [v1](day/stand/look_around/videos/stand_look_around_right_yawn_v1.mp4) 확정(12-09, 0.7배 재생), [프롬프트](day/stand/look_around/prompts/stand-look-around-right-keyframe-flash-prompt.md). 멈춤 구간에 넣을 동작 |
| stand | 서서 위로 뛰기 (stand → stand) | 왼, 오 | 2 | stand | 12-07 추가. 발판 위에서 서고 돌 공간이 모자라 선 자리에서 뛰게 함. 낮 오른쪽 [v2](day/stand/jump_up/videos/stand_jump_up_right_v2.mov) 확정(12-07), [프롬프트](day/stand/jump_up/prompts/stand-jump-up-keyframe-flash-prompt.md), 왼쪽 [프롬프트](day/stand/jump_up/prompts/stand-jump-up-left-keyframe-flash-prompt.md) |
| stand | 제자리 위로 뛰기 jump_vertical (stand → stand) | 왼 | 1 | stand | 12-09 추가(사용자). 등을 보이게 돌아 위로 폴짝 뛰고 다시 돌아 섬. 옆으로 뛰는 jump_up과 이름을 나눔. 낮 왼쪽 [v2](day/stand/jump_vertical/videos/stand_jump_vertical_left_v2.mp4) 확정(12-09, 바닥 → 책상: 63~75 자르고 뒷발 끌어올리기, 구간 빠르기 1·2·2.5·1.3배), [프롬프트](day/stand/jump_vertical/prompts/stand-jump-vertical-left-keyframe-flash-prompt.md) |
| stand | 서서 아래로 뛰어내리기 (stand → stand) | 왼, 오 | 2 | stand | 12-07 추가. 낮 오른쪽 [v2](day/stand/jump_down/videos/stand_jump_down_right_v2.mov) 확정(12-07), 왼쪽 [v2](day/stand/jump_down/videos/stand_jump_down_left_v2.mov) 확정(12-07, 배치 꼭대기 x 240·높이 20). 책상 → 바닥에도 왼쪽 v2를 씀(12-09, 가로 0.35배, 모자란 높이는 더 떨어뜨림), [프롬프트](day/stand/jump_down/prompts/stand-jump-down-keyframe-flash-prompt.md), 왼쪽 [프롬프트](day/stand/jump_down/prompts/stand-jump-down-left-keyframe-flash-prompt.md) |
| stand | 서서 그루밍 groom | 오 | 1 | stand | 12-10 낮 오른쪽 [v1](day/stand/groom/videos/stand_groom_right_v1.mp4) 확정(2초, 한 발 들고 핥기, 0.6배 재생). 앉아서 그루밍 문구에 stand 키프레임을 잘못 넣어 생긴 것을 남김(사용자). 볼 닦기는 잘 안 보임 |
| stand | 눈 깜빡임 | 왼, 오 | 2 | stand | 낮 왼쪽 [v1](day/stand/blink/videos/blink_left_v1.mov): [to_stand_left 영상](day/stand/blink/videos/to_stand_left_v1.mov) 45~62프레임을 잘라 냄(12-07). 보류: 이어 보기는 했지만 쓸지 아직 안 정함 |
| stand | 꼬리 흔들기 (가장 나중) | 왼, 오 | 2 | stand | 없음 |
| stand | 식빵 자세로 바꾸기 | 오 | 1 | loaf | 낮 오른쪽 [v1](day/stand/to_loaf/videos/to_loaf_right_v1.mp4) 확정(12-09): stand → 식빵 → stand 한 편(5초, v2)의 0~60을 자름, [프롬프트](day/stand/to_loaf/prompts/stand-to-loaf-right-keyframe-flash-prompt.md) |
| stand | 눕기 | 오, 왼 | 2 | sleep | 낮 오른쪽 몸 말기 [v1](day/stand/to_sleep/videos/to_sleep_curl_right_v1.mp4) 확정(12-10): stand → 잠 → stand 한 편(4초)의 0~46을 자름, 0.8배 재생, [프롬프트](day/stand/to_sleep/prompts/stand-to-sleep-keyframe-flash-prompt.md). 낮 왼쪽 길게 뻗기 [v1](day/stand/to_sleep/videos/to_sleep_stretch_left_v1.mp4) 확정(12-10): stand → 잠 → stand 한 편(4초)의 0~50을 자름, 0.9배 재생 |
| stand | 앉기 | 오 | 1 | sit_watch | 낮 오른쪽 [v1](day/stand/to_sit/videos/to_sit_right_v1.mp4) 확정(12-10): stand → 앉기 → stand 한 편(4초, v2)의 0~50을 자름, [프롬프트](day/stand/to_sit/prompts/stand-to-sit-right-keyframe-flash-prompt.md) |
| loaf | 일어서기 | 오 | 1 | stand | 낮 오른쪽 [v1](day/loaf/to_stand/videos/loaf_to_stand_right_v1.mp4) 확정(12-09): 같은 영상의 60~120을 자름 |
| loaf | 하품 | 오 | 1 | loaf | 옛 `calico_cat_yawn.png` 정지 그림만. 12-09 낮 오른쪽 [v1](day/loaf/yawn/videos/loaf_yawn_right_v1.mp4) 확정(2초 생성, 0.8배 재생), [프롬프트](day/loaf/yawn/prompts/loaf-yawn-right-keyframe-flash-prompt.md) |
| loaf | 눈 감기 | 오 | 1 | loaf | 12-09 낮 오른쪽 [v1](day/loaf/close_eyes/videos/loaf_close_eyes_right_v1.mp4) 확정(2초 생성, 조는 듯 눈 감았다 뜸, 0.8배 재생), [프롬프트](day/loaf/close_eyes/prompts/loaf-close-eyes-right-keyframe-flash-prompt.md) |
| loaf | 꼬리 흔들기 (가장 나중) | 오 | 1 | loaf | 없음 |
| sleep | 일어서기 | 오, 왼 | 2 | stand | 낮 오른쪽 몸 말기 [v1](day/sleep/to_stand/videos/sleep_curl_to_stand_right_v1.mp4) 확정(12-10): 같은 영상의 46~96을 자름, 0.8배 재생. 낮 왼쪽 길게 뻗기 [v1](day/sleep/to_stand/videos/sleep_stretch_to_stand_left_v1.mp4) 확정(12-10): 왼쪽 4초 영상의 50~96, 0.9배 재생 |
| sleep | 자며 숨쉬기 (눈 감기 대신) | 오, 왼 | 3 | sleep | 누운 그림이 이미 눈을 감아서 바꿈. 12-10 낮 오른쪽 몸 말기: 숨만 [breath v1](day/sleep/idle/videos/sleep_breath_curl_right_v1.mp4)(평소 반복), 숨·귀·꼬리 [idle v1](day/sleep/idle/videos/sleep_idle_curl_right_v1.mp4)(가끔), 2초 생성, [프롬프트](day/sleep/idle/prompts/sleep-idle-curl-right-keyframe-flash-prompt.md). 낮 왼쪽 길게 뻗기 숨만 [breath v1](day/sleep/idle/videos/sleep_breath_stretch_left_v1.mp4), [프롬프트](day/sleep/idle/prompts/sleep-breath-stretch-left-keyframe-flash-prompt.md) |
| sleep | 꼬리 흔들기 (가장 나중) | 오 | 1 | sleep | 없음 |
| sit_watch | 일어서기 | 오 | 1 | stand | 낮 오른쪽 [v1](day/sit_watch/to_stand/videos/sit_watch_to_stand_right_v1.mp4) 확정(12-10): 같은 영상의 50~96을 자름 |
| sit_watch | 그루밍 | 오 | 1 | sit_watch | 옛 `calico_cat_groom.png` 정지 그림만. 12-10 낮 오른쪽 [v1](day/sit_watch/groom/videos/sit_watch_groom_right_v1.mp4) 확정(2초 생성, 앞발 핥고 볼 닦기, 0.6배 재생), [프롬프트](day/sit_watch/groom/prompts/sit-watch-groom-right-keyframe-flash-prompt.md) |
| sit_watch | 꼬리 흔들기 (가장 나중) | 오 | 1 | sit_watch | 없음 |
| peek | 눈 깜빡이기 | 왼, 오 | 2 | peek | 12-10 뺌(사용자) |
| (빈 화면) | peek 하며 나오기 | 왼, 오 | 2 | peek | 낮 오른쪽 [v1](day/peek/videos/peek_appear_right_cut_v1.mp4) 확정(12-10): 2초 생성의 0~30, [프롬프트](day/peek/prompts/peek-appear-walk-right-keyframe-flash-prompt.md). 낮 왼쪽 [v1](day/peek/videos/peek_appear_left_v1.mp4) 확정(12-10, 2초 전체) |
| peek | 걸어 나가기 | 왼, 오 | 2 | stand | 12-10 추가(사용자). 빼꼼에서 걸어 나와 stand. 낮 오른쪽 [v1](day/peek/videos/peek_walk_out_right_v1.mp4) 확정(12-10, 3초, 1배), [프롬프트](day/peek/prompts/peek-appear-walk-right-keyframe-flash-prompt.md). 낮 왼쪽 [v2](day/peek/videos/peek_walk_out_left_v2.mp4) 확정(12-10, 4초: 나오기 전 두리번, 앞 보고 걸음. v1은 사용자만 봐서 어색) |

동작은 **37개**다. 낮·밤을 따로 만들면 영상은 **74개**가 된다. 

12-07에 처음 목록(동작 23개)에서 다음을 더했다.

- tail_up과 stand를 오가는 동작 4개. 점프한 뒤 앉거나 누우러 갈 길이 생긴다.
- stand 돌기 2개.
- 12-07: 방향은 stand에서만 바꾼다. tail_up 돌기 2개는 뺐다(옛 프롬프트는 `_archive/turn/`). 걷다가 돌아설 때는 걷기 → stand → 돌기 → stand → 걷기로 잇는다.
- loaf, sleep, sit_watch에서 stand로 돌아오는 동작 3개.
- peek 왼쪽 동작 2개(깜빡이기, 나오기).
- 동작 영상의 밤 판.
- 왼쪽 판은 반전하지 않고 따로 만든다는 규칙.
- stand, loaf, sleep, sit_watch의 꼬리 흔들기 5개. 가장 나중에 생성한다.
- stand의 꼬리는 내린다. stand 정지 그림은 첫·끝 프레임을 tail_up으로 둔 영상에서 뽑았다(Keyframe 모드는 중간 프레임을 받지 않는다). 그 영상을 잘라 이어 보니 서 있다가 걷기가 어색해서, tail_up↔stand는 걷기 시작·멈춤 영상 두 개로 따로 만든다. 12-07에 낮 오른쪽 두 영상을 만들어 이어 보고 확정했다.

## 3. 목록에 없는 옛 그림

`calico_cat_eat.png`, `calico_cat_knead.png`, `calico_cat_climb_down.png`, `calico_cat_jump_up.png`는 이번 목록에 없다. 지우지 않고 둔다.
