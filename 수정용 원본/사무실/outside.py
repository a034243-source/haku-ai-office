"""Build 'OUTSIDE.HAKU OFFICE.html' (the @outside.haku base camp) next to 하쿠 AI OFFICE.html.
Reads: the newest OUTSIDE.HAKU/기획/*주간 기획.md, the shared outside-guide.md, out/osawon*.png, out/odaeri*.png,
and the finished 하쿠 AI OFFICE.html for its styles (so both brands look the same). Run after mini.py."""
import base64,io,json,re,glob,os,sys
from urllib.parse import quote
from PIL import Image
ROOT='../..'
def uri(path,size=None,q=86):
    im=Image.open(path)
    if size: im=im.resize((size,size),Image.LANCZOS)
    b=io.BytesIO(); im.save(b,'WEBP',quality=q,method=6); return 'data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()
IMG={k:uri(f'out/{k}.png',360) for k in ['osawon','odaeri']}
SHEET={k:uri(f'out/{k}mini.png',None,88) for k in ['osawon','odaeri']}

# 주간 기획: 가장 최근 파일
src=sorted(glob.glob(f'{ROOT}/OUTSIDE.HAKU/기획/*주간 기획.md'))[-1]
name=os.path.basename(src); year=int(name[:4]); md=open(src,encoding='utf-8-sig').read()
week=[]
for line in md.split('\n'):
    m=re.match(r'^\|\s*([월화수목금토일])\s+(\d+)/(\d+)\s*\|(.*)\|\s*$',line)
    if not m: continue
    c=[x.strip() for x in m[4].split('|')]
    head=c[2].split(' / ',1)
    week.append({'date':f'{year}-{int(m[2]):02d}-{int(m[3]):02d}','fmt':c[0],'pillar':c[1],'title':head[0],'hook':head[1].strip('"“”') if len(head)>1 else '','need':re.sub(r'\*\*','',c[3]),'aim':re.sub(r'\*\*','',c[4])})
dec=[]
sec=md.split('## 4. 하쿠가 정할 것',1)
for line in (sec[1] if len(sec)>1 else '').split('\n'):
    m=re.match(r'^\d+\.\s+\*\*(.+?)\*\*[:：]?\s*(.*)$',line)
    if m: dec.append({'t':m[1],'s':m[2]})
guide=open(f'{ROOT}/수정용 원본/비서/outside-content-daeri/references/outside-guide.md',encoding='utf-8').read()
pin_t=dict(re.findall(r'^(\d)\. (.+)$',guide.split('## 9.',1)[1].split('##',1)[0],re.M))
pin_s=dict(re.findall(r'^- (\d)번: (.+)$',guide,re.M))
pins=[{'n':n,'t':pin_t.get(n,''),'s':pin_s.get(n,'게시 전')} for n in sorted(pin_t)]
DATA={'week':week,'dec':dec,'pins':pins,'plan':'https://github.com/a034243-source/haku-ai-office/blob/main/'+quote('OUTSIDE.HAKU/기획/'+name)}

style=open(f'{ROOT}/하쿠 AI OFFICE.html',encoding='utf-8').read().split('<style>',1)[1].split('</style>',1)[0]
style=style.replace('.roster{display:grid;grid-template-columns:repeat(4,1fr)','.roster{display:grid;grid-template-columns:repeat(2,1fr)')  # OUTSIDE 직원은 2명
CSS=r'''
:root{--teal:#1F5E66;--orange:#E0732E;--sage:#8DAE95}
.title{background:linear-gradient(105deg,#fff 60%,#dcebe3)}.brand.o{background:var(--teal)}.clock{box-shadow:4px 4px 0 rgba(224,115,46,.45)}
.camp{position:relative;aspect-ratio:16/6.2;min-width:720px;overflow:hidden;container-type:inline-size}
.camp>svg{position:absolute;inset:0;width:100%;height:100%;display:block}
.camp .sign{position:absolute;z-index:2;transform:translate(-50%,-50%);padding:.15em .75em;border:2px solid var(--ink);border-radius:8px;background:var(--teal);color:#fff;font-weight:900;font-size:clamp(12px,1.5cqw,15px);white-space:nowrap}
.camp .note{position:absolute;z-index:2;left:58%;top:30%;transform:translate(-50%,-50%) rotate(-2deg);padding:.5em .9em;border:2px solid var(--ink);border-radius:8px;background:#FBF6EA;text-align:center;line-height:1.25;box-shadow:3px 3px 0 rgba(23,33,30,.18)}.camp .note b{display:block;font-size:clamp(15px,2.3cqw,24px);font-weight:900;color:var(--orange)}.camp .note span{font-size:clamp(11px,1.05cqw,13px);font-weight:700}
.st8{position:absolute;z-index:4;width:17%;aspect-ratio:1;border:0;padding:0;background:none;transform:translate(-50%,-94%)}
.st8 .sp{position:absolute;inset:0;background-size:400% 400%;background-repeat:no-repeat;filter:drop-shadow(0 5px 5px rgba(23,33,30,.22))}
.st8:before{content:"";position:absolute;inset:6% 26% 2%;border-radius:20px}.st8:focus-visible{outline:0}.st8:focus-visible:before{outline:3px solid var(--navy)}
.st8 .tag{position:absolute;left:50%;top:-2%;transform:translate(-50%,-50%);padding:0 8px;border:1.5px solid var(--ink);border-radius:99px;background:var(--teal);color:#fff;font-size:12px;font-weight:700;line-height:1.45;white-space:nowrap}.st8:hover .tag{background:var(--orange)}
.camp .say{position:absolute;z-index:9;transform:translate(-50%,-100%)}
.main2{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:14px;margin-top:14px;align-items:start}.col{display:grid;gap:14px;min-width:0}
.rows li{grid-template-columns:72px 1fr auto}.fmt{display:inline-block;margin-right:6px;padding:0 8px;border:1.5px solid var(--ink);border-radius:99px;font-size:12px;font-weight:700;background:#fff}.fmt.r{background:#f7d6c2}.fmt.p{background:#d9eadf}
.hk{display:block;margin-top:2px;font-weight:700}
.staff{display:grid;grid-template-columns:1fr 1fr;border-top:0}.staff .rs{border-left:1px solid var(--line)}.staff .rs:first-child{border-left:0}
.pins li{display:grid;grid-template-columns:26px 1fr auto;gap:10px;align-items:center;padding:7px 0;border-top:1px solid var(--line);font-size:14.5px}.pins li:first-child{border:0}.pins i{font-style:normal;display:grid;place-items:center;width:26px;height:26px;border:2px solid var(--ink);border-radius:50%;font-weight:900;font-size:13px;background:var(--cream)}
.dec li{padding:8px 0;border-top:1px solid var(--line);font-size:14.5px}.dec li:first-child{border:0}.dec small{display:block;color:var(--soft);font-size:13px;line-height:1.5}
@media(max-width:900px){.main2{grid-template-columns:minmax(0,1fr)}}
@media(max-width:680px){.camp{min-width:600px}.staff{grid-template-columns:1fr}.staff .rs{border-left:0;border-top:1px solid var(--line)}.staff .rs:first-child{border-top:0}}
'''
SVG='''<svg viewBox="0 0 1600 620" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe6ea"/><stop offset=".62" stop-color="#f6e7d4"/><stop offset="1" stop-color="#f9dcc4"/></linearGradient><linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f8f97"/><stop offset="1" stop-color="#1F5E66"/></linearGradient></defs>
<rect width="1600" height="620" fill="url(#sky)"/><circle cx="1240" cy="150" r="58" fill="#F4B860" opacity=".9"/>
<path d="M0 330 L170 190 L300 290 L450 150 L620 300 L760 220 L900 320 L900 620 L0 620Z" fill="#a9c7b2"/><path d="M380 205 L450 150 L520 210 L485 200 L450 215 L415 200Z" fill="#fff" opacity=".85"/>
<path d="M0 380 L120 300 L260 370 L400 270 L560 380 L700 330 L860 400 L1000 360 L1000 620 L0 620Z" fill="#7ea58a"/>
<rect x="980" y="355" width="620" height="120" fill="url(#sea)"/><path d="M990 382 q22 -10 44 0 t44 0 t44 0 M1160 410 q22 -10 44 0 t44 0 t44 0 M1380 380 q22 -10 44 0 t44 0 M1300 440 q22 -10 44 0 t44 0 t44 0" stroke="#d6eef0" stroke-width="5" fill="none" stroke-linecap="round"/>
<path d="M0 455 Q400 420 820 445 T1600 450 L1600 620 L0 620Z" fill="#b9d3a6"/><path d="M1020 452 Q1300 430 1600 446 L1600 620 L1040 620Z" fill="#f0dcb4"/>
<g transform="translate(250 455)"><path d="M-120 0 L0 -150 L120 0Z" fill="#E0732E" stroke="#17211e" stroke-width="5" stroke-linejoin="round"/><path d="M-28 0 L0 -150 L28 0Z" fill="#9c4a1c" stroke="#17211e" stroke-width="5" stroke-linejoin="round"/><path d="M0 -150 L0 -178" stroke="#17211e" stroke-width="5"/></g>
<g transform="translate(470 470)"><ellipse cx="0" cy="6" rx="52" ry="11" fill="#8a6a4a" opacity=".35"/><path d="M-34 4 L34 -10 M-34 -10 L34 4" stroke="#7a4a2a" stroke-width="11" stroke-linecap="round"/><path d="M-16 -8 Q0 -62 16 -8Z" fill="#F4B860" stroke="#17211e" stroke-width="4"/><path d="M-7 -9 Q0 -36 7 -9Z" fill="#C9402B"/></g>
<g transform="translate(700 488) skewX(-28)"><rect x="-70" y="-12" width="140" height="24" rx="8" fill="#B9A8D8" stroke="#17211e" stroke-width="4"/></g>
<g transform="translate(1420 470) rotate(-8)"><path d="M0 -175 Q30 -100 18 0 Q0 18 -18 0 Q-30 -100 0 -175Z" fill="#fff" stroke="#17211e" stroke-width="5"/><path d="M0 -168 L0 4" stroke="#E0732E" stroke-width="7"/></g>
<g transform="translate(925 470)"><rect x="-5" y="-150" width="10" height="150" fill="#8a5a34" stroke="#17211e" stroke-width="3"/></g>
</svg>'''

HTML=r'''<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>하쿠 AI OFFICE · OUTSIDE.HAKU</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700;900&display=swap">
<style>__STYLE__</style></head><body><div class="wrap">
<nav class="brands" aria-label="브랜드 고르기"><span class="lb">브랜드</span><a href="%ED%95%98%EC%BF%A0%20AI%20OFFICE.html">WOC.mag</a><a href="OUTSIDE.HAKU%20OFFICE.html" aria-current="page">OUTSIDE.HAKU</a><a href="https://claude.ai/artifact/LFnmpvs7mzDo6evppR3c4G" target="_blank" rel="noopener">정산 사무실 ↗</a><a class="askl" href="https://claude.ai/artifact/4ypAmsb4cDJuH1i9XaETf5" target="_blank" rel="noopener">질문방 열기 ↗</a></nav>
<div class="hero"><div class="card title"><h1>하쿠 AI OFFICE</h1><p><span class="brand o">OUTSIDE.HAKU</span>&ensp;@outside.haku 콘텐츠부에서 비서 두 명이 일하는 곳</p></div><div class="clock"><b id="ck"></b><span id="dt"></span></div></div>
<section class="win" style="--c:var(--teal);--t:#fff"><header><span>OUTSIDE.HAKU 베이스캠프</span><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span></header><div class="scroll" id="sc" tabindex="0" aria-label="베이스캠프 그림. 좁은 화면에서는 옆으로 넘겨 보세요." style="background:#f6e7d4"><div class="camp" id="camp">__SVG__<div class="sign" style="left:57.8%;top:52%">OUTSIDE.HAKU</div><div class="note"><span id="nt"></span><b id="nb"></b><span id="nn"></span></div></div></div>
<div class="body" style="padding:8px 14px"><p class="muted">비서를 누르면 프로필과 Claude에 붙여 넣을 지시문이 나와요. 움직임과 말풍선은 연출이에요.</p></div></section>
<div class="main2"><div class="col">
<section class="win" style="--c:#d9eadf"><header><span id="wk">주간 기획</span><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span></header><div class="body"><ul class="rows" id="wl"></ul><p class="muted foot"><a id="pl" target="_blank" rel="noopener">기획 파일 전체 보기</a></p></div></section>
<section class="win" style="--c:var(--amber)"><header><span>하쿠가 정할 것</span><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span></header><div class="body"><ul class="dec" id="dc"></ul></div></section>
</div><div class="col">
<section class="win" style="--c:var(--navy);--t:#fff"><header><span>대표 지시창</span><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span></header><div class="body"><p class="muted">시킬 일을 쓰면 담당 비서를 골라 Claude에 붙여 넣을 지시문으로 바꿔 드려요.</p><form class="ask" id="f"><input id="q" aria-label="시킬 일" placeholder="예: 다이빙 릴스 캡션 써줘"><button class="btn go">지시</button></form><div class="chips" id="chips"></div><div class="ans" id="ans" aria-live="polite"></div></div></section>
<section class="win" style="--c:var(--red);--t:#fff"><header><span>고정 게시물</span><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span></header><div class="body"><ul class="pins" id="pn"></ul><p class="muted foot">올리기 전에 행사별 맡은 범위, 규모 숫자, 사진 사용 허락을 확인해요.</p></div></section>
<section class="win"><header><span>콘텐츠부 직원</span><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span></header><div class="roster staff" id="ro"></div></section>
</div></div>
<p class="muted foot">지시문이 제대로 통하려면 ‘비서 설치 파일’ 폴더의 outside-content-sawon, outside-content-daeri 두 파일을 Claude에 먼저 추가해 주세요.</p>
</div><dialog id="dlg" aria-labelledby="dn"></dialog>
<script>
const IMG=__IMG__,SHEET=__SHEET__,DATA=__DATA__;
const $=s=>document.getElementById(s),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),WD='일월화수목금토';
const day=d=>new Date(d+'T00:00:00'),T0=()=>{const d=new Date();d.setHours(0,0,0,0);return d},md=d=>{d=d instanceof Date?d:day(d);return `${d.getMonth()+1}월 ${d.getDate()}일`};
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches,W=DATA.week;
const P={
 osawon:{n:'콘텐츠부 사원',c:'OUTSIDE 사원',job:'캡션과 릴스 원고',d:'현장 메모나 키워드로 하쿠 말투의 캡션, 릴스 대본, 캐러셀 원고를 써요. 확인 안 된 경험과 숫자는 [확인 필요]로 비워 둬요.',o:['이 메모로 캡션 써줘: ','이 영상으로 릴스 대본 써줘: ','고정 게시물 2번 캐러셀 원고 다듬어줘'],
  say:['캡션 첫 줄 고르는 중 👀','“같이 나가요 🤍” 말고 다른 마무리 찾는 중','[확인 필요] 칸 표시하는 중','릴스 자막 한 줄 쓰는 중','해시태그는 5개까지만!'],home:44,likes:[34,44,50]},
 odaeri:{n:'콘텐츠부 대리',c:'OUTSIDE 대리',job:'기획과 검수',d:'한 주에 릴스 2개와 게시물 1개를 기획하고, 올리기 전에 사실과 금지사항, 협찬 표기, 말투를 검수해요.',o:['이번 주 콘텐츠 3개 기획해줘. 릴스 2개, 게시물 1개.','이 원고 올려도 되는지 검수해줘: ','세 기둥이 고르게 돌고 있는지 점검해줘'],
  say:['이번 주는 릴스 2개, 게시물 1개','다이빙 영상 고르는 중 🌊','올리기 전에 숫자부터 확인!','하산 루틴은 촬영 필요 ⛰️','세 기둥 균형 보는 중'],home:76,likes:[68,76,84]}};
const IDS=['osawon','odaeri'];
const tick=()=>{const d=new Date();$('ck').textContent=d.toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit',hour12:false});$('dt').textContent=`${md(d)} ${WD[d.getDay()]}요일`};tick();setInterval(tick,5000);
{const r=W.filter(x=>x.fmt.includes('릴스')).length,p=W.length-r,n=W.find(x=>day(x.date)>=T0());$('nt').textContent='이번 주 계획';$('nb').textContent=`릴스 ${r} · 게시물 ${p}`;$('nn').textContent=n?`다음 ${md(n.date)} ${n.fmt}`:'새 기획을 기다려요'}
// 주간 기획
const OKM={},OK={get:d=>{if(d in OKM)return OKM[d];try{return localStorage.getItem('out-ok-'+d)==='1'}catch{return false}},set:(d,v)=>{OKM[d]=v;try{v?localStorage.setItem('out-ok-'+d,'1'):localStorage.removeItem('out-ok-'+d)}catch{}}};
if(W.length){$('wk').textContent=`주간 기획 · ${md(W[0].date)} 주`}$('pl').href=DATA.plan;
const drawW=()=>{$('wl').innerHTML=W.map(r=>{const d=day(r.date),ok=OK.get(r.date);return `<li><time>${d.getMonth()+1}.${d.getDate()} ${WD[d.getDay()]}</time><span><span class="fmt ${r.fmt.includes('릴스')?'r':'p'}">${esc(r.fmt)}</span>${esc(r.pillar)}<span class="hk">${esc(r.title)}</span><small>${esc(r.hook?('“'+r.hook+'”'):'')}${r.hook?' · ':''}필요: ${esc(r.need)} · 노리는 반응: ${esc(r.aim)}</small></span><span class="end"><button type="button" class="chk${ok?' ok':''}" data-up="${r.date}" aria-label="${md(r.date)} ${esc(r.title)} ${ok?'올림 표시 지우기':'올렸다고 표시하기'}">${ok?'✓ 올림':'체크하기'}</button></span></li>`}).join('')||'<li>기획이 아직 없어요. 대리에게 이번 주 기획을 맡겨 보세요.</li>'};drawW();
document.addEventListener('click',e=>{const b=e.target.closest('[data-up]');if(!b)return;const d=b.dataset.up;OK.set(d,!OK.get(d));drawW();document.querySelector(`[data-up="${d}"]`)?.focus()});
$('dc').innerHTML=DATA.dec.map(x=>`<li><b>${esc(x.t)}</b><small>${esc(x.s)}</small></li>`).join('')||'<li>지금 정할 것이 없어요.</li>';
$('pn').innerHTML=DATA.pins.map(x=>`<li><i>${x.n}</i><span>${esc(x.t)}</span><span class="st ${x.s.includes('게시 전')?'c':'a'}">${esc(x.s)}</span></li>`).join('');
// 복사
const copyText=async t=>{try{await navigator.clipboard.writeText(t);return true}catch{const a=document.createElement('textarea');a.value=t;a.style.cssText='position:fixed;opacity:0';(document.querySelector('dialog[open]')||document.body).append(a);a.select();let ok=false;try{ok=document.execCommand('copy')}catch{}a.remove();return ok}};
const cp=t=>`<button type="button" class="cp" data-c="${esc(t)}"><span>${esc(t)}</span><em>복사</em></button>`;
document.addEventListener('click',async e=>{const b=e.target.closest('.cp');if(!b)return;const ok=await copyText(b.dataset.c),m=b.querySelector('em');b.classList.toggle('ok',ok);m.textContent=ok?'복사됨':'직접 복사해 주세요';setTimeout(()=>{m.textContent='복사';b.classList.remove('ok')},2200)});
// 직원과 프로필
const D=$('dlg');
function open(k){const e=P[k];D.innerHTML=`<div class="win" style="--c:var(--teal);--t:#fff"><header><span>직원 프로필</span><button class="x" aria-label="닫기">✕</button></header><div class="body"><div class="who"><img src="${IMG[k]}" alt=""><div><h2 id="dn">${e.n}</h2><p>${e.d}</p></div></div><h3>Claude에 붙여 넣을 지시문</h3><div class="stack">${e.o.map(x=>cp(e.c+', '+x)).join('')}</div><p class="muted foot">‘: ’로 끝나는 지시문은 붙여 넣은 뒤 메모나 원고를 이어서 넣어요.</p></div></div>`;D.querySelector('.x').onclick=()=>D.close();if(!D.open)D.showModal()}
D.onclick=e=>{if(e.target===D)D.close()};
$('ro').innerHTML=IDS.map(k=>`<button class="rs" data-p="${k}"><img src="${IMG[k]}" alt=""><span><b>${P[k].n}</b><small>${P[k].job}</small></span></button>`).join('');
document.addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(b)open(b.dataset.p)});
// 지시창
const pickWho=t=>/기획|이번 ?주|다음 ?주|뭐 ?찍|무엇을 ?올|기둥|검수|올려도|점검|확인|고정 게시물 순서/.test(t)&&!/캡션|대본|원고 ?써|써 ?줘/.test(t)?'odaeri':'osawon';
const ask=t=>{t=t.trim();if(!t)return;const k=pickWho(t),e=P[k];$('ans').innerHTML=`<p class="muted"><b>${e.n}</b>에게 맡길게요. 복사해서 Claude에 붙여 넣으세요.</p>${cp(e.c+', '+t)}`};
$('f').onsubmit=e=>{e.preventDefault();ask($('q').value)};
$('chips').innerHTML=['이번 주 콘텐츠 기획해줘','이 메모로 캡션 써줘','이 원고 올려도 돼?','다이빙 릴스 대본 써줘'].map(x=>`<button type="button">${x}</button>`).join('');
$('chips').onclick=e=>{const b=e.target.closest('button');if(b){$('q').value=b.textContent;ask(b.textContent)}};
// 베이스캠프: 걷기와 말풍선
{const s=$('sc');s.scrollLeft=(s.scrollWidth-s.clientWidth)/2}
const camp=$('camp'),G=78;
IDS.forEach((k,i)=>{const e=P[k];e.x=e.home;e.dir=i?1:0;camp.insertAdjacentHTML('beforeend',`<button class="st8" id="c-${k}" style="left:${e.x}%;top:${G}%" aria-label="${e.n} 프로필 열기"><span class="sp" style="background-image:url(${SHEET[k]})"></span><span class="tag">${e.n.split(' ')[1]}</span></button>`);e.el=$('c-'+k);e.sp=e.el.firstChild;e.el.onclick=()=>open(k)});
const frame=(e,f)=>{e.sp.style.backgroundPosition=`${f*33.333}% ${e.dir*33.333}%`};IDS.forEach(k=>frame(P[k],0));
const say=(k,t)=>{const e=P[k];e.bub?.remove();const b=document.createElement('div');b.className='say';b.textContent=t;b.style.left=e.x+'%';b.style.top=(G-23)+'%';camp.append(b);e.bub=b;setTimeout(()=>{if(e.bub===b){b.remove();e.bub=null}},3200)};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function walk(k,to){const e=P[k];e.dir=to>e.x?0:1;let f=1,last=performance.now(),acc=0;while(Math.abs(to-e.x)>.3){await new Promise(r=>requestAnimationFrame(r));const n=performance.now(),dt=Math.min(n-last,60);last=n;e.x+=Math.sign(to-e.x)*Math.min(Math.abs(to-e.x),dt*.0075);acc+=dt;if(acc>170){acc=0;f=f===1?2:1}frame(e,f);e.el.style.left=e.x+'%';if(e.bub)e.bub.style.left=e.x+'%'}frame(e,0)}
async function life(k,i){const e=P[k];await wait(600+i*1400);let n=i;for(;;){const to=e.likes[(Math.random()*e.likes.length)|0];await walk(k,to);if(Math.random()<.8)say(k,e.say[n++%e.say.length]);await wait(3200+Math.random()*2600);if(Math.random()<.5){frame(e,3);await wait(160);frame(e,0)}}}
if(!calm)IDS.forEach((k,i)=>life(k,i));else IDS.forEach((k,i)=>setTimeout(()=>say(k,P[k].say[0]),400+i*900));
</script></body></html>'''
out=HTML.replace('__STYLE__',style+CSS).replace('__SVG__',SVG).replace('__IMG__',json.dumps({**IMG},ensure_ascii=False)).replace('__SHEET__',json.dumps(SHEET)).replace('__DATA__',json.dumps(DATA,ensure_ascii=False))
dst=sys.argv[1] if len(sys.argv)>1 else f'{ROOT}/OUTSIDE.HAKU OFFICE.html'
open(dst,'w',encoding='utf-8',newline='\n').write(out); print(f'{len(out)//1024} KB', len(week),'plans',len(dec),'decisions',len(pins),'pins')
