# 하쿠 AI OFFICE

웰니스·아웃도어 매거진 **WOC.mag**를 돕는 AI 비서와 미니 사무실 화면이에요.

- [하쿠 AI OFFICE 열기](https://a034243-source.github.io/haku-ai-office/)
- [이번 주 조사 보고서 열기](https://a034243-source.github.io/haku-ai-office/report.html)

| 폴더와 파일 | 내용 |
|---|---|
| `report.html` | 가장 최근 조사 보고서 웹페이지 |
| `하쿠 AI OFFICE.html` | 비서 여섯 명이 움직이는 사무실 화면 |
| `비서 설치 파일` | Claude에 추가하는 비서 6개 |
| `리서치부` | 자료 모으기 도구, 모은 신호, 보고서 원본 |
| `원고` · `캐릭터` | 매거진 원고와 비서 그림 |
| `수정용 원본` | 비서와 사무실 화면을 고칠 때 쓰는 파일 |

## 자료 모으기

`리서치부/접속 키 예시.txt`를 복사해 이름을 `접속 키.txt`로 바꾸고 키를 넣은 뒤 `신호 모으기.bat`을 실행해요. `접속 키.txt`는 비밀번호와 같아서 GitHub에 올라가지 않게 막아 두었어요.

새 보고서를 쓴 뒤 `python 리서치부/report.py`를 실행하면 `report.html`이 바뀌어요. Pillow가 필요해요.
