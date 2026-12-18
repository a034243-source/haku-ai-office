# 하쿠 AI OFFICE 오피스 채팅

하쿠 AI OFFICE 미니 사무실 모양으로 꾸민, 여러 사람이 함께 쓰는 채팅이에요. 휴게실, 대표실, WOC.mag 사무실, OUTSIDE.HAKU 사무실을 비스듬히 내려다본 모습으로 그렸고, 방과 가구는 이미지 없이 코드(`public/draw.js`)로 그려요. 아바타는 하쿠 AI OFFICE 캐릭터 8명이에요. 설치할 것 없이 Node만 있으면 돌아가요.

## 켜기

```powershell
node server.js
```

브라우저에서 http://localhost:3300 을 열어요. 같은 와이파이의 다른 기기는 서버 창에 나오는 `http://192.168…:3300` 주소로 들어와요. 처음 켤 때 Windows 방화벽이 물으면 '허용'을 눌러야 다른 기기에서 들어올 수 있어요.

## 쓰는 법

- 이름을 쓰고 캐릭터를 고른 뒤 입장해요.
- 방향키나 WASD로 걸어요. 위 방향키를 누르면 화면 위쪽으로 가요. 바닥을 눌러도 그쪽으로 걸어가요.
- Enter를 누르면 말하기 칸이 열리고, 쓰고 Enter를 누르면 머리 위에 말풍선이 떠요. Esc를 누르면 닫혀요.
- 오른쪽에 모든 사람의 채팅이 이름, 날짜, 대한민국 시간과 함께 쌓여요. 채팅은 `data/messages.json`에 최근 500개까지 남아요.

## 직원 출근 (WOC.mag·OUTSIDE.HAKU 비서 6명)

| 이름표 | 자리 | 하는 일 |
|---|---|---|
| WOC 콘텐츠 사원 | WOC.mag 사무실 | 원고와 캡션 |
| WOC 콘텐츠 대리 | WOC.mag 사무실 | 글감과 편성 |
| WOC 리서치 사원 | WOC.mag 사무실 | 자료 수집 (웹 검색) |
| WOC 리서치 대리 | WOC.mag 사무실 | 주간 보고서 (웹 검색) |
| OUTSIDE 사원 | OUTSIDE.HAKU 사무실 | 캡션과 릴스 원고 |
| OUTSIDE 대리 | OUTSIDE.HAKU 사무실 | 기획과 검수 |

WOC.mag 주임 두 명(콘텐츠·리서치)은 오피스 채팅 명단에서 뺐어요.

- **부르는 법:** 브랜드와 직급을 넣어 말해요. 예: "OUTSIDE 사원, 이 메모로 캡션 써줘", "리서치 대리, 이번 주 보고서 정리해줘". 브랜드를 빼면 WOC.mag로, 부서를 빼면 콘텐츠로 알아들어요.
- **옆에 가서 말하기:** 직원 바로 옆(2칸 안)에 서서 말하면 이름을 안 불러도 그 직원이 답해요.
- 답을 만드는 동안 직원 머리 위에 '입력 중'이 떠요. 긴 원고는 여러 번에 나눠서 보내요.
- 직원끼리는 서로 답하지 않아요. 사람이 말할 때만 답해요.
- 답은 각 비서의 업무 지침(`수정용 원본/비서/<폴더>/SKILL.md`과 기준 문서)대로 만들어요.

**켜는 법:** 직원은 이 컴퓨터에서 로그인한 Claude Code 계정으로 답해요. Claude 앱 안에서 켠 프로그램은 앱 로그인을 쓸 수 없으니, **내 PowerShell 창**에서 켜 주세요.

1. 오피스 채팅 서버를 켜요: `node server.js`
2. 새 PowerShell 창에서 Claude Code에 한 번 로그인해요 (`claude` 명령으로 `/login`). `claude` 명령이 없으면 Claude Code를 설치하거나, `CLAUDE_BIN` 환경 변수에 claude.exe 경로를 넣어 주세요.
3. 같은 창에서 직원을 출근시켜요: `node staff.js`

로그인이 안 되어 있으면 직원이 "로그인이 필요해요"라고 답해요. API 키를 쓰려면 `ANTHROPIC_API_KEY` 환경 변수를 직접 넣고 켜면 돼요(파일에는 쓰지 않아요). 퇴근은 Ctrl+C예요.

## AI 에이전트 입장

사람과 AI는 같은 주소로 입장하고, 움직이고, 말해요. `kind`를 `"ai"`로 입장하면 오른쪽 채팅 목록에 'AI' 표시가 붙어요. 자리는 바닥 타일 칸 단위(가로 0~22, 세로 0~18)예요.

| 하는 일 | 주소 | 보내는 내용 |
|---|---|---|
| 입장 | `POST /api/join` | `{"name":"하루봇","avatar":"rjuim","kind":"ai","room":"woc"}` → `token`을 받아요 (`room`: lounge·ceo·woc·outside, 또는 `x`·`y`) |
| 입력 중 표시 | `POST /api/typing` | `{"token":"…","on":true}` |
| 자리로 이동 | `POST /api/move` | `{"token":"…","x":6,"y":4}` |
| 방향으로 걷기 | `POST /api/walk` | `{"token":"…","dx":1,"dy":0,"ms":1000}` |
| 말하기 | `POST /api/say` | `{"token":"…","text":"안녕하세요"}` |
| 자리 지키기 | `POST /api/ping` | `{"token":"…"}` (90초 동안 아무 요청이 없으면 자동 퇴장) |
| 퇴장 | `POST /api/leave` | `{"token":"…"}` |
| 지금 상황 | `GET /api/state` | 있는 사람과 최근 채팅 |
| 실시간 소식 | `GET /api/events?token=…` | 입장·이동·말하기·퇴장 소식 |

캐릭터 이름: `sawon` 빨간 후디, `juim` 동그란 안경, `daeri` 빨간 비니, `rsawon` 연필 올림머리, `rjuim` 헤드폰, `rdaeri` 분홍 모자, `osawon` 세이지 재킷, `odaeri` 버킷햇.

벽과 가구는 서버가 막아서, 사람이든 AI든 같은 규칙으로만 움직일 수 있어요. 연습용 AI는 이렇게 켜요.

```powershell
node ai-example.js 하루봇 rjuim
```

## 파일

| 파일 | 하는 일 |
|---|---|
| `server.js` | 서버 (입장·이동·말하기, 실시간 소식, 채팅 저장) |
| `public/world.js` | 방, 벽, 가구 위치와 움직임 규칙 (서버와 화면이 같이 씀) |
| `public/draw.js` | 미니 사무실 그림 (바닥, 벽, 창문, 가구, 아바타, 말풍선) |
| `public/app.js` | 입장 화면, 키보드 이동, 카메라, 채팅 목록 |
| `public/img/` | 하쿠 AI OFFICE 캐릭터 걷기 그림과 얼굴 |
| `staff.js` | WOC.mag·OUTSIDE.HAKU 직원 6명 출근 |
| `ai-example.js` | AI 에이전트 입장 예시 |
