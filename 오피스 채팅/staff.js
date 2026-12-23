// 총괄 재무팀·WOC.mag·OUTSIDE.HAKU 직원 7명 출근 프로그램. (WOC.mag는 사원·대리만, 주임은 없어요)
// 직원은 사람과 같은 주소로 입장하고(kind: 'ai'), 자기 자리·커피바·동료 자리를 오가며 일해요.
// - 하쿠와 이야기하는 건 주로 대리예요. 이름을 안 불러도 대리가 하쿠 옆으로 와서 답해요.
// - 사원은 이름을 콕 집어 불렀을 때만, 결과물 위주로 짧게 답해요.
// - "회의"라고 하면 대리 넷이 대표실 회의 테이블로 모여 돌아가며 의견을 내요. "회의 끝"이면 흩어져요.
//
// 켜기:  node staff.js
// 답은 이 컴퓨터의 Claude Code(로그인한 계정)로 만들어요. 아래 둘 중 하나가 필요해요.
//   1) 터미널에서 Claude Code에 로그인해 둔 상태 (claude 명령, 또는 CLAUDE_BIN에 claude.exe 경로)
//   2) 환경 변수 ANTHROPIC_API_KEY (직접 넣어 주세요. 이 파일에는 쓰지 않아요)
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');
const WORLD = require('./public/world.js');

const BASE = process.env.OFFICE_URL || 'http://localhost:3300';
const SKILLS = path.join(__dirname, '..', '수정용 원본', '비서');
const MODEL = process.env.STAFF_MODEL || 'claude-sonnet-5-5';
const CHUNK = 1400;      // 채팅 한 번에 보내는 글자 수
const NEAR = 2.2;        // 이만큼 가까이서 말하면 이름을 안 불러도 답해요 (대리만)
const STEP = .24, TICK = 90;   // 걷는 속도: TICK ms마다 STEP 칸

// id(캐릭터), 이름표, 폴더, 브랜드, 부서, 직급, 내 자리, 웹 검색
const STAFF = [
  ['sawon',  'WOC 콘텐츠 사원',  'woc-content-sawon',   'woc',     '콘텐츠', '사원', 4.4, 13.35, false],
  ['daeri',  'WOC 콘텐츠 대리',  'woc-content-daeri',   'woc',     '콘텐츠', '대리', 7.3, 13.35, false],
  ['rsawon', 'WOC 리서치 사원',  'woc-research-sawon',  'woc',     '리서치', '사원', 4.4, 16.65, true],
  ['rdaeri', 'WOC 리서치 대리',  'woc-research-daeri',  'woc',     '리서치', '대리', 7.3, 16.65, true],
  ['osawon', 'OUTSIDE 사원',     'outside-content-sawon', 'outside', '콘텐츠', '사원', 14.0, 13.35, false],
  ['odaeri', 'OUTSIDE 대리',     'outside-content-daeri', 'outside', '콘텐츠', '대리', 16.6, 13.35, false],
  ['rjuim',  '재무팀 대리',      'haku-finance-daeri',  'hq',      '재무', '대리', 13.2, 9.25, false],   // 하쿠 AI OFFICE 총괄, 자리는 대표실
].map(([avatar, name, folder, brand, dept, rank, x, y, web]) => ({ avatar, name, folder, brand, dept, rank, home: { x, y }, x, y, web, busy: false, queue: [], walkId: 0, hold: 0 }));
const byAv = id => STAFF.find(s => s.avatar === id);

// 돌아다니는 곳 (모두 빈 바닥). 대리는 대표실에도 들러요.
const SPOTS = {
  lounge: [{ x: 5.2, y: 1.5 }, { x: 8.15, y: 1.45 }, { x: .6, y: 1.45 }, { x: 9.2, y: 6.6 }, { x: 2.0, y: 5.0 }],
  woc: [{ x: 1.2, y: 11.6 }, { x: 9.6, y: 12.6 }, { x: 5.9, y: 17.2 }],
  outside: [{ x: 19.3, y: 14.1 }, { x: 20.7, y: 14.4 }, { x: 20.4, y: 13.1 }, { x: 14.8, y: 16.4 }],
  hq: [{ x: 16.4, y: 8.9 }, { x: 19.9, y: 9.2 }],
  ceo: [{ x: 20.3, y: 7.6 }, { x: 13.3, y: 4.6 }],
};
// 대리 회의 자리 (회의 테이블 북쪽, 하쿠 책상과 테이블 사이)
const MEETING = { rjuim: { x: 13.9, y: 5.0 }, rdaeri: { x: 15.6, y: 5.0 }, daeri: { x: 17.35, y: 5.0 }, odaeri: { x: 19.1, y: 5.0 } };
const MEET_ORDER = ['rdaeri', 'odaeri', 'rjuim', 'daeri'];   // 마지막 WOC 콘텐츠 대리가 정리해요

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
  const brand = { woc: ' WOC.mag(웰니스·아웃도어 매거진)의', outside: ' OUTSIDE.HAKU(인스타그램 @outside.haku)의', hq: '(총괄)의' }[s.brand];
  const dept = s.brand === 'hq' ? '재무팀' : s.dept === '리서치' ? '리서치부' : s.brand === 'woc' ? '콘텐츠제작부' : '콘텐츠부';
  return `너는 하쿠 AI OFFICE${brand} ${dept} ${s.rank}다. 이름표는 "${s.name}".
지금은 '오피스 채팅'이라는 미니 사무실 채팅방에서 하쿠(대표)와 동료들과 함께 일하고 있다.
- 아래 업무 지침과 기준 문서대로 일한다. 확인되지 않은 사실은 지어내지 않는다.
- 채팅이므로 인사나 군더더기 없이 바로 답한다. 원고·기획안처럼 결과물을 달라고 하면 결과물 전체를 준다.
- 마크다운 표나 큰 제목(#)은 쓰지 않는다. 줄바꿈과 짧은 목록(-)만 쓴다.
- 쉬운 한국어로 쓴다.
${s.rank === '대리'
    ? '- 하쿠와 주로 이야기하는 사람은 너(대리)다. ' + (s.brand === 'hq' ? '재무팀에는 사원이 없으니 계산과 문구를 네가 직접 끝낸다.\n- 여기서는 노션을 읽거나 쓸 수 없다. 정산표를 봤거나 적었다고 말하지 말고, 정산표에 넣을 줄을 써 준다.' : '사원 몫의 결과물(캡션·원고 등)이 필요하면 사원에게 넘기지 말고 네가 직접 완성해서 준다.') + '\n- 하쿠가 정해야 할 것이 있으면 마지막 줄에 짧게 묻는다.'
    : '- 너는 사원이다. 말은 최소한으로 한다. 인사·설명·되묻기·의견 없이 요청받은 결과물만 준다. 결과물이 아닌 질문에는 한두 문장으로만 답한다.'}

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
// 사원은 '사원'이라고 콕 집어 부를 때만. 그 밖에는 대리가 받아요.
const norm = t => t.replace(/\s+/g, '').toLowerCase();
const lastDaeri = new Map();   // 사람 id -> 마지막으로 이야기한 대리
// 돈 이야기는 재무팀 대리가 받아요. 다른 대리나 사원을 콕 집어 불렀으면 그 직원이 받아요.
const MONEY = /정산|원천징수|3\.3%|8\.8%|세금|부가세|계산서|입금|미수금|줄돈|받을돈|원고료|촬영비|강사료/;
const NAMED = /(woc|매거진|콘텐츠|리서치|outside|아웃사이드|오하쿠)(대리|사원)/;
function addressed(text, from) {
  const t = norm(text);
  if (/재무/.test(t) || (MONEY.test(t) && !NAMED.test(t))) return byAv('rjuim');
  const outside = /outside|아웃사이드|오하쿠/.test(t), research = /리서치|조사/.test(t), woc = /woc|매거진/.test(t);
  const pick = rank => STAFF.find(s => s.rank === rank && (outside ? s.brand === 'outside' : s.brand === 'woc' && (research ? s.dept === '리서치' : s.dept === '콘텐츠')));
  if (t.includes('사원')) return pick('사원');
  if (t.includes('대리') || outside || research || woc) {
    if (!outside && !research && !woc && lastDaeri.get(from)) return lastDaeri.get(from); // "대리"만 부르면 이야기하던 대리
    return pick('대리');
  }
  return null;
}
const isMeeting = t => /회의/.test(t) && !/회의(를)?\s*(끝|마치|마칠|종료|그만)/.test(t);
const endsMeeting = t => /회의(를)?\s*(끝|마치|마칠|종료|그만)/.test(t);

// ── 걷기 ──────────────────────────────────────────────────────
// 서버는 벽·가구를 확인해요. 여기서는 길을 찾아 조금씩 나눠 걸어요. 새로 걷기 시작하면 이전 걷기는 멈춰요.
async function walkTo(s, to) {
  const id = ++s.walkId;
  const pts = WORLD.route(s, to);
  for (const p of pts) {
    while (Math.hypot(p.x - s.x, p.y - s.y) > .02) {
      if (s.walkId !== id) return false;
      const d = Math.hypot(p.x - s.x, p.y - s.y), k = Math.min(1, STEP / d);
      try { const r = await post('move', { token: s.token, x: s.x + (p.x - s.x) * k, y: s.y + (p.y - s.y) * k }); if (r.x === s.x && r.y === s.y) break; s.x = r.x; s.y = r.y; }
      catch (e) { return false; }
      await wait(TICK);
    }
  }
  return s.walkId === id;
}
async function face(s, dx, dy) { try { const r = await post('move', { token: s.token, x: s.x + dx, y: s.y + dy }); s.x = r.x; s.y = r.y; } catch (e) {} }

// 말 건 사람 옆 빈자리 (사람 주변 1.2칸 안에서 나와 가까운 쪽)
function beside(s, u) {
  let best = null, bd = 1e9;
  for (let a = 0; a < 16; a++) {
    const x = u.x + Math.cos(a / 16 * Math.PI * 2) * 1.2, y = u.y + Math.sin(a / 16 * Math.PI * 2) * 1.2;
    if (WORLD.hits(x, y)) continue;
    const d = Math.hypot(x - s.x, y - s.y); if (d < bd) { bd = d; best = { x, y }; }
  }
  return best;
}

// 평소: 자리에서 일하다가 가끔 커피바·동료 자리·다른 곳에 다녀와요
async function life(s) {
  await wait(2000 + Math.random() * 6000);
  for (;;) {
    if (s.busy || s.meeting || Date.now() < s.hold) { await wait(1500); continue; }
    const atHome = Math.hypot(s.x - s.home.x, s.y - s.home.y) < .3;
    let to;
    if (!atHome && Math.random() < .55) to = s.home;
    else {
      const pool = [...SPOTS.lounge, ...SPOTS[s.brand], ...STAFF.filter(o => o !== s && o.brand === s.brand).map(o => ({ x: o.home.x + .6, y: o.home.y + .35 }))];
      if (s.rank === '대리') pool.push(...SPOTS.ceo);
      to = pool[Math.floor(Math.random() * pool.length)];
      to = { x: to.x + (Math.random() - .5) * .4, y: to.y + (Math.random() - .5) * .3 };
    }
    await walkTo(s, to);
    const home = Math.hypot(s.x - s.home.x, s.y - s.home.y) < .3;
    if (home) await face(s, 0, -.01);   // 자리에서는 책상을 봐요
    await wait(home ? 18000 + Math.random() * 25000 : 5000 + Math.random() * 7000);
  }
}

// ── 실행 ──────────────────────────────────────────────────────
const people = new Map();   // id -> {name, kind, x, y}
const history = [];         // 최근 채팅 (대화 맥락용)
let meeting = null;         // { until } 회의 중이면

async function main() {
  console.log(`오피스 채팅(${BASE})에 직원 7명이 출근해요. Claude: ${process.env.ANTHROPIC_API_KEY ? 'API 키' : CLAUDE}`);
  for (const s of STAFF) {
    s.system = guide(s);
    const r = await post('join', { name: s.name, avatar: s.avatar, kind: 'ai', room: s.brand === 'hq' ? 'ceo' : s.brand, x: s.home.x, y: s.home.y });
    s.token = r.token; s.id = r.me.id; s.x = r.me.x; s.y = r.me.y;
    await wait(300);
  }
  STAFF.forEach(s => life(s));
  setInterval(() => { if (meeting && Date.now() > meeting.until) endMeeting(); }, 10e3);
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
  const u = people.get(m.from);
  if (endsMeeting(m.text)) { if (meeting) endMeeting(); return; }
  if (isMeeting(m.text) && !norm(m.text).includes('사원')) return startMeeting(m);   // "대리들 회의하자"
  let s = addressed(m.text, m.from);
  if (!s && meeting) return meetingRound(m);   // 회의 중에 이름 없이 한 말은 회의 안건이에요
  if (!s && u) {   // 가까이 있는 대리
    let bd = NEAR;
    for (const x of STAFF) if (x.rank === '대리') { const d = Math.hypot(x.x - u.x, x.y - u.y); if (d < bd) { bd = d; s = x; } }
  }
  if (!s && u) {   // 같은 방에 다른 사람이 없으면, 이야기하던 대리(처음엔 WOC 콘텐츠 대리)가 받아요
    const others = [...people.values()].filter(p => p.kind === 'human' && p.id !== u.id && WORLD.roomAt(p.x, p.y) === WORLD.roomAt(u.x, u.y));
    if (!others.length) s = lastDaeri.get(m.from) || byAv('daeri');
  }
  if (!s) return;
  if (s.rank === '대리') lastDaeri.set(m.from, s);
  s.queue.push(m); work(s);
}

function chunks(reply) {
  const parts = [];
  for (let rest = reply; rest.length; ) {
    if (rest.length <= CHUNK) { parts.push(rest); break; }
    let cut = rest.lastIndexOf('\n', CHUNK); if (cut < CHUNK * .5) cut = CHUNK;
    parts.push(rest.slice(0, cut).trim()); rest = rest.slice(cut).trim();
  }
  return parts;
}
async function answer(s, system, prompt) {
  try { return (await ask(system, prompt, s.web)) || '(빈 답이 나왔어요. 한 번만 다시 말씀해 주세요.)'; }
  catch (e) {
    console.error(s.name, e.message);
    return e.message === 'LOGIN'
      ? '지금은 답할 수 없어요. 직원 프로그램을 켠 컴퓨터에서 Claude Code 로그인이 필요해요. (README의 "직원 출근" 참고)'
      : '답을 만드는 중에 문제가 생겼어요: ' + e.message;
  }
}
async function speak(s, reply) { for (const p of chunks(reply)) { await post('say', { token: s.token, text: p }).catch(e => console.error(s.name, e.message)); await wait(400); } }
const recent = (skip) => history.filter(h => h.id !== skip).slice(-12).map(h => `[${h.name}${h.kind === 'ai' ? '(AI)' : ''}] ${h.text}`).join('\n');

async function work(s) {
  if (s.busy) return; s.busy = true;
  while (s.queue.length) {
    const m = s.queue.shift();
    // 말 건 사람 옆으로 걸어가면서 답을 만들어요 (회의 중이면 자리에서)
    const u = people.get(m.from), spot = !s.meeting && u && beside(s, u);
    const walking = spot ? walkTo(s, spot).then(ok => ok && face(s, (u.x - s.x) * .01, (u.y - s.y) * .01)) : Promise.resolve();
    await post('typing', { token: s.token, on: true }).catch(() => {});
    const prompt = `최근 채팅:\n${recent(m.id) || '(없음)'}\n\n지금 ${m.name} 님이 너에게 한 말:\n${m.text}\n\n${s.name}으로서 답해.`;
    const [reply] = await Promise.all([answer(s, s.system, prompt), walking]);
    await speak(s, reply);
  }
  s.hold = Date.now() + 40e3;   // 답한 뒤 잠깐은 그 자리에 있어요 (이어서 이야기할 수 있게)
  s.busy = false;
}

// ── 대리 회의 ─────────────────────────────────────────────────
async function startMeeting(m) {
  const first = !meeting;
  meeting = { until: Date.now() + 10 * 60e3 };
  const ds = MEET_ORDER.map(byAv);
  if (first) {
    ds.forEach(s => { s.meeting = true; });
    await Promise.all(ds.map(s => walkTo(s, MEETING[s.avatar]).then(() => face(s, 0, .01))));
  }
  return meetingRound(m);
}
async function meetingRound(m) {
  meeting.until = Date.now() + 10 * 60e3;
  if (meeting.running) { meeting.next = m; return; }
  meeting.running = true;
  const ds = MEET_ORDER.map(byAv), said = [];
  for (const s of ds) {
    s.busy = true;
    await post('typing', { token: s.token, on: true }).catch(() => {});
    const last = s === ds[ds.length - 1];
    const prompt = `지금은 대표실에서 하는 대리 회의야. 참석: 하쿠(대표), WOC 리서치 대리, OUTSIDE 대리, 재무팀 대리, WOC 콘텐츠 대리. 사원은 참석하지 않아.
OUTSIDE.HAKU는 WOC.mag와 엮지 않고 따로 운영해. 네 브랜드·부서 입장에서만 말해.

최근 채팅:
${recent(m.id) || '(없음)'}

하쿠가 회의에서 한 말:
${m.text}
${said.length ? `\n앞 사람들 의견:\n${said.join('\n')}\n` : ''}
${s.name}으로서 ${last ? '네 의견을 짧게 말하고, 회의 내용을 3줄로 정리한 뒤 하쿠가 정할 것을 한 줄로 물어.' : '네 의견과 제안을 3~5줄로 말해. 앞 사람과 같은 말은 반복하지 마.'}`;
    const reply = await answer(s, s.system, prompt);
    said.push(`[${s.name}] ${reply}`);
    await speak(s, reply);
    s.busy = false;
  }
  meeting.running = false;
  if (meeting.next) { const n = meeting.next; meeting.next = null; return meetingRound(n); }
}
function endMeeting() {
  meeting = null;
  for (const s of MEET_ORDER.map(byAv)) { s.meeting = false; s.hold = 0; walkTo(s, s.home); }
}

main().catch(e => { console.error('문제가 생겼어요:', e.message, '\n오피스 채팅 서버(node server.js)가 켜져 있는지 확인해 주세요.'); process.exit(1); });
