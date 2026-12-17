"""WOC 리서치부: 다섯 곳의 신호를 모아 '모은 신호' 폴더에 저장한다. 별도 설치 없이 Python만 있으면 된다."""
import html, http.cookiejar, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime

HERE = os.path.dirname(os.path.abspath(__file__))
KST = timezone(timedelta(hours=9))
NOW = datetime.now(KST)
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass

def lines(name):
    with open(os.path.join(HERE, name), encoding='utf-8-sig') as f:
        return [x.strip() for x in f if x.strip() and not x.lstrip().startswith('#')]

keys = {}
for x in lines('접속 키.txt'):
    k, _, v = x.partition('=')
    keys[k.strip()] = v.strip()
words = []                                   # [대표 이름, [함께 볼 말]]
for x in lines('조사 키워드.txt'):
    p = [w.strip() for w in x.split(',') if w.strip()]
    words.append([p[0], p])
feeds = [[y.strip() for y in x.split('|', 1)] for x in lines('관심 매체.txt')]

jar = http.cookiejar.CookieJar()
web = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
def get(url, headers=None, body=None):
    h = {'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'ko'}
    h.update(headers or {})
    r = urllib.request.Request(url, headers=h, data=json.dumps(body).encode() if body else None)
    with web.open(r, timeout=20) as f:
        return f.read()
def why(e):                                  # 주소에 키가 들어갈 수 있어 주소는 남기지 않는다
    if isinstance(e, urllib.error.HTTPError):
        return {400: '요청이 거절됨(400)', 401: '키가 맞지 않음(401)', 403: '권한 또는 한도 문제(403)', 429: '잠시 막힘(429)'}.get(e.code, f'오류 {e.code}')
    return '연결 안 됨: ' + type(e).__name__
clean = lambda s: re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', html.unescape(s or '')))).strip()
cell = lambda s: clean(s).replace('|', '/').replace('[', '(').replace(']', ')')
def when(s):
    s = (s or '').strip()
    try: d = parsedate_to_datetime(s)
    except Exception:
        try: d = datetime.fromisoformat(s.replace('Z', '+00:00'))
        except Exception: return None
    return d.astimezone(KST) if d.tzinfo else d.replace(tzinfo=KST)
def change(v):                               # 최근 7일 평균을 그 전 28일 평균과 비교
    if len(v) < 35: return None
    a, b = sum(v[-7:]) / 7, sum(v[-35:-7]) / 28
    if b < 4 or sum(x == 0 for x in v[-35:]) > 7: return None   # 검색이 적으면 비율이 크게 흔들린다
    return round((a / b - 1) * 100)

state, data = {}, {w[0]: {} for w in words}
naver = {'X-NCP-APIGW-API-KEY-ID': keys.get('NAVER_ID', ''), 'X-NCP-APIGW-API-KEY': keys.get('NAVER_SECRET', '')}
has_naver = all(naver.values())

def run(name, ready, fn):
    if not ready:
        state[name] = '키 없음'; print(f'- {name}: 접속 키가 없어 건너뜀'); return
    ok, err = 0, ''
    for w, alt in words:
        try: data[w][name] = fn(w, alt); ok += 1
        except Exception as e:
            err = why(e)
            if isinstance(e, urllib.error.HTTPError) and e.code in (401, 403, 429): break
    state[name] = '받음' if ok == len(words) else f'{ok}/{len(words)}개만 받음 · {err}' if ok else f'못 받음 · {err}'
    print(f'- {name}: {state[name]}')

def news(w, alt):
    q = urllib.parse.urlencode({'query': w, 'display': 100, 'sort': 'date'})
    it = json.loads(get('https://naverapihub.apigw.ntruss.com/search/v1/news?' + q, naver))['items']
    week = [i for i in it if (d := when(i['pubDate'])) and NOW - d <= timedelta(days=7)]
    return {'week': len(week), 'more': bool(it) and len(week) == len(it) == 100, 'top': [[clean(i['title']), i.get('originallink') or i['link'], when(i['pubDate']).strftime('%m.%d')] for i in week[:4]]}
def datalab(w, alt):
    body = {'startDate': (NOW - timedelta(days=90)).strftime('%Y-%m-%d'), 'endDate': (NOW - timedelta(days=1)).strftime('%Y-%m-%d'), 'timeUnit': 'date',
            'keywordGroups': [{'groupName': w, 'keywords': alt[:20]}], 'ages': ['3', '4', '5', '6']}
    r = json.loads(get('https://naverapihub.apigw.ntruss.com/search-trend/v1/search', {**naver, 'Content-Type': 'application/json'}, body))
    got = {x['period']: x['ratio'] for x in r['results'][0]['data']}
    return {'change': change([got.get((NOW - timedelta(days=i)).strftime('%Y-%m-%d'), 0) for i in range(90, 0, -1)])}
def google_all():                            # 다섯 개씩 묶어 요청 수를 줄이고, 막히면 한 번 쉬었다 다시 한다
    u, got, err, rested = 'https://trends.google.com/trends/api/', 0, '', False
    def ask(url):
        nonlocal rested
        time.sleep(3)
        try: return get(url).decode()
        except urllib.error.HTTPError as e:
            if e.code != 429 or rested: raise
            rested = True; print('  구글이 잠시 막아서 70초 쉬었다 다시 해요.'); time.sleep(70)
            return get(url).decode()
    for k in range(0, len(words), 5):
        g = [w for w, _ in words[k:k + 5]]
        try:
            req = {'comparisonItem': [{'keyword': w, 'geo': 'KR', 'time': 'today 3-m'} for w in g], 'category': 0, 'property': ''}
            r = ask(u + 'explore?' + urllib.parse.urlencode({'hl': 'ko', 'tz': '-540', 'req': json.dumps(req)}))
            t = next(x for x in json.loads(r[r.index('{'):])['widgets'] if x['id'] == 'TIMESERIES')
            r = ask(u + 'widgetdata/multiline?' + urllib.parse.urlencode({'hl': 'ko', 'tz': '-540', 'req': json.dumps(t['request']), 'token': t['token']}))
            pts = [p['value'] for p in json.loads(r[r.index('{'):])['default']['timelineData'] if not p.get('isPartial')]
            for n, w in enumerate(g): data[w]['구글 트렌드'] = {'change': change([p[n] for p in pts])}; got += 1
        except Exception as e:
            err = why(e)
            if isinstance(e, urllib.error.HTTPError) and e.code == 429: break
    state['구글 트렌드'] = '받음' if got == len(words) else f'{got}/{len(words)}개만 받음 · {err}' if got else f'못 받음 · {err}'
    print('- 구글 트렌드: ' + state['구글 트렌드'])
def youtube(w, alt):
    k = {'X-goog-api-key': keys['YOUTUBE_KEY']}
    q = {'part': 'snippet', 'q': w, 'type': 'video', 'order': 'viewCount', 'regionCode': 'KR', 'relevanceLanguage': 'ko', 'maxResults': 10, 'publishedAfter': (datetime.now(timezone.utc) - timedelta(days=14)).strftime('%Y-%m-%dT%H:%M:%SZ')}
    ids = [i['id']['videoId'] for i in json.loads(get('https://www.googleapis.com/youtube/v3/search?' + urllib.parse.urlencode(q), k))['items']]
    if not ids: return {'views': 0, 'top': []}
    v = json.loads(get('https://www.googleapis.com/youtube/v3/videos?' + urllib.parse.urlencode({'part': 'snippet,statistics', 'id': ','.join(ids)}), k))['items']
    v.sort(key=lambda i: -int(i['statistics'].get('viewCount', 0)))
    n = [int(i['statistics'].get('viewCount', 0)) for i in v]
    return {'views': sorted(n)[len(n) // 2], 'top': [[clean(i['snippet']['title']), 'https://youtu.be/' + i['id'], int(i['statistics'].get('viewCount', 0)), clean(i['snippet']['channelTitle'])] for i in v[:3]]}

print('WOC 리서치부가 신호를 모으고 있어요. 1~3분쯤 걸려요.')
run('네이버 뉴스', has_naver, news)
run('네이버 데이터랩', has_naver, datalab)
try: get('https://trends.google.com/?geo=KR')
except Exception: pass
google_all()
run('유튜브', bool(keys.get('YOUTUBE_KEY')), youtube)

def tree(b):                                 # 이름표 선언이 빠진 RSS도 읽는다
    b = re.sub(rb'[\x00-\x08\x0b\x0c\x0e-\x1f]', b'', b).strip()
    miss = set(re.findall(rb'<([A-Za-z][\w-]*):', b)) - set(re.findall(rb'xmlns:([\w-]+)', b))
    add = b''.join(b' xmlns:' + m + b'="urn:' + m + b'"' for m in miss)
    return ET.fromstring(re.sub(rb'<(rss|feed|rdf:RDF)\b', lambda m: m[0] + add, b, count=1) if add else b)
posts, bad = [], []
for name, url in feeds:
    try:
        root = tree(get(url))
        got = 0
        for i in root.iter():
            if i.tag.split('}')[-1] not in ('item', 'entry'): continue
            f = {}
            for c in i:
                t = c.tag.split('}')[-1]
                f.setdefault(t, (c.text or '').strip() or c.get('href', ''))
            d = when(f.get('pubDate') or f.get('published') or f.get('updated') or f.get('date'))
            if d and timedelta(days=-1) <= NOW - d <= timedelta(days=30):
                posts.append({'m': name, 't': clean(f.get('title')), 'u': f.get('link', ''), 'd': d, 'x': clean(f.get('description') or f.get('summary'))[:400]}); got += 1
        if not got: bad.append(name + '(최근 글 없음)')
    except Exception as e: bad.append(f'{name}({why(e)})')
posts.sort(key=lambda p: p['d'], reverse=True)
state['공식 RSS'] = f'{len(feeds) - len(bad)}/{len(feeds)}곳 받음' + (' · 안 된 곳: ' + ', '.join(bad) if bad else '')
print('- 공식 RSS: ' + state['공식 RSS'])
for w, alt in words:
    hit = [p for p in posts if re.search('|'.join('(?<![가-힣a-z])' + re.escape(a.lower()) for a in alt), (p['t'] + ' ' + p['x']).lower())]
    data[w]['공식 RSS'] = {'posts': len(hit), 'media': len({p['m'] for p in hit}), 'top': [[p['t'], p['u'], p['d'].strftime('%m.%d'), p['m']] for p in hit[:4]]}
hot = []
try:
    for i in ET.fromstring(get('https://trends.google.com/trending/rss?geo=KR')).iter('item'):
        hot.append([clean(i.findtext('title')), clean(i.findtext('{https://trends.google.com/trending/rss}approx_traffic'))])
except Exception: pass

pc = lambda x: '자료 없음' if x is None else '검색 적음' if x['change'] is None else f"{x['change']:+d}%"
o = [f'# {NOW:%Y-%m-%d} 리서치부 신호 모음', '', f'{NOW:%m월 %d일 %H:%M}에 모았어요. 검색 변화는 최근 7일 평균을 그 전 28일 평균과 비교한 값이에요. 실제 검색 횟수가 아니고, 키워드끼리 크기를 견줄 수 없어요. 네이버 데이터랩은 19~39세만 본 값이에요. RSS에는 매체마다 가장 최근 글 6~50개만 남아 있어서, 새 글이 많은 매체는 며칠 치만 보여요.', '',
     '## 받은 곳', '', '| 데이터 소스 | 상태 |', '|---|---|'] + [f'| {k} | {v} |' for k, v in state.items()]
o += ['', '## 키워드별 신호', '', '| 키워드 | 네이버 뉴스 7일 | 네이버 검색 변화 | 구글 검색 변화 | 유튜브 2주 조회수(가운데값) | RSS에 남은 최근 글 |', '|---|---:|---:|---:|---:|---:|']
for w, _ in words:
    d = data[w]; n, y, r = d.get('네이버 뉴스'), d.get('유튜브'), d['공식 RSS']
    o.append(f"| {w} | {'자료 없음' if n is None else str(n['week']) + ('건 이상' if n['more'] else '건')} | {pc(d.get('네이버 데이터랩'))} | {pc(d.get('구글 트렌드'))} | {'자료 없음' if y is None else format(y['views'], ',')} | {r['posts']}건 · 매체 {r['media']}곳 |")
o += ['', '## 키워드별 근거', '']
for w, _ in words:
    d = data[w]; b = [f'- 뉴스 {x[2]} [{cell(x[0])}]({x[1]})' for x in d.get('네이버 뉴스', {}).get('top', [])] + [f'- 유튜브 [{cell(x[0])}]({x[1]}) · {cell(x[3])} · 조회수 {x[2]:,}' for x in d.get('유튜브', {}).get('top', [])] + [f'- {x[3]} {x[2]} [{cell(x[0])}]({x[1]})' for x in d['공식 RSS']['top']]
    if b: o += [f'### {w}', ''] + b + ['']
o += ['## 매체별 새 글 (새로운 말을 찾을 때)', '']
for name, _ in feeds:
    p = [x for x in posts if x['m'] == name][:10]
    if p: o += [f'### {name}', ''] + [f"- {x['d']:%m.%d} [{cell(x['t'])}]({x['u']})" for x in p] + ['']
if hot: o += ['## 구글 실시간 검색어 (참고)', '', ', '.join(f'{cell(a)} {b}' for a, b in hot), '']
os.makedirs(os.path.join(HERE, '모은 신호'), exist_ok=True)
path, n = os.path.join(HERE, '모은 신호', f'{NOW:%Y-%m-%d} 신호.md'), 2
while os.path.exists(path):                  # 같은 날 다시 모아도 앞의 것을 지우지 않는다
    path, n = os.path.join(HERE, '모은 신호', f'{NOW:%Y-%m-%d} 신호 ({n}).md'), n + 1
with open(path, 'w', encoding='utf-8') as f: f.write('\n'.join(o))
print('\n다 모았어요: 모은 신호 폴더의', os.path.basename(path))
