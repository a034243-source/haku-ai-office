"""Build 하쿠 AI OFFICE.html from office.tpl.html (page), mini.js (movement) and out/*.png (pictures)."""
import json,base64,io,sys,math,re,glob,os,html
from PIL import Image
VH=11.75; VW=VH*3600/2490; Q=math.sqrt(.5)
def uri(im,q=86):
    b=io.BytesIO(); im.save(b,'WEBP',quality=q,method=6); return 'data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()
ids=['sawon','daeri','rsawon','rdaeri']
img={k:uri(Image.open(f'out/{k}.png').resize((360,360),Image.LANCZOS)) for k in ids}
sheet={k:uri(Image.open(f'out/{k}mini.png'),88) for k in ids}
D=[1.6,4.1,6.6,9.9,12.5]
depth=[x+2.75 for x in D]+[x+1.3 for x in D]+[8.1+.45+.9*i for i in range(5)]+[10.25,1.5,6.1,18.0,16.3,18.8,14.4,14.85]
obj=[]
EMPTY={1,4,6,9}  # 주임이 쓰던 빈 책상·의자 (4.1, 12.5번 줄). 비서 4명 자리만 남긴다
for i,d in enumerate(depth):
    if i in EMPTY: continue
    im=Image.open(f'out/mini{chr(98+i)}.png').convert('RGBA'); b=im.getchannel('A').point(lambda a:255 if a>6 else 0).getbbox()
    W,H=im.size; obj.append([uri(im.crop(b)),round(b[0]/W*100,3),round(b[1]/H*100,3),round((b[2]-b[0])/W*100,3),d])
pj=lambda x,y,z:(50+((x-z)*Q-2.12)/VW*100,50-(y*.8660254-(x+z)*Q/2+2.66)/VH*100)
t=open('office.tpl.html',encoding='utf-8').read()
def cut(a,b,new,keep=True):
    global t
    i=t.index(a); j=t.index(b,i); t=t[:i]+new+(t[j:] if keep else t[j+len(b):])
def rep(a,b):
    global t
    assert t.count(a)==1,(a,t.count(a)); t=t.replace(a,b)
# styles
cut('.world{position','.grid{','''.world{position:relative;aspect-ratio:3600/2490;min-width:600px;container-type:inline-size;overflow:hidden;overflow:clip}
.world>.bg{position:absolute;inset:0;width:100%;height:100%;filter:drop-shadow(0 10px 12px rgba(23,33,30,.16))}.ob{position:absolute;pointer-events:none;user-select:none}
.sign{position:absolute;z-index:1;transform:translate(-50%,-50%);padding:.15em .75em;border:2px solid var(--ink);border-radius:8px;background:var(--green);color:#fff;font-weight:900;font-size:clamp(12px,1.75cqw,15px);white-space:nowrap}.sign.b{background:var(--navy)}
.board{position:absolute;z-index:1;transform-origin:0 0;transform:matrix(.70711,.35355,0,.86603,0,0);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;line-height:1.2;white-space:nowrap}.board b{font-size:3.1cqw;font-weight:900;color:var(--red);line-height:1.05}.board span{font-size:1.12cqw;font-weight:700}
.m{position:absolute;aspect-ratio:1;border:0;padding:0;background:none;transform:translate(-50%,-90.6%);transition:opacity .3s;pointer-events:none}.sp{position:absolute;inset:0;background-size:400% 400%;background-repeat:no-repeat}.sd{position:absolute;left:33%;top:84.5%;width:34%;height:11%;border-radius:50%;background:radial-gradient(closest-side,rgba(23,33,30,.34),rgba(23,33,30,0))}
.m:before{content:"";position:absolute;inset:4% 24% 2%;pointer-events:auto;border-radius:20px}.m:focus-visible{outline:0}.m:focus-visible:before{outline:3px solid var(--navy)}
.tag{position:absolute;left:50%;top:-3%;transform:translate(-50%,-50%);padding:0 7px;border:1.5px solid var(--ink);border-radius:99px;background:var(--green);color:#fff;font-size:12px;font-weight:700;line-height:1.45;white-space:nowrap}.m.r .tag{background:var(--navy)}.m:hover .tag{background:var(--red)}
.say{position:absolute;z-index:900;max-width:min(236px,70%);padding:7px 12px;border:2px solid var(--ink);border-radius:13px;background:#fff;font-size:13.5px;font-weight:700;line-height:1.42;transform:translate(-50%,-100%);box-shadow:3px 3px 0 rgba(23,33,30,.2);width:max-content;animation:pop .2s;pointer-events:none}.say.s{padding:3px 10px;font-size:12.5px;z-index:890}.say:after{content:"";position:absolute;left:var(--tail,50%);bottom:-8px;width:12px;height:12px;margin-left:-6px;background:#fff;border:solid var(--ink);border-width:0 2px 2px 0;transform:rotate(45deg)}
@keyframes pop{from{scale:.7;opacity:0}}
.main{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:14px;align-items:stretch}.side{display:grid;gap:14px;grid-template-rows:auto 1fr;min-width:0}.side .feed{height:100%;min-height:190px;max-height:500px}.side .win:last-child .body{flex:1;min-height:0}
.roster{display:grid;grid-template-columns:repeat(4,1fr);border-top:2px solid var(--ink)}.rs{display:flex;gap:9px;align-items:center;text-align:left;padding:8px 10px;border:0;border-left:1px solid var(--line);background:#fff;min-width:0;min-height:62px}.rs:nth-child(4n+1){border-left:0}.rs:nth-child(n+5){border-top:1px solid var(--line)}
.rep{margin-top:14px}.rep .lead2{font-size:15.5px;font-weight:700;margin-bottom:12px}.rep ol{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.rep ol li{border:1.5px solid var(--ink);border-radius:10px;padding:11px 13px;background:var(--cream);display:flex;flex-direction:column;gap:6px}.rep ol b{font-size:15px;line-height:1.45}.rep ol small{font-size:13px;color:var(--soft);line-height:1.5}.rep ol span{font-size:13.5px;line-height:1.55}.rep .rf{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;margin-top:12px}.rep .rf p{flex:1 1 320px}
#doc{width:min(820px,calc(100vw - 28px))}#doc .body{padding:16px 22px 26px}#doc h2{font-size:17px;margin:24px 0 8px;padding-bottom:4px;border-bottom:2px solid var(--ink)}#doc h3{font-size:15.5px;margin:16px 0 4px}#doc p,#doc li{font-size:14.5px;line-height:1.7}#doc ul,#doc ol{padding-left:19px;margin:4px 0}#doc ul{list-style:disc}#doc .tb{overflow-x:auto;margin:8px 0}#doc table{border-collapse:collapse;min-width:640px;width:100%;font-size:13.5px}#doc th,#doc td{border:1px solid var(--line);padding:6px 9px;text-align:left;vertical-align:top}#doc th{background:var(--bg)}.rs:hover{background:var(--cream)}.rs img{width:42px;height:42px;flex:none;border:2px solid var(--ink);border-radius:50%;background:var(--bg)}.rs b{display:block;font-size:13px;line-height:1.35}.rs small{display:block;color:var(--soft);font-size:12.5px;line-height:1.35}
''')
rep('.scroll{overflow-x:auto;overflow-y:hidden;background:#d9c2a0}','.scroll{overflow-x:auto;overflow-y:hidden;background:radial-gradient(ellipse at 50% 45%,#f6f8f4,#dbe5de)}')
cut('@media(max-width:1000px)','</style>','''@media(max-width:1080px){.main{grid-template-columns:minmax(0,1fr)}.side{grid-template-columns:1fr 1fr;grid-template-rows:auto}.grid{grid-template-columns:1fr 1fr}.grid>:first-child{grid-column:1/-1}}
@media(max-width:860px){.rep ol{grid-template-columns:minmax(0,1fr)}}
@media(max-width:680px){.wrap{padding:10px 10px 30px}.hero{gap:8px}.title{padding:10px 14px}.clock{min-width:112px;padding:8px 10px;display:grid;align-content:center}.clock b{font-size:21px}.grid,.side{grid-template-columns:minmax(0,1fr)}.side .feed{height:auto;max-height:262px;min-height:64px}.bar .go{flex:1 1 100%}.who img{width:92px;height:92px}.roster{grid-template-columns:1fr 1fr}.rs,.rs:nth-child(n){border-left:0;border-top:1px solid var(--line)}}
''')
# newest research report -> summary window and full text
inl=lambda x:re.sub(r'\*\*(.+?)\*\*',r'<b>\1</b>',re.sub(r'\[([^\]]+)\]\((https?://[^)\s]+)\)',r'<a href="\2" target="_blank" rel="noopener">\1</a>',html.escape(x,quote=True)))
plain=lambda x:re.sub(r'\*\*','',re.sub(r'\[([^\]]+)\]\([^)]+\)',r'\1',x))
src=sorted(glob.glob(os.environ.get('WOC_REPORT','../../리서치부/보고서/*.md')))[-1]; md=open(src,encoding='utf-8-sig').read().strip().split('\n')
out=[];mode=None
for x in md[1:]+['']:
    kind='ul' if x.startswith('- ') else 'ol' if re.match(r'\d+\. ',x) else 'table' if x.startswith('|') else None
    if kind!=mode:
        if mode: out.append('</table></div>' if mode=='table' else f'</{mode}>')
        if kind: out.append('<div class="tb" tabindex="0"><table>' if kind=='table' else f'<{kind}>'); first=True
        mode=kind
    if kind=='table':
        if not re.match(r'^\|[\s:|-]+$',x): tag='th' if first else 'td'; first=False; out.append('<tr>'+''.join(f'<{tag}>{inl(c.strip())}</{tag}>' for c in x.strip('|').split('|'))+'</tr>')
    elif kind: out.append('<li>'+inl(re.sub(r'^(- |\d+\. )','',x))+'</li>')
    elif x.startswith('### '): out.append('<h3>'+inl(x[4:])+'</h3>')
    elif x.startswith('## '): out.append('<h2>'+inl(x[3:])+'</h2>')
    elif x.strip(): out.append('<p>'+inl(x)+'</p>')
items=[]
for b in re.split(r'\n### \d+\. ','\n'.join(md).split('\n## ')[1])[1:]:
    g=lambda k:(re.search(r'- \*\*'+k+r'\*\*: (.+)',b) or [0,''])[1]
    items.append([b.split('\n')[0],plain(g('신호')).split('. ')[0],g('글감')])
lead=next(x for x in md if x.startswith('**한 줄 결론**')).split(': ',1)[1]
rdate=re.search(r'\d{4}-\d\d-\d\d',os.path.basename(src))[0]; rd=f'{int(rdate[5:7])}월 {int(rdate[8:])}일'
rep_win=f'''<section class="win rep" style="--c:#0E6A88;--t:#fff"><header><span>이번 주 조사 보고서 · {rd}</span><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span></header><div class="body"><p class="lead2">{inl(lead)}</p><ol>{"".join(f"<li><b>{i+1}. {inl(a)}</b><small>{html.escape(s)}</small><span><b>글감</b> {inl(w)}</span></li>" for i,(a,s,w) in enumerate(items))}</ol><div class="rf"><p class="muted">리서치부가 실제로 조사한 내용이에요. 새 보고서는 저절로 바뀌지 않아요.</p><button class="btn go" id="rd">보고서 전체 읽기</button></div></div></section>'''
doc=f'''<dialog id="doc" aria-labelledby="doct"><div class="win" style="--c:#0E6A88;--t:#fff"><header><span id="doct">WOC 이번 주 조사 보고서 · {rd}</span><button class="x" aria-label="닫기">✕</button></header><div class="body">{"".join(out)}</div></div></dialog>'''
# page structure
i=t.index('<section class="win" style="--c:var(--green)'); j=t.index('</div><dialog'); body=t[i:j]
sec=[x+'</section>' for x in body.split('</section>')[:-1]]; sec=[x[x.index('<section'):] for x in sec]
ap,fd,cmd,nx,ck=sec[1:6]; foot=body[body.rindex('<p class="muted foot">'):]
b1=pj(5.25,2.68,.12); U=100/VW; s1=pj(4.9,4.4,0); s2=pj(11.4,4.4,0)
world=f'''<div class="main"><section class="win" style="--c:var(--green);--t:#fff"><header><span>WOC.mag 미니 사무실</span><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span></header><div class="scroll" id="sc" tabindex="0" aria-label="미니 사무실 그림. 좁은 화면에서는 옆으로 넘겨 보세요."><div class="world" id="w"><img class="bg" src="__BG__" alt=""><div class="board" style="left:{b1[0]:.2f}%;top:{b1[1]:.2f}%;width:{2.3*U:.2f}cqw;height:{1.25*U:.2f}cqw"><span id="bt"></span><b id="dd"></b><span id="bn"></span></div><div class="sign" style="left:{s1[0]:.1f}%;top:{s1[1]:.1f}%">콘텐츠제작부</div><div class="sign b" style="left:{s2[0]:.1f}%;top:{s2[1]:.1f}%">자료수집·리서치부</div></div></div><div class="roster" id="ro"></div></section><div class="side">{ap}{fd}</div></div>
{rep_win}
<div class="grid">{cmd}{nx}{ck}</div>
{foot}'''
t=t[:i]+world+t[j:]
rep('<button class="btn" id="pause" disabled>','<button class="btn" id="pause">')
rep('출근 전이에요. 시작을 누르면 하루가 흘러가요.','지금은 각자 자유롭게 움직이고 있어요.')
rep('비서들이 걷고 이야기하는 모습은 연출이에요.','비서들이 움직이고 이야기하는 모습은 연출이에요.')
# scripts
rep('<dialog id="dlg"',doc+'<dialog id="dlg"')
rep("D.onclick=e=>{if(e.target===D)D.close()};","D.onclick=e=>{if(e.target===D)D.close()};{const V=$('doc');$('rd').onclick=()=>V.showModal();V.querySelector('.x').onclick=()=>V.close();V.onclick=e=>{if(e.target===V)V.close()}}")
rep('const IMG=__IMG__,POS=__POS__,','const IMG=__IMG__,SHEET=__SHEET__,')
rep(",calm=matchMedia('(prefers-reduced-motion:reduce)').matches;",';')
cut('// 사무실에 비서 앉히기','const tick=','')
cut('// 말풍선, 소식, 이동',"const PH=['출근'",'')
js=open('mini.js',encoding='utf-8').read()
cut('async function dayRun(){','// 지시창',js)
cut('if(!e.out&&$(','};\n$(\'f\')',"if(!flow){bubble(k,e.hi);const b=e.bub;setTimeout(()=>{if(e.bub===b)unb(k)},3500)}")
for k,v in {'__REP__':json.dumps({'date':rdate,'items':[{'t':a,'s':s} for a,s,_ in items]},ensure_ascii=False).replace('<','\\u003c'),'__IMG__':json.dumps(img),'__SHEET__':json.dumps(sheet),'__OBJ__':json.dumps(obj),'__VH__':str(VH),'__BG__':uri(Image.open('out/minia.png').convert('RGBA'),88),'__DATA__':json.dumps(json.load(open('schedule.json',encoding='utf-8')),ensure_ascii=False).replace('<','\\u003c'),'__READ__':'12월 17일'}.items(): t=t.replace(k,v)
open(sys.argv[1],'w',encoding='utf-8',newline='\n').write(t); print(len(t)//1024,'KB')
