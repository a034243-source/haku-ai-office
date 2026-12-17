"""가장 최근 조사 보고서(.md)를 인터넷에 올릴 report.html로 바꾼다."""
import base64, glob, html, os, re
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
src = sorted(glob.glob(os.path.join(HERE, '보고서', '*.md')))[-1]
L = open(src, encoding='utf-8-sig').read().strip().split('\n')
def inl(x):
    x = html.escape(x, quote=True)
    x = re.sub(r'\[([^\]]+)\]\((https?://[^)\s]+)\)', r'<a href="\2" target="_blank" rel="noopener">\1</a>', x)
    return re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', x)
plain = lambda x: re.sub(r'\*\*', '', re.sub(r'\[([^\]]+)\]\([^)]+\)', r'\1', x))
out, mode, card, head = [], None, False, []
for x in L[1:] + ['']:
    kind = 'ul' if x.startswith('- ') else 'ol' if re.match(r'\d+\. ', x) else 'table' if x.startswith('|') else None
    if kind != mode:
        if mode: out.append('</table></div>' if mode == 'table' else f'</{mode}>')
        if kind: out.append('<div class="tb" tabindex="0" role="region" aria-label="행사 표"><table>' if kind == 'table' else f'<{kind}>')
        mode, head = kind, []
    if kind == 'table':
        if re.match(r'^\|[\s:|-]+$', x): continue
        c = [inl(v.strip()) for v in x.strip('|').split('|')]
        if not head: head = c; out.append('<tr>' + ''.join(f'<th>{v}</th>' for v in c) + '</tr>')
        else: out.append('<tr>' + ''.join(f'<td data-h="{h}">{v}</td>' for h, v in zip(head, c)) + '</tr>')
    elif kind: out.append('<li>' + inl(re.sub(r'^(- |\d+\. )', '', x)) + '</li>')
    elif x.startswith('### '):
        if card: out.append('</article>')
        n, t = re.match(r'### (?:(\d+)\. )?(.+)', x).groups()
        out.append(f'<article><h3><i>{n or ""}</i>{inl(t)}</h3>'); card = True
    elif x.startswith('## '):
        if card: out.append('</article>'); card = False
        out.append(f'<h2>{inl(x[3:])}</h2>')
    elif x.startswith('**한 줄 결론**'): out.append(f'<p class="lead"><span>한 줄 결론</span>{inl(x.split(": ", 1)[1])}</p>')
    elif x.strip(): out.append(f'<p>{inl(x)}</p>')
if card: out.append('</article>')
title, _, date = L[0][2:].partition(' · ')
desc = html.escape(plain(next(x for x in L if x.startswith('**한 줄 결론**')).split(': ', 1)[1]), quote=True)
from io import BytesIO
from PIL import Image
b = BytesIO(); Image.open(os.path.join(ROOT, '캐릭터', '리서치부 대리.png')).resize((240, 240), Image.LANCZOS).save(b, 'WEBP', quality=88)
pic = 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()
page = f'''<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(title)} · {html.escape(date)}</title><meta name="description" content="{desc}">
<meta property="og:title" content="{html.escape(title)} · {html.escape(date)}"><meta property="og:description" content="{desc}"><meta property="og:type" content="article">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;700;900&display=swap">
<style>
:root{{--ink:#17211e;--soft:#56625e;--line:#cdd5d1;--teal:#0E6A88;--red:#C9402B}}
*{{box-sizing:border-box}}body{{margin:0;background:#edf0ee;color:var(--ink);font:400 16px/1.75 "Noto Sans KR","Malgun Gothic",sans-serif;word-break:keep-all;overflow-wrap:anywhere}}
main{{max-width:820px;margin:28px auto;background:#fff;border:2px solid var(--ink);border-radius:16px;overflow:hidden;box-shadow:5px 5px 0 rgba(23,33,30,.16)}}
header{{display:flex;align-items:flex-end;gap:18px;background:var(--teal);color:#fff;padding:22px 30px 0}}header img{{width:120px;height:120px;flex:none;display:block}}header div{{padding-bottom:22px}}header small{{font-weight:700;font-size:14px}}h1{{margin:2px 0 0;font-size:27px;line-height:1.3;font-weight:900}}
.in{{padding:24px 30px 34px}}h2{{font-size:19px;margin:34px 0 12px;padding-bottom:5px;border-bottom:2px solid var(--ink)}}h3{{display:flex;gap:10px;font-size:17px;line-height:1.5;margin:0 0 6px}}h3 i{{font-style:normal;color:var(--red);font-weight:900}}
.lead{{font-size:17px;margin:0}}.lead span{{display:block;color:var(--teal);font-weight:900;font-size:14px}}article{{background:#FBF6EA;border:1.5px solid var(--ink);border-radius:12px;padding:15px 19px;margin:12px 0}}
p{{margin:8px 0}}ul,ol{{margin:6px 0;padding-left:21px}}li{{margin:3px 0}}a{{color:#0b5873}}a:focus-visible,.tb:focus-visible{{outline:3px solid var(--teal);outline-offset:2px}}
.tb{{overflow-x:auto}}table{{border-collapse:collapse;width:100%;font-size:14.5px;line-height:1.55}}th,td{{border:1px solid var(--line);padding:8px 10px;text-align:left;vertical-align:top}}th{{background:#edf0ee}}
footer{{color:var(--soft);font-size:13.5px;border-top:1px solid var(--line);margin-top:34px;padding-top:14px}}
@media(max-width:640px){{main{{margin:0;border-width:0 0 2px;border-radius:0;box-shadow:none}}header{{padding:16px 18px 0;gap:12px}}header img{{width:84px;height:84px}}header div{{padding-bottom:14px}}h1{{font-size:21px}}.in{{padding:18px 18px 28px}}article{{padding:13px 15px}}
tr:first-child{{display:none}}table,tbody,tr,td{{display:block}}tr{{border:1px solid var(--line);border-radius:10px;padding:8px 12px;margin:10px 0}}td{{border:0;padding:3px 0;display:flex;gap:10px}}td:before{{content:attr(data-h);flex:0 0 66px;font-weight:700;color:var(--soft)}}}}
</style></head><body><main><header><img src="{pic}" alt=""><div><small>{html.escape(date)}</small><h1>{html.escape(title)}</h1></div></header><div class="in">
{chr(10).join(out)}
<footer>WOC.mag 리서치부(AI 비서)가 조사해 정리한 내부 참고용 보고서예요. 점수는 볼 순서를 정하려고 만든 기준이고 유행의 크기를 잰 값이 아니에요. 행사 정보는 신청 전에 공식 안내에서 다시 확인해 주세요.</footer>
</div></main></body></html>'''
open(os.path.join(ROOT, 'report.html'), 'w', encoding='utf-8', newline='\n').write(page)
print('report.html을 만들었어요:', os.path.basename(src))
