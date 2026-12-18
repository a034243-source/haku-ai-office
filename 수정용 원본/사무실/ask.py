# 하쿠 AI OFFICE 질문방 만들기
# 실행: 사무실 폴더에서  PYTHONUTF8=1 python ask.py
# 결과: ask/index.html 과 ask/img/*.png  (Claude 안에서 여는 페이지로 올린다)
import json, os, re
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SK = os.path.join(HERE, '..', '비서')
OUT = os.path.join(HERE, 'ask')
os.makedirs(os.path.join(OUT, 'img'), exist_ok=True)

# id, 브랜드, 폴더, 이름, 하는 일, 웹 검색 기본값, 예시 질문
STAFF = [
    ('osawon', 'OUTSIDE', 'outside-content-sawon', '콘텐츠부 사원', '캡션과 릴스 원고', False,
     ['이 메모로 캡션 써줘: ', '이 영상으로 릴스 대본 써줘: ', '고정 게시물 2번 캐러셀 원고 다듬어줘']),
    ('odaeri', 'OUTSIDE', 'outside-content-daeri', '콘텐츠부 대리', '기획과 검수', False,
     ['이번 주 콘텐츠 3개 기획해줘. 릴스 2개, 게시물 1개.', '이 원고 올려도 되는지 검수해줘: ', '세 기둥이 고르게 돌고 있는지 점검해줘']),
    ('sawon', 'WOC', 'woc-content-sawon', '콘텐츠제작부 사원', '원고와 캡션', False,
     ['다음에 나갈 글 카드뉴스 써줘', '이 원고로 캡션 써줘: ', '사진 설명과 이미지 프롬프트 만들어줘']),
    ('juim', 'WOC', 'woc-content-juim', '콘텐츠제작부 주임', '검토와 릴스 대본', False,
     ['이 원고 검토해줘: ', '이 카드뉴스를 릴스 대본으로 바꿔줘: ', '인터뷰 질문 만들어줘']),
    ('daeri', 'WOC', 'woc-content-daeri', '콘텐츠제작부 대리', '글감과 편성', False,
     ['이번 주 편성 브리핑 해줘', '다음에 쓸 글감 골라줘', '편성표 점검해줘']),
    ('rsawon', 'WOC', 'woc-research-sawon', '리서치부 사원', '자료 수집', True,
     ['3월 웰니스 행사 찾아줘', '이 주제의 근거 자료 모아줘: ', '이 장소 가는 길과 요금 확인해줘: ']),
    ('rjuim', 'WOC', 'woc-research-juim', '리서치부 주임', '트렌드 분석', True,
     ['이번 주 트렌드 조사해줘', '이 주제가 정말 유행인지 봐줘: ', '다른 매거진은 무엇을 다루는지 비교해줘']),
    ('rdaeri', 'WOC', 'woc-research-daeri', '리서치부 대리', '주간 보고서', True,
     ['이번 주 조사 보고서 만들어줘', '다음 주 조사 주제 정해줘', '조사한 내용 한 장으로 요약해줘: ']),
]

def read(p):
    return open(p, encoding='utf-8').read()

staff = []
for sid, brand, folder, name, job, web, ex in STAFF:
    d = os.path.join(SK, folder)
    body = re.sub(r'^---.*?---\s*', '', read(os.path.join(d, 'SKILL.md')), flags=re.S)
    refs = ''
    rd = os.path.join(d, 'references')
    for f in sorted(os.listdir(rd)):
        refs += f'\n\n<기준 문서 이름="{f}">\n{read(os.path.join(rd, f))}\n</기준 문서>'
    staff.append(dict(id=sid, brand=brand, name=name, job=job, web=web, ex=ex,
                      guide=f'<업무 지침>\n{body}\n</업무 지침>{refs}'))
    im = Image.open(os.path.join(HERE, 'out', sid + '.png')).convert('RGBA')
    im.thumbnail((200, 200), Image.LANCZOS)
    im.save(os.path.join(OUT, 'img', sid + '.png'), optimize=True)

tpl = read(os.path.join(HERE, 'ask.tpl.html'))
data = json.dumps(staff, ensure_ascii=False).replace('<', '\\u003c')
html = tpl.replace('/*STAFF*/[]', data)
open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8', newline='\n').write(html)
print(len(html.encode()) // 1024, 'KB', len(staff), 'staff')
