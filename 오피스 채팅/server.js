// 하쿠 AI OFFICE 오피스 채팅 서버. 설치할 것 없이 Node만으로 돈다.
// 실행: node server.js   (주소: http://localhost:3300)
//
// 사람(브라우저)과 AI 에이전트는 똑같은 주소로 들어오고, 움직이고, 말한다.
//   POST /api/join   {name, avatar, kind:"human"|"ai", room?, x?, y?}  -> {id, token, me}
//   POST /api/move   {token, x, y}        가고 싶은 자리(칸 단위). 서버가 벽·가구를 확인해 실제 자리를 정한다
//   POST /api/walk   {token, dx, dy, ms}  방향으로 ms 동안 걷기 (AI가 쓰기 쉬운 방식)
//   POST /api/say    {token, text}        말하기 (머리 위 말풍선 + 오른쪽 채팅 목록)
//   POST /api/typing {token, on}          입력 중 표시 켜기/끄기 (머리 위에 … 말풍선)
//   POST /api/ping   {token}              자리 지키기
//   POST /api/leave  {token}              퇴장
//   GET  /api/state                       지금 있는 사람, 최근 채팅, 지도
//   GET  /api/events?token=...            실시간 소식 (Server-Sent Events)
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');
const WORLD = require('./public/world.js');

const PORT = +process.env.PORT || 3300;
const PUB = path.join(__dirname, 'public');
const LOG = path.join(__dirname, 'data', 'messages.json');
const KEEP = 500;          // 저장해 두는 채팅 수
const IDLE = 90 * 1000;    // 실시간 연결 없이 이 시간 동안 요청이 없으면 퇴장 (AI)
const GRACE = 15 * 1000;   // 브라우저를 닫은 뒤 이 시간이 지나면 퇴장 (새로고침은 그 안에 돌아온다)

fs.mkdirSync(path.dirname(LOG), { recursive: true });
let messages = [];
try { messages = JSON.parse(fs.readFileSync(LOG, 'utf8')); } catch (e) {}
let saveTimer = null;
const saveLog = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => fs.writeFile(LOG, JSON.stringify(messages.slice(-KEEP)), () => {}), 300); };

const users = new Map();   // id -> 사용자
const byToken = new Map(); // token -> id
const streams = new Set(); // 실시간 연결

const pub = u => ({ id: u.id, name: u.name, avatar: u.avatar, kind: u.kind, x: u.x, y: u.y, dir: u.dir, room: u.room, typing: !!u.typing });
const send = (res, data) => res.write(`data: ${JSON.stringify(data)}\n\n`);
const broadcast = (type, data) => { for (const s of streams) send(s.res, { type, ...data }); };
const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const tag = u => u.name + (u.kind === 'ai' ? '(AI)' : '');

function join(body) {
  const name = clean(body.name, WORLD.LIMITS.name);
  if (!name) throw [400, '이름을 써 주세요.'];
  const kind = body.kind === 'ai' ? 'ai' : 'human';
  const ids = WORLD.AVATARS.map(a => a.id);
  const avatar = ids.includes(body.avatar) ? body.avatar : ids[Math.floor(Math.random() * ids.length)];
  // 자리를 콕 집어 오면(빈 바닥일 때만) 그 자리에서 시작해요. 직원이 책상에 앉을 때 써요.
  const p = (isFinite(body.x) && isFinite(body.y) && !WORLD.hits(+body.x, +body.y)) ? { x: +body.x, y: +body.y } : WORLD.spawn(body.room);
  const u = { id: crypto.randomUUID().slice(0, 8), token: crypto.randomBytes(18).toString('hex'), name, avatar, kind, x: p.x, y: p.y, dir: 1, room: WORLD.roomAt(p.x, p.y), seen: Date.now(), moved: Date.now(), streams: 0, everStreamed: false };
  users.set(u.id, u); byToken.set(u.token, u.id);
  broadcast('join', { user: pub(u) });
  system(`${tag(u)} 님이 들어왔어요.`);
  return { id: u.id, token: u.token, me: pub(u) };
}

function leave(u, why = '나갔어요') {
  if (!users.has(u.id)) return;
  clearInterval(u.walking);
  users.delete(u.id); byToken.delete(u.token);
  broadcast('leave', { id: u.id });
  system(`${tag(u)} 님이 ${why}.`);
}

// 화면에서 보이는 방향: 0 오른쪽 아래, 1 왼쪽 아래, 2 왼쪽 위, 3 오른쪽 위
function dirOf(dx, dy, old) {
  const sx = dx - dy, sy = dx + dy;
  if (Math.abs(sx) < 1e-6 && Math.abs(sy) < 1e-6) return old;
  if (sy > 1e-6) return sx >= 0 ? 0 : 1;
  if (sy < -1e-6) return sx <= 0 ? 2 : 3;
  return sx > 0 ? (old === 3 ? 3 : 0) : (old === 2 ? 2 : 1);
}

function moveTo(u, tx, ty) {
  if (!Number.isFinite(+tx) || !Number.isFinite(+ty)) throw [400, '자리를 숫자로 보내 주세요.'];
  const now = Date.now();
  const allowed = WORLD.SPEED * Math.min(1, (now - u.moved) / 1000) * 1.6 + .15; // 흐른 시간만큼만 갈 수 있다
  const to = WORLD.step(u, { x: +tx, y: +ty }, allowed);
  u.dir = dirOf(to.x - u.x, to.y - u.y, u.dir);
  u.x = to.x; u.y = to.y; u.moved = now; u.room = WORLD.roomAt(u.x, u.y);
  broadcast('move', { id: u.id, x: u.x, y: u.y, dir: u.dir, room: u.room });
  return pub(u);
}

// AI용: 방향(dx, dy 칸 단위)으로 ms 동안 걷기. 조금씩 나눠 움직여 다른 화면에서도 걷는 것처럼 보인다.
function walk(u, dx, dy, ms) {
  const d = Math.hypot(dx, dy);
  if (!d) throw [400, '걸을 방향(dx, dy)을 보내 주세요.'];
  const total = Math.max(0, Math.min(5000, +ms || 600)), ux = dx / d, uy = dy / d, tick = 80;
  let done = 0;
  clearInterval(u.walking);
  u.walking = setInterval(() => {
    if (!users.has(u.id) || done >= total) return clearInterval(u.walking);
    done += tick; u.moved = Date.now() - tick;
    const dist = WORLD.SPEED * tick / 1000;
    moveTo(u, u.x + ux * dist, u.y + uy * dist);
  }, tick);
  return { walking: true, ms: total };
}

function say(u, text) {
  // 채팅은 줄바꿈을 살려요 (직원이 쓴 원고·목록이 한 줄로 뭉개지지 않게)
  text = String(text ?? '').replace(/\r/g, '').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, WORLD.LIMITS.text);
  if (!text) throw [400, '내용을 써 주세요.'];
  const m = { id: crypto.randomUUID().slice(0, 8), from: u.id, name: u.name, kind: u.kind, avatar: u.avatar, room: u.room, text, at: Date.now() };
  messages.push(m); if (messages.length > KEEP * 2) messages = messages.slice(-KEEP); saveLog();
  if (u.typing) { u.typing = false; broadcast('typing', { id: u.id, on: false }); }
  broadcast('say', { message: m });
  return m;
}

function system(text) {
  const m = { id: crypto.randomUUID().slice(0, 8), from: null, name: '오피스', kind: 'system', text, at: Date.now() };
  messages.push(m); saveLog();
  broadcast('say', { message: m });
}

const state = () => ({ users: [...users.values()].map(pub), messages: messages.slice(-200) });

setInterval(() => {
  const now = Date.now();
  for (const u of users.values()) if (u.streams === 0 && now - u.seen > (u.everStreamed ? GRACE : IDLE)) leave(u, '자리를 비워 나갔어요');
}, 5000);
setInterval(() => { for (const s of streams) s.res.write(': keep\n\n'); }, 20000);

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png' };

function readBody(req) {
  return new Promise((ok, no) => {
    let b = '';
    req.on('data', c => { b += c; if (b.length > 20000) { no([413, '너무 길어요.']); req.destroy(); } });
    req.on('end', () => { try { ok(b ? JSON.parse(b) : {}); } catch (e) { no([400, 'JSON 형식이 아니에요.']); } });
  });
}
const json = (res, code, data) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(data)); };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname === '/api/state') return json(res, 200, state());

    if (url.pathname === '/api/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
      const u = users.get(byToken.get(url.searchParams.get('token')));
      const s = { res };
      streams.add(s); if (u) { u.streams++; u.everStreamed = true; u.seen = Date.now(); }
      send(res, { type: 'hello', ...state() });
      req.on('close', () => { streams.delete(s); if (u) { u.streams--; u.seen = Date.now(); } });
      return;
    }

    if (req.method === 'POST' && url.pathname.startsWith('/api/')) {
      const body = await readBody(req);
      const act = url.pathname.slice(5);
      if (act === 'join') return json(res, 200, join(body));
      const u = users.get(byToken.get(body.token));
      if (!u) throw [401, '입장 정보가 없어요. 다시 입장해 주세요.'];
      u.seen = Date.now();
      if (act === 'move') return json(res, 200, moveTo(u, body.x, body.y));
      if (act === 'walk') return json(res, 200, walk(u, +body.dx || 0, +body.dy || 0, body.ms));
      if (act === 'say') return json(res, 200, say(u, body.text));
      if (act === 'typing') { u.typing = !!body.on; broadcast('typing', { id: u.id, on: u.typing }); return json(res, 200, { ok: true }); }
      if (act === 'ping') return json(res, 200, pub(u));
      if (act === 'leave') { leave(u); return json(res, 200, { ok: true }); }
      throw [404, '없는 기능이에요.'];
    }

    let p = decodeURIComponent(url.pathname);
    if (p === '/') p = '/index.html';
    const f = path.join(PUB, path.normalize(p).replace(/^([/\\])+/, ''));
    if (!f.startsWith(PUB + path.sep)) throw [403, '안 돼요.'];
    fs.readFile(f, (err, data) => {
      if (err) { res.writeHead(404); return res.end('없어요'); }
      res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' });
      res.end(data);
    });
  } catch (e) {
    const [code, msg] = Array.isArray(e) ? e : [500, '서버 오류가 났어요.'];
    if (!Array.isArray(e)) console.error(e);
    json(res, code, { error: msg });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  const lan = Object.values(os.networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && !i.internal).map(i => `http://${i.address}:${PORT}`);
  console.log(`하쿠 AI OFFICE 오피스 채팅이 열렸어요: http://localhost:${PORT}`);
  if (lan.length) console.log(`같은 와이파이의 다른 기기에서: ${lan.join(' , ')}`);
});
