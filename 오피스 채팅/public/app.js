// 하쿠 AI OFFICE 오피스 채팅 화면. 사람도 AI와 똑같은 /api 주소로 입장·이동·말하기를 한다.
(function () {
  const $ = id => document.getElementById(id);
  const { AVATARS, ROOMS, SPEED } = WORLD;
  const ROOM = Object.fromEntries(ROOMS.map(r => [r.id, r.name]));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const face = id => `img/${AVATARS.some(a => a.id === id) ? id : 'sawon'}_face.png`;

  // ---- 대한민국 시간 ----
  const KST = { timeZone: 'Asia/Seoul' };
  const fDay = new Intl.DateTimeFormat('ko-KR', { ...KST, year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });
  const fMD = new Intl.DateTimeFormat('ko-KR', { ...KST, month: 'numeric', day: 'numeric' });
  const fTime = new Intl.DateTimeFormat('ko-KR', { ...KST, hour: '2-digit', minute: '2-digit', hour12: false });
  const fKey = new Intl.DateTimeFormat('en-CA', { ...KST, year: 'numeric', month: '2-digit', day: '2-digit' });
  const fShort = new Intl.DateTimeFormat('ko-KR', { ...KST, month: 'long', day: 'numeric', weekday: 'short' });
  const tick = () => { const n = Date.now(); $('clk').textContent = fTime.format(n); $('clkd').textContent = fShort.format(n); };
  tick(); setInterval(tick, 10000);

  // ---- 서버와 이야기하기 (사람·AI 공통 방식) ----
  async function api(path, body) {
    const r = await fetch('/api/' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(d.error || '오류'), { status: r.status });
    return d;
  }

  let me = null, token = null, es = null, target = null;
  const people = new Map();
  const keys = new Set();

  // ---- 입장 화면 ----
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('office-me') || '{}'); } catch (e) {}
  // 하쿠는 직원과 겹치지 않는 '동그란 안경' 캐릭터로, 이름은 항상 하쿠로 시작해요
  let pick = ['juim', 'rjuim'].includes(saved.avatar) ? saved.avatar : 'juim'; // 직원 6명 캐릭터는 고른 적이 있어도 쓰지 않아요
  $('name').value = '하쿠';
  const goLabel = () => { const n = $('name').value.trim(); $('goBtn').textContent = n ? `${n}로 입장하기` : '입장하기'; };
  $('name').addEventListener('input', goLabel);
  $('avs').innerHTML = AVATARS.map(a => `<button type="button" data-av="${a.id}" aria-pressed="${a.id === pick}" aria-label="${esc(a.name)}"><img src="${face(a.id)}" alt=""><span>${esc(a.name)}</span></button>`).join('');
  AVATARS.forEach(a => DRAW.sheet(a.id)); // 걷기 그림 미리 불러오기
  $('avs').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    pick = b.dataset.av; for (const x of $('avs').children) x.setAttribute('aria-pressed', x === b);
  });
  $('enterForm').addEventListener('submit', async e => {
    e.preventDefault();
    const name = $('name').value.trim();
    if (!name) { $('enterErr').textContent = '이름을 써 주세요.'; return; }
    $('goBtn').disabled = true; $('enterErr').textContent = '';
    try {
      const r = await api('join', { name, avatar: pick, kind: 'human', room: 'ceo' });
      try { localStorage.setItem('office-me', JSON.stringify({ name, avatar: pick })); sessionStorage.setItem('office-token', r.token); } catch (e) {}
      start(r);
    } catch (err) { $('enterErr').textContent = err.message || '입장하지 못했어요.'; }
    $('goBtn').disabled = false;
  });

  function start(r) {
    token = r.token; me = { ...r.me, dx: r.me.x, dy: r.me.y, me: true, seed: Math.random() * 4000 };
    people.set(me.id, me);
    $('enter').hidden = true;
    connect(); cv.focus();
  }
  // 새로고침해도 15초 안이면 같은 자리로 돌아온다
  (async () => {
    let t = null; try { t = sessionStorage.getItem('office-token'); } catch (e) {}
    if (t) { try { const u = await api('ping', { token: t }); return start({ token: t, me: u }); } catch (e) {} }
    $('goBtn').focus();
  })();

  // ---- 실시간 소식 ----
  function connect() {
    if (es) es.close();
    es = new EventSource('/api/events?token=' + encodeURIComponent(token));
    es.onopen = () => { $('conn').textContent = '● 연결됨'; };
    es.onerror = () => { $('conn').textContent = '다시 연결하는 중…'; };
    es.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.type === 'hello') {
        if (!m.users.some(u => u.id === me.id)) { // 서버가 나를 잊었으면 다시 입장
          es.close(); try { sessionStorage.removeItem('office-token'); } catch (e) {}
          people.clear(); me = null; $('enter').hidden = false; $('enterErr').textContent = '연결이 끊겨서 다시 입장해야 해요.'; return;
        }
        for (const id of [...people.keys()]) if (id !== me.id && !m.users.some(u => u.id === id)) people.delete(id);
        for (const u of m.users) upsert(u);
        $('log').innerHTML = ''; lastDay = ''; for (const msg of m.messages) addMsg(msg);
        $('log').scrollTop = $('log').scrollHeight;
      }
      if (m.type === 'join') upsert(m.user);
      if (m.type === 'leave') people.delete(m.id);
      if (m.type === 'move') {
        const u = people.get(m.id); if (!u) return;
        u.room = m.room;
        if (u === me) { if (Math.hypot(u.x - m.x, u.y - m.y) > 1.5) { u.x = u.dx = m.x; u.y = u.dy = m.y; } }
        else { u.x = m.x; u.y = m.y; u.dir = m.dir; u.lastMove = performance.now(); }
      }
      if (m.type === 'typing') { const u = people.get(m.id); if (u) u.typing = m.on; }
      if (m.type === 'say') {
        addMsg(m.message);
        const u = people.get(m.message.from); if (u) { u.typing = false; u.bubble = { text: m.message.text, at: performance.now() }; }
      }
      renderPeople();
    };
  }
  function upsert(u) {
    const old = people.get(u.id);
    if (old) { Object.assign(old, { name: u.name, avatar: u.avatar, kind: u.kind, room: u.room, typing: u.typing }); if (old !== me) { old.x = u.x; old.y = u.y; old.dir = u.dir; } return; }
    people.set(u.id, { ...u, dx: u.x, dy: u.y, bubble: null, seed: Math.random() * 4000 });
  }

  // ---- 채팅 목록 ----
  let lastDay = '';
  function addMsg(m) {
    const log = $('log'), stick = log.scrollHeight - log.scrollTop - log.clientHeight < 80;
    const day = fKey.format(m.at);
    if (day !== lastDay) { lastDay = day; log.insertAdjacentHTML('beforeend', `<div class="day">${esc(fDay.format(m.at))}</div>`); }
    if (m.kind === 'system') log.insertAdjacentHTML('beforeend', `<div class="msg sys">${esc(fTime.format(m.at))} · ${esc(m.text)}</div>`);
    else log.insertAdjacentHTML('beforeend', `<div class="msg${me && m.from === me.id ? ' mine' : ''}"><img src="${face(m.avatar)}" alt=""><div class="bd"><div class="top"><b>${esc(m.name)}</b>${m.kind === 'ai' ? '<span class="tag">AI</span>' : ''}<span class="room">${esc(ROOM[m.room] || '')}</span><time datetime="${new Date(m.at).toISOString()}">${esc(fMD.format(m.at))} ${esc(fTime.format(m.at))}</time></div><p>${esc(m.text)}</p></div></div>`);
    if (stick || (me && m.from === me.id)) log.scrollTop = log.scrollHeight;
  }
  function renderPeople() {
    const list = [...people.values()];
    $('count').textContent = `채팅 · 지금 ${list.length}명`;
    $('people').innerHTML = list.map(u => `<span class="${u.kind === 'ai' ? 'ai' : ''}"><img src="${face(u.avatar)}" alt="">${esc(u.name)}${u.kind === 'ai' ? ' <i>AI</i>' : ''} · ${esc(ROOM[WORLD.roomAt(u.x, u.y)])}</span>`).join('');
    if (me) $('where').textContent = '📍 ' + ROOM[WORLD.roomAt(me.x, me.y)];
  }
  setInterval(() => { if (me) renderPeople(); }, 700);

  // ---- 말하기 ----
  const sayForm = $('sayForm'), sayInput = $('sayInput');
  const typing = on => { if (me && token) api('typing', { token, on }).catch(() => {}); };
  const openSay = () => { if (!me) return; sayForm.classList.add('on'); keys.clear(); sayInput.focus(); typing(true); };
  const closeSay = () => { if (sayForm.classList.contains('on')) typing(false); sayForm.classList.remove('on'); sayInput.value = ''; cv.focus(); };
  sayForm.addEventListener('submit', async e => {
    e.preventDefault();
    const text = sayInput.value.trim();
    if (!text) return closeSay();
    sayInput.value = '';
    try { await api('say', { token, text }); } catch (err) { if (err.status === 401) location.reload(); }
    closeSay();
  });
  sayInput.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== sayInput && sayForm.classList.contains('on')) closeSay(); }, 150));
  sayInput.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); closeSay(); } });

  // ---- 키보드: 화면 방향 그대로 (위 = 화면 위쪽) ----
  const MOVE = { ArrowUp: [-1, -1], ArrowDown: [1, 1], ArrowLeft: [-1, 1], ArrowRight: [1, -1] };
  for (const [k, v] of Object.entries({ w: 'ArrowUp', s: 'ArrowDown', a: 'ArrowLeft', d: 'ArrowRight', 'ㅈ': 'ArrowUp', 'ㄴ': 'ArrowDown', 'ㅁ': 'ArrowLeft', 'ㅇ': 'ArrowRight' })) { MOVE[k] = MOVE[v]; MOVE[k.toUpperCase()] = MOVE[v]; }
  addEventListener('keydown', e => {
    if (!me || !$('enter').hidden || document.activeElement === sayInput) return;
    if (e.key === 'Enter') { e.preventDefault(); openSay(); return; }
    if (MOVE[e.key]) { e.preventDefault(); keys.add(e.key); target = null; }
  });
  addEventListener('keyup', e => keys.delete(e.key));
  addEventListener('blur', () => keys.clear());
  function dirOf(dx, dy, old) {
    const sx = dx - dy, sy = dx + dy;
    if (Math.abs(sx) < 1e-6 && Math.abs(sy) < 1e-6) return old;
    if (sy > 1e-6) return sx >= 0 ? 0 : 1;
    if (sy < -1e-6) return sx <= 0 ? 2 : 3;
    return sx > 0 ? (old === 3 ? 3 : 0) : (old === 2 ? 2 : 1);
  }

  // ---- 화면과 카메라 ----
  const cv = $('map'), ctx = cv.getContext('2d');
  cv.tabIndex = 0;
  let dpr = 1, cx = 0, cy = 0; // cx, cy: 화면 원점(지도 0,0) 위치
  function resize() {
    const r = cv.getBoundingClientRect(); dpr = devicePixelRatio || 1;
    cv.width = Math.max(1, Math.round(r.width * dpr)); cv.height = Math.max(1, Math.round(r.height * dpr));
    // 화면이 넓으면 오피스 전체가 보이게, 좁으면 내 주변을 크게
    DRAW.setScale(1);
    const b = DRAW.bounds(), fit = Math.min((r.width - 16) / (b.x1 - b.x0), (r.height - 16) / (b.y1 - b.y0));
    DRAW.setScale(Math.max(fit, 22) * dpr); DRAW.reset();
  }
  function camera() {
    const b = DRAW.bounds(), bw = b.x1 - b.x0, bh = b.y1 - b.y0;
    const [fx, fy] = me ? DRAW.P(me.dx, me.dy, 1) : [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
    cx = bw <= cv.width ? (cv.width - bw) / 2 - b.x0 : Math.min(-b.x0, Math.max(cv.width - b.x1, cv.width / 2 - fx));
    cy = bh <= cv.height ? (cv.height - bh) / 2 - b.y0 : Math.min(-b.y0, Math.max(cv.height - b.y1, cv.height / 2 - fy));
  }
  new ResizeObserver(resize).observe(cv); resize();
  cv.addEventListener('pointerdown', e => {
    if (!me) return;
    const r = cv.getBoundingClientRect();
    target = DRAW.toWorld((e.clientX - r.left) * dpr - cx, (e.clientY - r.top) * dpr - cy);
    cv.focus();
  });

  let last = performance.now(), sentAt = 0, sentX = 0, sentY = 0, sending = false;
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (me) {
      let vx = 0, vy = 0;
      for (const k of keys) { vx += MOVE[k][0]; vy += MOVE[k][1]; }
      if (!vx && !vy && target) { vx = target.x - me.x; vy = target.y - me.y; if (Math.hypot(vx, vy) < .12) { target = null; vx = vy = 0; } }
      const len = Math.hypot(vx, vy);
      me.walking = len > 0;
      if (len) {
        const d = SPEED * dt, to = WORLD.step(me, { x: me.x + vx / len * d, y: me.y + vy / len * d }, d + 1e-4);
        if (target && to.x === me.x && to.y === me.y) target = null; // 막히면 멈춤
        me.dir = dirOf(vx, vy, me.dir);
        me.x = to.x; me.y = to.y;
      }
      me.dx = me.x; me.dy = me.y;
      if (!sending && now - sentAt > 70 && (me.x !== sentX || me.y !== sentY)) {
        sending = true; sentAt = now; sentX = me.x; sentY = me.y;
        api('move', { token, x: me.x, y: me.y }).catch(err => { if (err.status === 401) location.reload(); }).finally(() => { sending = false; });
      }
      if (now - (me.pinged || 0) > 30000) { me.pinged = now; api('ping', { token }).catch(() => {}); }
    }
    for (const u of people.values()) if (u !== me) {
      const k = 1 - Math.pow(.0004, dt);
      u.dx += (u.x - u.dx) * k; u.dy += (u.y - u.dy) * k;
      u.walking = Math.hypot(u.x - u.dx, u.y - u.dy) > .04 || now - (u.lastMove || 0) < 160;
    }
    camera();
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.setTransform(1, 0, 0, 1, Math.round(cx), Math.round(cy)); ctx.lineJoin = 'round';
    DRAW.scene(ctx, [...people.values()], now, me ? target : null);
    requestAnimationFrame(frame);
  }
  document.fonts && document.fonts.ready.then(() => DRAW.reset());
  requestAnimationFrame(frame);
})();
