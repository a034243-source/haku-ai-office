// 하쿠 AI OFFICE 지도와 움직임 규칙. 서버와 화면이 같은 파일을 쓴다.
// 단위는 바닥 타일 한 칸. 사람과 AI 모두 이 규칙대로만 움직인다.
(function (root) {
  const W = 22, D = 18;              // 오피스 가로(x)·세로(y) 칸 수
  const R = 0.3;                     // 아바타 크기(부딪힘 판정)
  const SPEED = 3.6;                 // 1초에 걷는 칸 수
  const MX = 12, MY = 10;            // 방을 나누는 벽 위치
  const T = 0.22;                    // 안쪽 벽 두께

  const ROOMS = [
    { id: 'lounge',  name: '휴게실',            x: 0,  y: 0,  w: MX,     d: MY,     floor: 'wood',   wallL: '#f1ebe1', wallR: '#f5f0e8' },
    { id: 'ceo',     name: '대표실',            x: MX, y: 0,  w: W - MX, d: MY,     floor: 'carpet', wallL: '#f1ebe1', wallR: '#f5f0e8' },
    { id: 'woc',     name: 'WOC.mag 사무실',     x: 0,  y: MY, w: MX,     d: D - MY, floor: 'woc',    wallL: '#f1ebe1', wallR: '#f5f0e8' },
    { id: 'outside', name: 'OUTSIDE.HAKU 사무실', x: MX, y: MY, w: W - MX, d: D - MY, floor: 'deck',   wallL: '#f1ebe1', wallR: '#f5f0e8' },
  ];

  // 안쪽 벽 (문 자리는 비워 둔다). h는 보이는 높이.
  const walls = [
    { x: MX - T / 2, y: 0,    w: T, d: 3.6, h: 1.1 },
    { x: MX - T / 2, y: 5.6,  w: T, d: MY - 5.6, h: 1.1 },
    { x: MX - T / 2, y: MY,   w: T, d: 2.4, h: 1.1 },
    { x: MX - T / 2, y: 14.4, w: T, d: D - 14.4, h: 1.1 },
    { x: 0,   y: MY - T / 2, w: 4.6, d: T, h: 1.1 },
    { x: 6.6, y: MY - T / 2, w: MX - 6.6, d: T, h: 1.1 },
    { x: MX,  y: MY - T / 2, w: 3.4, d: T, h: 1.1 },
    { x: 17.4, y: MY - T / 2, w: W - 17.4, d: T, h: 1.1 },
  ].map(w => ({ ...w, t: 'wall', solid: true }));

  // 가구와 소품. solid가 true면 지나갈 수 없다. h는 높이(칸).
  const F = (t, x, y, w, d, h, solid = true, more = {}) => ({ t, x, y, w, d, h, solid, ...more });
  const furniture = [
    // 휴게실: 커피 바(카운터·커피머신·냉장고), 정수기, 소파 자리, 둥근 탁자 하나
    F('rug', 1.4, 5.6, 4.2, 3.2, 0, false, { c: '#cdb48a' }),
    F('sofa', .3, 5.8, 1.0, 2.9, .85, true, { c: '#4d6b5c' }), F('coffeetable', 2.4, 6.6, 1.5, 1.2, .4),
    F('counter', 3.0, .15, 4.4, .75, .92), F('coffee', 3.3, .2, .6, .5, .5, true, { z: .92 }), F('fridge', 7.7, .15, .9, .8, 1.9),
    F('roundtable', 8.6, 5.0, 1.2, 1.2, .74), F('stool', 8.0, 5.3, .55, .55, .6), F('stool', 10.1, 5.3, .55, .55, .6),
    F('water', .2, .3, .7, .7, 1.3), F('plant', .25, 3.6, .8, .8, 1.3), F('plant', 10.9, .25, .8, .8, 1.3),
    // 대표실: 대표 책상(하쿠 자리), 대리 회의 테이블, 재무팀 책상, 수납장, 화분
    F('rug', 14.5, 4.3, 6.0, 4.2, 0, false, { c: '#5d7a6a' }),
    F('desk', 15.7, 1.6, 3.0, 1.2, .76, true, { mon: 'y', wood: '#8a5a3a', boss: true }), F('chair', 16.85, .55, .75, .75, .55, false, { boss: true }),
    F('table', 15.0, 5.6, 5.0, 1.2, .74),
    F('chair', 15.55, 7.0, .7, .7, .5, true), F('chair', 17.2, 7.0, .7, .7, .5, true), F('chair', 18.85, 7.0, .7, .7, .5, true),
    F('desk', 12.2, 6.9, 2, 1.1, .72, true, { mon: 'y' }), F('chair', 12.85, 8.2, .7, .7, .5, true),   // 재무팀 대리 자리
    F('cabinet', 20.9, 6.6, .9, 2.4, .9), F('plant', 21.0, .3, .8, .8, 1.3), F('plant', 12.4, .3, .8, .8, 1.3),
    // WOC.mag 사무실: 콘텐츠제작부(앞줄)·리서치부(뒷줄) 책상 4개, 잡지 진열대, 화분
    ...[0, 1].flatMap(i => [
      F('desk', 3.4 + i * 2.9, 11.0, 2, 1.1, .72, true, { mon: 'y' }), F('chair', 4.05 + i * 2.9, 12.3, .7, .7, .5, true),
      F('desk', 3.4 + i * 2.9, 14.3, 2, 1.1, .72, true, { mon: 'y' }), F('chair', 4.05 + i * 2.9, 15.6, .7, .7, .5, true),
    ]),
    F('magrack', .1, 10.5, .6, 2.2, 1.5), F('plant', .3, 17.0, .8, .8, 1.3), F('plant', 10.95, 17.0, .8, .8, 1.3),
    // OUTSIDE.HAKU 사무실: 베이스캠프 (노트북 책상 2개, 텐트, 모닥불, 캠핑 의자, 서핑보드)
    F('sand', 17.2, 13.6, 4.4, 3.2, 0, false),
    F('desk', 13, 11.0, 2, 1.1, .72, true, { mon: 'laptop', wood: '#d9b98a' }), F('chair', 13.65, 12.3, .7, .7, .5, true, { camp: true }),
    F('desk', 15.6, 11.0, 2, 1.1, .72, true, { mon: 'laptop', wood: '#d9b98a' }), F('chair', 16.25, 12.3, .7, .7, .5, true, { camp: true }),
    F('tent', 19.2, 10.4, 2.5, 2.3, 1.7), F('fire', 18.9, 14.9, .7, .7, .35),
    F('campchair', 17.8, 14.4, .75, .75, .55, true, { c: '#c9823e' }), F('campchair', 20.2, 15.6, .75, .75, .55, true, { c: '#3f6b6f' }),
    F('surf', 21.3, 13.4, .5, 1.9, 2.0), F('pack', 18.0, 11.0, .6, .45, .75), F('plant', 21.1, 17.1, .7, .7, 1.2),
  ];

  const solids = walls.concat(furniture.filter(f => f.solid));

  function hits(x, y) {
    if (x < R || y < R || x > W - R || y > D - R) return true;
    for (const s of solids) {
      const cx = Math.max(s.x, Math.min(x, s.x + s.w)), cy = Math.max(s.y, Math.min(y, s.y + s.d));
      if ((x - cx) ** 2 + (y - cy) ** 2 < R * R) return true;
    }
    return false;
  }

  // from에서 to로 가려 할 때 실제로 갈 수 있는 자리 (한 번에 최대 maxStep 칸)
  function step(from, to, maxStep) {
    let dx = to.x - from.x, dy = to.y - from.y;
    const d = Math.hypot(dx, dy);
    if (d > maxStep) { dx *= maxStep / d; dy *= maxStep / d; }
    let x = from.x, y = from.y;
    if (!hits(x + dx, y)) x += dx;
    if (!hits(x, y + dy)) y += dy;
    return { x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000 };
  }

  function roomAt(x, y) {
    const r = ROOMS.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.d);
    return r ? r.id : 'lounge';
  }

  // 사람은 대표실 하쿠 책상 뒤에서 시작해요 (sx, sy: 흩어지는 폭)
  const SPAWN = { lounge: { x: 5.5, y: 3.4 }, ceo: { x: 17.2, y: 1.0, sx: 2.2, sy: .3 }, woc: { x: 6.5, y: 17.3 }, outside: { x: 15.5, y: 14 } };
  function spawn(room) {
    const b = SPAWN[room] || SPAWN.lounge;
    for (let i = 0; i < 80; i++) {
      const x = b.x + (Math.random() - .5) * (b.sx || 3), y = b.y + (Math.random() - .5) * (b.sy || 1.2);
      if (!hits(x, y)) return { x: +x.toFixed(2), y: +y.toFixed(2) };
    }
    return { ...b };
  }

  // 하쿠 AI OFFICE 캐릭터 (img/<id>.png 걷기 그림, img/<id>_face.png 얼굴)
  const AVATARS = [
    { id: 'sawon', name: '빨간 후디' }, { id: 'juim', name: '동그란 안경' }, { id: 'daeri', name: '빨간 비니' }, { id: 'rsawon', name: '연필 올림머리' },
    { id: 'rjuim', name: '헤드폰' }, { id: 'rdaeri', name: '분홍 모자' }, { id: 'osawon', name: '세이지 재킷' }, { id: 'odaeri', name: '버킷햇' },
  ];

  // 길 찾기: 가구와 벽을 돌아서 from에서 to까지 가는 꺾임점 목록 (직원이 돌아다닐 때 써요)
  const G = .25, GW = Math.ceil(W / G), GD = Math.ceil(D / G);
  let open = null;
  const cellFree = (i, j) => i >= 0 && j >= 0 && i < GW && j < GD && open[j * GW + i];
  function nearestFree(i, j) {
    for (let r = 0; r < 12; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++)
      if (Math.max(Math.abs(di), Math.abs(dj)) === r && cellFree(i + di, j + dj)) return [i + di, j + dj];
    return null;
  }
  function clear(a, b) { // a에서 b까지 곧장 걸어도 안 부딪히는지
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / .1);
    for (let k = 1; k <= n; k++) if (hits(a.x + (b.x - a.x) * k / n, a.y + (b.y - a.y) * k / n)) return false;
    return true;
  }
  function route(from, to) {
    if (!open) { open = new Uint8Array(GW * GD); for (let j = 0; j < GD; j++) for (let i = 0; i < GW; i++) open[j * GW + i] = hits((i + .5) * G, (j + .5) * G) ? 0 : 1; }
    const s = nearestFree(Math.floor(from.x / G), Math.floor(from.y / G)), t = nearestFree(Math.floor(to.x / G), Math.floor(to.y / G));
    if (!s || !t) return [];
    const prev = new Int32Array(GW * GD).fill(-1), si = s[1] * GW + s[0], ti = t[1] * GW + t[0];
    const q = [si]; prev[si] = si;
    for (let h = 0; h < q.length && prev[ti] < 0; h++) {
      const c = q[h], ci = c % GW, cj = (c - ci) / GW;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const ni = ci + di, nj = cj + dj, n = nj * GW + ni;
        if (!cellFree(ni, nj) || prev[n] >= 0 || (di && dj && !(cellFree(ci + di, cj) && cellFree(ci, cj + dj)))) continue;
        prev[n] = c; q.push(n);
      }
    }
    if (prev[ti] < 0) return [];
    const cells = []; for (let c = ti; ; c = prev[c]) { cells.push({ x: (c % GW + .5) * G, y: (Math.floor(c / GW) + .5) * G }); if (c === si) break; }
    cells.reverse();
    if (!hits(to.x, to.y)) cells[cells.length - 1] = { x: to.x, y: to.y };
    const out = []; let cur = { x: from.x, y: from.y }; // 곧장 갈 수 있는 곳은 건너뛰어 꺾임을 줄인다
    for (let k = 0; k < cells.length; ) {
      let far = k; for (let m = cells.length - 1; m > k; m--) if (clear(cur, cells[m])) { far = m; break; }
      out.push(cells[far]); cur = cells[far]; k = far + 1;
    }
    return out;
  }

  const LIMITS = { name: 16, text: 1500 };
  const api = { W, D, R, SPEED, MX, MY, ROOMS, walls, furniture, hits, step, roomAt, spawn, route, AVATARS, LIMITS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.WORLD = api;
})(typeof window !== 'undefined' ? window : globalThis);
