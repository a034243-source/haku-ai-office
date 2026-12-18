// WOC.mag·OUTSIDE.HAKU 직원 6명 출근 프로그램. (WOC.mag는 사원·대리만, 주임은 없어요)
// 직원은 사람과 같은 주소로 입장하고(kind: 'ai'), 자기 브랜드 사무실 책상에 앉아 있다가
// 이름을 부르거나(예: "OUTSIDE 사원, 캡션 써줘") 옆에 가서 말을 걸면 자기 업무 지침(SKILL.md)대로 답해요.
//
// 켜기:  node staff.js
// 답은 이 컴퓨터의 Claude Code(로그인한 계정)로 만들어요. 아래 둘 중 하나가 필요해요.
//   1) 터미널에서 Claude Code에 로그인해 둔 상태 (claude 명령, 또는 CLAUDE_BIN에 claude.exe 경로)
//   2) 환경 변수 ANTHROPIC_API_KEY (직접 넣어 주세요. 이 파일에는 쓰지 않아요)
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');

const BASE = process.env.OFFICE_URL || 'http://localhost:3300';
const SKILLS = path.join(__dirname, '..', '수정용 원본', '비서');
const MODEL = process.env.STAFF_MODEL || 'claude-sonnet-5-5';
const CHUNK = 1400;      // 채팅 한 번에 보내는 글자 수
const NEAR = 2.2;        // 이만큼 가까이서 말하면 이름을 안 불러도 답해요

// id(캐릭터), 이름표, 폴더, 브랜드, 부서, 직급, 앉는 자리, 웹 검색
const STAFF = [
  ['sawon',  'WOC 콘텐츠 사원',  'woc-content-sawon',   'woc',     '콘텐츠', '사원', 4.0, 13.3, false],
  ['daeri',  'WOC 콘텐츠 대리',  'woc-content-daeri',   'woc',     '콘텐츠', '대리', 6.9, 13.3, false],
  ['rsawon', 'WOC 리서치 사원',  'woc-research-sawon',  'woc',     '리서치', '사원', 4.0, 16.7, true],
  ['rdaeri', 'WOC 리서치 대리',  'woc-research-daeri',  'woc',     '리서치', '대리', 6.9, 16.7, true],
  ['osawon', 'OUTSIDE 사원',     'outside-content-sawon', 'outside', '콘텐츠', '사원', 14.0, 13.4, false],
  ['odaeri', 'OUTSIDE 대리',     'outside-content-daeri', 'outside', '콘텐츠', '대리', 16.6, 13.4, false],
].map(([avatar, name, folder, brand, dept, rank, x, y, web]) => ({ avatar, name, folder, brand, dept, rank, x, y, web, busy: false, queue: [] }));

const wait = ms => new Promise(r => setTimeout(r, ms));
async function post(p, body) {
  const r = await fetch(BASE + '/api/' + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || r.status);
  return d;
}

// ── 업무 지침 읽기 ────────────────────────────────────────────
function guide(s) {
  const dir = path.join(SKILLS, s.folder);
  let body = '';
  try { body = fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8').replace(/^---[\s\S]*?---\s*/, ''); } catch (e) { body = '(업무 지침 파일을 찾지 못했어요)'; }
  let refs = '';
  try { for (const f of fs.readdirSync(path.join(dir, 'references')).sort()) refs += `\n\n<기준 문서 이름="${f}">\n${fs.readFileSync(path.join(dir, 'references', f), 'utf8')}\n</기준 문서>`; } catch (e) {}
  const brand = s.brand === 'woc' ? 'WOC.mag(웰니스·아웃도어 매거진)' : 'OUTSIDE.HAKU(인스타그램 @outside.haku)';
  return `너는 하쿠 AI OFFICE ${brand}의 ${s.dept === '리서치' ? '리서치부' : (s.brand === 'woc' ? '콘텐츠제작부' : '콘텐츠부')} ${s.rank}다. 이름표는 "${s.name}".
지금은 '오피스 채팅'이라는 미니 사무실 채팅방에서 하쿠(대표)와 동료들과 함께 일하고 있다.
- 아래 업무 지침과 기준 문서대로 일한다. 확인되지 않은 사실은 지어내지 않는다.
- 채팅이므로 인사나 군더더기 없이 바로 답한다. 원고·기획안처럼 결과물을 달라고 하면 결과물 전체를 준다.
- 마크다운 표나 큰 제목(#)은 쓰지 않는다. 줄바꿈과 짧은 목록(-)만 쓴다.
- 쉬운 한국어로 쓴다.

<업무 지침>
${body}
</업무 지침>${refs}`;
}

// ── Claude 부르기 ─────────────────────────────────────────────
function findClaude() {
  if (process.env.CLAUDE_BIN) return process.env.CLAUDE_BIN;
  const base = path.join(os.homedir(), 'AppData', 'Local', 'Claude-Data');
  const found = [];
  const walk = (d, depth) => { if (depth > 5) return; let es = []; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; }
    for (const e of es) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, depth + 1); else if (e.name === 'claude.exe' && p.includes('claude-code')) found.push(p); } };
  walk(base, 0);
  if (found.length) return found.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
  return 'claude';
}
const CLAUDE = findClaude();

function askCli(system, prompt, web) {
  return new Promise((resolve, reject) => {
    const sp = path.join(os.tmpdir(), `office-staff-${process.pid}-${Math.random().toString(36).slice(2)}.txt`);
    fs.writeFileSync(sp, system);
    const args = ['-p', '--no-session-persistence', '--strict-mcp-config', '--system-prompt-file', sp, '--model', MODEL,
      '--tools', web ? 'WebSearch,WebFetch' : ''];
    if (web) args.push('--allowedTools', 'WebSearch,WebFetch');
    const ch = spawn(CLAUDE, args, { cwd: os.tmpdir(), windowsHide: true });
    let out = '', err = '';
    ch.stdout.on('data', d => out += d); ch.stderr.on('data', d => err += d);
    const kill = setTimeout(() => ch.kill(), 5 * 60e3);
    ch.on('error', e => { clearTimeout(kill); fs.rmSync(sp, { force: true }); reject(e); });
    ch.on('close', code => { clearTimeout(kill); fs.rmSync(sp, { force: true });
      const t = out.trim();
      if (/not logged in|please run \/login/i.test(t + err)) return reject(new Error('LOGIN'));
      if (code !== 0 && !t) return reject(new Error(err.trim().slice(0, 200) || 'Claude가 답하지 않았어요'));
      resolve(t); });
    ch.stdin.end(prompt);
  });
}

async function askApi(system, prompt, web) {
  const body = { model: MODEL, max_tokens: 4000, system, messages: [{ role: 'user', content: prompt }] };
  if (web) body.tools = [{ type: 'web_search_20250305', name: 'web_search', max_uses: 5 }];
  const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' }, body: JSON.stringify(body) });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error?.message || r.status);
  return d.content.filter(b => b.type === 'text').map(b => b.text).join('').trim();
}
const ask = (s, p, w) => process.env.ANTHROPIC_API_KEY ? askApi(s, p, w) : askCli(s, p, w);

// ── 누구에게 한 말인지 ───────────────────────────────────────
const norm = t => t.replace(/\s+/g, '').toLowerCase();
function addressed(text) {
  const t = norm(text);
  const rank = ['사원', '대리'].find(r => t.includes(r));
  if (!rank) return null;
  const outside = /outside|아웃사이드|오하쿠/.test(t);
  const research = /리서치|조사/.test(t);
  return STAFF.find(s => s.rank === rank && (outside ? s.brand === 'outside' : s.brand === 'woc' && (research ? s.dept === '리서치' : s.dept === '콘텐츠')
  )) || null;
}

// ── 실행 ──────────────────────────────────────────────────────
const people = new Map();   // id -> {name, kind, x, y}
const history = [];         // 최근 채팅 (대화 맥락용)

async function main() {
  console.log(`오피스 채팅(${BASE})에 직원 6명이 출근해요. Claude: ${process.env.ANTHROPIC_API_KEY ? 'API 키' : CLAUDE}`);
  for (const s of STAFF) {
    s.system = guide(s);
    const r = await post('join', { name: s.name, avatar: s.avatar, kind: 'ai', room: s.brand, x: s.x, y: s.y });
    s.token = r.token; s.id = r.me.id;
    await wait(300);
  }
  setInterval(() => STAFF.forEach(s => post('ping', { token: s.token }).catch(() => {})), 30e3);

  const st = await (await fetch(BASE + '/api/state')).json();
  for (const u of st.users || []) people.set(u.id, u);
  for (const m of (st.messages || []).slice(-15)) history.push(m);

  const bye = async () => { await Promise.all(STAFF.map(s => post('leave', { token: s.token }).catch(() => {}))); process.exit(0); };
  process.on('SIGINT', bye); process.on('SIGTERM', bye);
  listen();
  console.log('출근 완료! 끄려면 Ctrl+C');
}

async function listen() {
  const r = await fetch(`${BASE}/api/events?token=${STAFF[0].token}`);
  const dec = new TextDecoder(); let buf = '';
  try { for await (const chunk of r.body) {
    buf += dec.decode(chunk, { stream: true });
    let i;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const block = buf.slice(0, i); buf = buf.slice(i + 2);
      const data = (block.match(/^data: (.*)$/m) || [])[1];
      if (!data) continue;
      let d; try { d = JSON.parse(data); } catch (e) { continue; }
      const ev = d.type;
      if (ev === 'join') people.set(d.user.id, d.user);
      if (ev === 'leave') people.delete(d.id);
      if (ev === 'move') { const u = people.get(d.id); if (u) Object.assign(u, d); }
      if (ev === 'say') onSay(d.message);
    }
  } } catch (e) {}
  console.log('서버와 연결이 끊겼어요. 다시 켜 주세요.'); process.exit(1);
}

function onSay(m) {
  history.push(m); if (history.length > 30) history.shift();
  if (m.kind !== 'human') return;           // 직원끼리는 서로 답하지 않아요 (끝없는 대화 방지)
  let s = addressed(m.text);
  if (!s) {
    const u = people.get(m.from); if (!u) return;
    let best = null, bd = NEAR;
    for (const x of STAFF) { const me = people.get(x.id) || x; const d = Math.hypot(me.x - u.x, me.y - u.y); if (d < bd) { bd = d; best = x; } }
    s = best;
  }
  if (!s) return;
  s.queue.push(m); work(s);
}

async function work(s) {
  if (s.busy) return; s.busy = true;
  while (s.queue.length) {
    const m = s.queue.shift();
    await post('typing', { token: s.token, on: true }).catch(() => {});
    const ctx = history.filter(h => h.id !== m.id).slice(-12).map(h => `[${h.name}${h.kind === 'ai' ? '(AI)' : ''}] ${h.text}`).join('\n');
    const prompt = `최근 채팅:\n${ctx || '(없음)'}\n\n지금 ${m.name} 님이 너에게 한 말:\n${m.text}\n\n${s.name}으로서 답해.`;
    let reply;
    try { reply = await ask(s.system, prompt, s.web); }
    catch (e) {
      reply = e.message === 'LOGIN'
        ? '지금은 답할 수 없어요. 직원 프로그램을 켠 컴퓨터에서 Claude Code 로그인이 필요해요. (README의 "직원 출근" 참고)'
        : '답을 만드는 중에 문제가 생겼어요: ' + e.message;
      console.error(s.name, e.message);
    }
    if (!reply) reply = '(빈 답이 나왔어요. 한 번만 다시 말씀해 주세요.)';
    const parts = [];
    for (let rest = reply; rest.length; ) {
      if (rest.length <= CHUNK) { parts.push(rest); break; }
      let cut = rest.lastIndexOf('\n', CHUNK); if (cut < CHUNK * .5) cut = CHUNK;
      parts.push(rest.slice(0, cut).trim()); rest = rest.slice(cut).trim();
    }
    for (const p of parts) { await post('say', { token: s.token, text: p }).catch(e => console.error(s.name, e.message)); await wait(400); }
  }
  s.busy = false;
}

main().catch(e => { console.error('문제가 생겼어요:', e.message, '\n오피스 채팅 서버(node server.js)가 켜져 있는지 확인해 주세요.'); process.exit(1); });
