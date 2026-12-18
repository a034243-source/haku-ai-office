// 하쿠 AI OFFICE 미니 사무실 그림. 방과 가구는 이미지 없이 캔버스 코드로 직접 그린다.
// 비스듬히 내려다본(아이소메트릭) 시점: 지도 칸 (x, y, 높이 z) -> 화면 (sx, sy)
(function () {
  const { W, D, MX, MY, ROOMS, walls, furniture } = WORLD;
  const HW = 2.6;      // 뒷벽 높이
  const SLAB = .35;    // 바닥판 두께
  let TW = 24;         // 타일 반폭(px). 화면 크기에 따라 바뀐다

  const P = (x, y, z = 0) => [(x - y) * TW, (x + y) * TW / 2 - z * TW];

  // ---- 색 ----
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = n >> 8 & 255, b = n & 255;
    const t = f < 0 ? 0 : 255, p = Math.abs(f);
    r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b);
    return `rgb(${r},${g},${b})`;
  }
  const LINE = 'rgba(60,45,30,.28)';

  // ---- 기본 도형 ----
  function poly(c, pts, fill, stroke = LINE, lw = 1) {
    c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.lineWidth = lw; c.strokeStyle = stroke; c.stroke(); }
  }
  // 상자: 위, 앞왼쪽(y+d 면), 앞오른쪽(x+w 면)
  function box(c, x, y, w, d, h, z, col, o = {}) {
    const top = [P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)];
    if (h > 0) {
      poly(c, [P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h)], o.left || shade(col, -.12), o.stroke);
      poly(c, [P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h)], o.right || shade(col, -.25), o.stroke);
    }
    poly(c, top, o.top || col, o.stroke);
  }
  // 바닥 그림자
  function floorShadow(c, x, y, w, d, s = .18) {
    poly(c, [P(x + .06, y + .1), P(x + w + .14, y + .1), P(x + w + .14, y + d + .14), P(x + .06, y + d + .14)], `rgba(70,50,30,${s})`, null);
  }
  // 원통 (둥근 탁자, 의자 등): 아래 원 중심 (cx, cy), 반지름 r
  function cyl(c, cx, cy, r, h, z, col) {
    const k = Math.SQRT2 * r * TW, [bx, by] = P(cx, cy, z), [tx, ty] = P(cx, cy, z + h);
    c.beginPath(); c.ellipse(bx, by, k, k / 2, 0, 0, Math.PI); c.lineTo(tx - k, ty); c.ellipse(tx, ty, k, k / 2, 0, Math.PI, 0, true); c.closePath();
    c.fillStyle = shade(col, -.18); c.fill(); c.strokeStyle = LINE; c.lineWidth = 1; c.stroke();
    c.beginPath(); c.ellipse(tx, ty, k, k / 2, 0, 0, Math.PI * 2); c.fillStyle = col; c.fill(); c.stroke();
  }
  function ellipseFloor(c, cx, cy, rx, ry, z, fill, stroke) {
    const pts = []; for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; pts.push(P(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, z)); }
    poly(c, pts, fill, stroke || null, stroke ? Math.max(2, TW * .12) : 1);
  }
  function blob(c, x, y, z, r, col) { const [sx, sy] = P(x, y, z); c.beginPath(); c.arc(sx, sy, r * TW, 0, Math.PI * 2); c.fillStyle = col; c.fill(); }
  // 벽면 위 사각형: 면 'x0'(x=0 벽, 가로축 y) 또는 'y0'(y=0 벽, 가로축 x), 또는 임의의 y 평면 {y:값}
  function wallRect(c, plane, a0, a1, z0, z1, fill, stroke = LINE) {
    const Q = (a, z) => plane === 'x0' ? P(0, a, z) : plane === 'y0' ? P(a, 0, z) : P(a, plane.y, z);
    poly(c, [Q(a0, z0), Q(a1, z0), Q(a1, z1), Q(a0, z1)], fill, stroke);
    return Q;
  }

  // ---- 고정 배경: 바닥, 뒷벽, 벽 장식, 러그 ----
  let bg = null, bgTW = 0;
  const bounds = () => ({ x0: -D * TW - 4, x1: W * TW + 4, y0: -HW * TW - TW * .4, y1: (W + D) / 2 * TW + SLAB * TW + 4 });

  function floors(c) {
    // 바닥판 두께 (앞쪽 두 면)
    poly(c, [P(0, D), P(W, D), P(W, D, -SLAB), P(0, D, -SLAB)], '#e2c79c', 'rgba(60,45,30,.35)');
    poly(c, [P(W, 0), P(W, D), P(W, D, -SLAB), P(W, 0, -SLAB)], '#cfb185', 'rgba(60,45,30,.35)');
    for (const r of ROOMS) {
      const base = { wood: '#f6deb4', carpet: '#d5dfe9', woc: '#efcfa0', deck: '#e8d2a8' }[r.floor];
      poly(c, [P(r.x, r.y), P(r.x + r.w, r.y), P(r.x + r.w, r.y + r.d), P(r.x, r.y + r.d)], base, null);
      c.save(); c.beginPath(); [P(r.x, r.y), P(r.x + r.w, r.y), P(r.x + r.w, r.y + r.d), P(r.x, r.y + r.d)].forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.clip();
      c.lineWidth = 1;
      if (r.floor === 'deck') { // 캠프 데크: y 방향 넓은 판자
        c.strokeStyle = 'rgba(140,100,50,.25)';
        for (let x = r.x; x <= r.x + r.w; x += .7) { c.beginPath(); c.moveTo(...P(x, r.y)); c.lineTo(...P(x, r.y + r.d)); c.stroke(); }
        for (let x = r.x, k = 0; x < r.x + r.w; x += .7, k++) for (let y = r.y + (k % 2) * 1.6; y < r.y + r.d; y += 3.2) { c.beginPath(); c.moveTo(...P(x, y)); c.lineTo(...P(x + .7, y)); c.stroke(); }
      } else if (r.floor === 'woc') { // WOC.mag: 헤링본 마루
        c.strokeStyle = 'rgba(150,95,45,.22)';
        for (let y = r.y; y < r.y + r.d; y += .5) for (let x = r.x; x < r.x + r.w; x += 1) { const o = (Math.round((y - r.y) * 2) % 2) * .5; c.beginPath(); c.moveTo(...P(x + o, y)); c.lineTo(...P(x + o + .5, y + .5)); c.moveTo(...P(x + o + .5, y)); c.lineTo(...P(x + o, y + .5)); c.stroke(); }
      } else if (r.floor === 'wood') { // 나무 마루: x 방향 널빤지
        c.strokeStyle = 'rgba(170,120,60,.22)';
        for (let y = r.y; y <= r.y + r.d; y += .5) { c.beginPath(); c.moveTo(...P(r.x, y)); c.lineTo(...P(r.x + r.w, y)); c.stroke(); }
        for (let y = r.y, k = 0; y < r.y + r.d; y += .5, k++) for (let x = r.x + (k % 3) * .9; x < r.x + r.w; x += 2.7) { c.beginPath(); c.moveTo(...P(x, y)); c.lineTo(...P(x, y + .5)); c.stroke(); }
      } else if (r.floor === 'tile') { // 체크 타일
        for (let y = r.y; y < r.y + r.d; y++) for (let x = r.x; x < r.x + r.w; x++) if ((x + y) % 2) poly(c, [P(x, y), P(x + 1, y), P(x + 1, y + 1), P(x, y + 1)], '#ebe2d2', null);
      } else { // 카펫·고무 바닥: 옅은 격자
        c.strokeStyle = r.floor === 'carpet' ? 'rgba(90,110,140,.13)' : 'rgba(90,70,120,.16)';
        const s = r.floor === 'carpet' ? .5 : 1;
        for (let y = r.y; y <= r.y + r.d; y += s) { c.beginPath(); c.moveTo(...P(r.x, y)); c.lineTo(...P(r.x + r.w, y)); c.stroke(); }
        for (let x = r.x; x <= r.x + r.w; x += s) { c.beginPath(); c.moveTo(...P(x, r.y)); c.lineTo(...P(x, r.y + r.d)); c.stroke(); }
      }
      c.restore();
    }
    // 방 사이 문턱
    c.strokeStyle = 'rgba(120,90,60,.25)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(...P(MX, 0)); c.lineTo(...P(MX, D)); c.moveTo(...P(0, MY)); c.lineTo(...P(W, MY)); c.stroke();
  }

  function backWalls(c) {
    // 왼쪽 뒷벽 (x = 0)
    for (const r of ROOMS.filter(r => r.x === 0)) {
      poly(c, [P(0, r.y), P(0, r.y + r.d), P(0, r.y + r.d, HW), P(0, r.y, HW)], r.wallL, null);
      poly(c, [P(0, r.y), P(0, r.y + r.d), P(0, r.y + r.d, .14), P(0, r.y, .14)], '#ffffff', null);
    }
    // 오른쪽 뒷벽 (y = 0)
    for (const r of ROOMS.filter(r => r.y === 0)) {
      poly(c, [P(r.x, 0), P(r.x + r.w, 0), P(r.x + r.w, 0, HW), P(r.x, 0, HW)], r.wallR, null);
      poly(c, [P(r.x, 0), P(r.x + r.w, 0), P(r.x + r.w, 0, .14), P(r.x, 0, .14)], '#ffffff', null);
    }
    // 구석 그늘과 벽 윗면
    const g = c.createLinearGradient(...P(0, 0, 1), ...P(1.4, 0, 1)); g.addColorStop(0, 'rgba(60,70,60,.16)'); g.addColorStop(1, 'rgba(60,70,60,0)');
    poly(c, [P(0, 0), P(1.4, 0), P(1.4, 0, HW), P(0, 0, HW)], g, null);
    poly(c, [P(-.22, -.22, HW), P(W, -.22, HW), P(W, 0, HW), P(0, 0, HW), P(0, D, HW), P(-.22, D, HW)], '#f8f6f0', 'rgba(60,45,30,.3)');
    poly(c, [P(-.22, D, HW), P(0, D, HW), P(0, D, -SLAB), P(-.22, D, -SLAB)], '#e7e2d6', 'rgba(60,45,30,.3)');
    poly(c, [P(W, -.22, HW), P(W, 0, HW), P(W, 0, -SLAB), P(W, -.22, -SLAB)], '#d8d2c4', 'rgba(60,45,30,.3)');
    c.strokeStyle = 'rgba(60,45,30,.3)'; c.lineWidth = 1; c.beginPath(); c.moveTo(...P(0, 0)); c.lineTo(...P(0, 0, HW)); c.stroke();
    // 방 경계에 기둥
    for (const [px, py] of [[MX, 0], [0, MY]]) { const pl = px ? 'y0' : 'x0', a = px || py; wallRect(c, pl, a - .12, a + .12, 0, HW, '#efe8dc'); }
  }

  function decorations(c) {
    // 휴게실 창문 (y=0 벽): 산이 보이는 창
    const win = (pl, a0, a1, z0, z1) => {
      wallRect(c, pl, a0 - .12, a1 + .12, z0 - .12, z1 + .12, '#e3c08e');
      const Q = wallRect(c, pl, a0, a1, z0, z1, '#cfe6ef', null);
      const m = (t, z) => Q(a0 + (a1 - a0) * t, z0 + (z1 - z0) * z);
      poly(c, [m(0, .25), m(.15, .55), m(.3, .35), m(.45, .75), m(.62, .4), m(.8, .62), m(1, .3), m(1, 0), m(0, 0)], '#7fa3a8', null);
      poly(c, [m(0, .12), m(.2, .3), m(.4, .18), m(.6, .36), m(.85, .2), m(1, .28), m(1, 0), m(0, 0)], '#4f7f6a', null);
      c.strokeStyle = '#e3c08e'; c.lineWidth = Math.max(1.5, TW * .1);
      for (const t of [1 / 3, 2 / 3]) { c.beginPath(); c.moveTo(...m(t, 0)); c.lineTo(...m(t, 1)); c.stroke(); }
      c.beginPath(); c.moveTo(...m(0, .5)); c.lineTo(...m(1, .5)); c.stroke();
      wallRect(c, pl, a0 - .2, a1 + .2, z0 - .2, z0 - .1, '#d9b07a');
    };
    win('y0', 3.2, 7.2, 1.15, 2.1);
    // 휴게실 메뉴판 (y=0 벽)
    { wallRect(c, 'y0', 8.3, 10.6, 1.05, 2.1, '#a77a4a'); const Q = wallRect(c, 'y0', 8.4, 10.5, 1.12, 2.03, '#2f3a35', null);
      const [ax, ay] = Q(8.4, 1.82), [bx, by] = Q(10.5, 1.82);
      c.save(); c.translate((ax + bx) / 2, (ay + by) / 2); c.transform(1, (by - ay) / (bx - ax), 0, 1, 0, 0); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = '#f4cf8a'; c.font = `900 ${TW * .34}px "Noto Sans KR", sans-serif`; c.fillText('HAKU CAFE', 0, 0);
      c.fillStyle = '#fbf6ea'; c.font = `500 ${TW * .22}px "Noto Sans KR", sans-serif`; ['아메리카노', '허브티 · 보리차', '오늘의 간식'].forEach((s, i) => c.fillText(s, 0, TW * (.36 + i * .27))); c.restore(); }
    {
      const Q = wallRect(c, 'x0', 5.2, 6.4, 1.2, 2.15, '#e3c08e'); const m = (t, z) => Q(5.2 + 1.2 * t, 1.2 + .95 * z);
      poly(c, [m(.1, .1), m(.9, .1), m(.9, .9), m(.1, .9)], '#f3e9dc', null);
      poly(c, [m(.1, .1), m(.45, .6), m(.65, .4), m(.9, .55), m(.9, .1)], '#2c6142', null); blob(c, 0, 5.75 + .1, 1.85, .09, '#c9402b');
    }
    // 휴게실 지도 액자 (x=0 벽)
    { const Q = wallRect(c, 'x0', 7.6, 9.4, 1.1, 2.1, '#e3c08e'); const m = (t, z) => Q(7.6 + 1.8 * t, 1.1 + z); poly(c, [m(.07, .08), m(.93, .08), m(.93, .92), m(.07, .92)], '#d7ead9', null); c.strokeStyle = '#c9402b'; c.setLineDash([3, 3]); c.lineWidth = 1.5; c.beginPath(); c.moveTo(...m(.2, .6)); c.lineTo(...m(.5, .45)); c.lineTo(...m(.8, .7)); c.stroke(); c.setLineDash([]); }
    // 대표실 벽 (y=0 벽): 하쿠 AI OFFICE 간판과 두 브랜드 액자
    { wallRect(c, 'y0', 14.6, 19.6, 1.55, 2.35, '#17211e'); const Q = wallRect(c, 'y0', 14.7, 19.5, 1.62, 2.28, '#fbf6ea', null);
      const [ax, ay] = Q(14.7, 1.95), [bx, by] = Q(19.5, 1.95);
      c.save(); c.translate((ax + bx) / 2, (ay + by) / 2); c.transform(1, (by - ay) / (bx - ax), 0, 1, 0, 0); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = '#17211e'; c.font = `900 ${TW * .5}px "Noto Sans KR", sans-serif`; c.fillText('하쿠 AI OFFICE', 0, 0); c.restore(); }
    { const frame = (a0, bg, fg, label) => { wallRect(c, 'y0', a0, a0 + 1.6, .75, 1.4, '#e3c08e'); const Q = wallRect(c, 'y0', a0 + .08, a0 + 1.52, .82, 1.33, bg, null);
        const [ax, ay] = Q(a0 + .08, 1.07), [bx, by] = Q(a0 + 1.52, 1.07);
        c.save(); c.translate((ax + bx) / 2, (ay + by) / 2); c.transform(1, (by - ay) / (bx - ax), 0, 1, 0, 0); c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = fg; c.font = `900 ${TW * (label.length > 8 ? .2 : .28)}px "Noto Sans KR", sans-serif`; c.fillText(label, 0, 0); c.restore(); };
      frame(14.9, '#C9402B', '#fff', 'WOC.mag'); frame(17.6, '#1F5E66', '#fff', 'OUTSIDE.HAKU'); }
    win('y0', 20.0, 21.6, 1.1, 2.1);
    // 대표실 시계
    { const [sx, sy] = P(13.2, 0, 2.05); c.beginPath(); c.ellipse(sx, sy, TW * .32, TW * .38, 0, 0, 7); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = '#2c3a35'; c.lineWidth = 2; c.stroke(); c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx, sy - TW * .22); c.moveTo(sx, sy); c.lineTo(sx + TW * .14, sy + TW * .04); c.stroke(); }
    // WOC.mag 벽 (x=0 벽): 로고 간판, 창간 D-day 보드, 잡지 표지 벽
    {
      const Q = wallRect(c, 'x0', 10.4, 13.0, 1.75, 2.45, '#C9402B', 'rgba(23,33,30,.5)');
      const [ax, ay] = Q(10.4, 2.1), [bx, by] = Q(13.0, 2.1);
      c.save(); c.translate((ax + bx) / 2, (ay + by) / 2); c.transform(1, (by - ay) / (bx - ax), 0, 1, 0, 0);
      c.fillStyle = '#fff'; c.font = `900 ${TW * .62}px "Noto Sans KR", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('WOC.mag', 0, 0); c.restore();
    }
    {
      wallRect(c, 'x0', 13.5, 15.1, .95, 1.95, '#17211e');
      const Q = wallRect(c, 'x0', 13.6, 15.0, 1.05, 1.85, '#fbf6ea', null);
      const [ax, ay] = Q(13.6, 1.45), [bx, by] = Q(15.0, 1.45);
      const kst = new Date(Date.now() + 9 * 3600e3), today = Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate()), dd = Math.round((Date.UTC(2027, 0, 1) - today) / 864e5);
      c.save(); c.translate((ax + bx) / 2, (ay + by) / 2); c.transform(1, (by - ay) / (bx - ax), 0, 1, 0, 0); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = '#56625e'; c.font = `700 ${TW * .26}px "Noto Sans KR", sans-serif`; c.fillText('창간까지', 0, -TW * .28);
      c.fillStyle = '#C9402B'; c.font = `900 ${TW * .5}px "Noto Sans KR", sans-serif`; c.fillText(dd > 0 ? 'D-' + dd : dd === 0 ? 'D-DAY' : '창간 ' + (1 - dd) + '일째', 0, TW * .14); c.restore();
    }
    { const covers = [['#2C6142', '#E5A83A'], ['#C9402B', '#fbf6ea'], ['#38597C', '#f4cf8a'], ['#E5A83A', '#2C6142'], ['#5F5D92', '#fbf6ea'], ['#1F5E66', '#E57A34']];
      covers.forEach(([bgc, fg], i) => { const y0 = 15.5 + (i % 3) * .78, z0 = i < 3 ? 1.45 : .55; const Q = wallRect(c, 'x0', y0, y0 + .62, z0, z0 + .78, bgc, 'rgba(23,33,30,.45)'); wallRect(c, 'x0', y0 + .08, y0 + .54, z0 + .58, z0 + .7, fg, null); poly(c, [Q(y0 + .12, z0 + .1), Q(y0 + .5, z0 + .1), Q(y0 + .4, z0 + .42), Q(y0 + .26, z0 + .3)], 'rgba(255,255,255,.35)', null); }); }
    // 바닥에 깔린 것: 러그와 매트
    for (const f of furniture.filter(f => f.t === 'sand')) { ellipseFloor(c, f.x + f.w / 2, f.y + f.d / 2, f.w / 2, f.d / 2, .004, '#f3e3bf'); ellipseFloor(c, f.x + f.w / 2 + .2, f.y + f.d / 2 + .1, f.w / 2 - .6, f.d / 2 - .5, .005, '#f7ebcf'); }
    for (const f of furniture.filter(f => f.t === 'rug' || f.t === 'mat')) {
      if (f.round) { ellipseFloor(c, f.x + f.w / 2, f.y + f.d / 2, f.w / 2, f.d / 2, .005, '#fff'); ellipseFloor(c, f.x + f.w / 2, f.y + f.d / 2, f.w / 2 - .14, f.d / 2 - .14, .006, f.c); ellipseFloor(c, f.x + f.w / 2, f.y + f.d / 2, f.w / 4, f.d / 4, .007, shade(f.c, -.15)); }
      else {
        const b = f.t === 'mat' ? .06 : .14;
        poly(c, [P(f.x, f.y), P(f.x + f.w, f.y), P(f.x + f.w, f.y + f.d), P(f.x, f.y + f.d)], '#fff', null);
        poly(c, [P(f.x + b, f.y + b), P(f.x + f.w - b, f.y + b), P(f.x + f.w - b, f.y + f.d - b), P(f.x + b, f.y + f.d - b)], f.c, null);
        if (f.t === 'rug') { c.strokeStyle = 'rgba(255,255,255,.6)'; c.setLineDash([4, 4]); c.lineWidth = 1.5; poly(c, [P(f.x + .4, f.y + .4), P(f.x + f.w - .4, f.y + .4), P(f.x + f.w - .4, f.y + f.d - .4), P(f.x + .4, f.y + f.d - .4)], null, 'rgba(255,255,255,.6)', 1.5); c.setLineDash([]); }
      }
    }
  }

  function background(dpr) {
    if (bg && bgTW === TW) return bg;
    const b = bounds();
    bg = document.createElement('canvas'); bg.width = Math.ceil(b.x1 - b.x0); bg.height = Math.ceil(b.y1 - b.y0);
    const c = bg.getContext('2d'); c.translate(-b.x0, -b.y0); c.lineJoin = 'round';
    floors(c); backWalls(c); decorations(c);
    bgTW = TW; bg.ox = b.x0; bg.oy = b.y0;
    return bg;
  }

  // ---- 가구 그리기 ----
  const WOOD = '#e8c597', DARK = '#3b464d';
  const DRAW_F = {
    desk(c, f) {
      const WD = f.wood || WOOD;
      floorShadow(c, f.x, f.y, f.w, f.d);
      box(c, f.x + .05, f.y + .05, .1, f.d - .1, .62, 0, shade(WD, -.1)); box(c, f.x + f.w - .15, f.y + .05, .1, f.d - .1, .62, 0, shade(WD, -.1));
      box(c, f.x, f.y, f.w, f.d, .1, .62, WD);
      const z = .72;
      if (f.mon === 'laptop') {
        const lx = f.x + f.w / 2 - .4;
        box(c, lx, f.y + .45, .8, .5, .03, z, '#c9ced2');
        poly(c, [P(lx, f.y + .45, z + .03), P(lx + .8, f.y + .45, z + .03), P(lx + .8, f.y + .3, z + .55), P(lx, f.y + .3, z + .55)], '#3b464d');
        poly(c, [P(lx + .06, f.y + .44, z + .08), P(lx + .74, f.y + .44, z + .08), P(lx + .74, f.y + .31, z + .5), P(lx + .06, f.y + .31, z + .5)], '#7fd4c0', null);
        cyl(c, f.x + .3, f.y + .5, .1, .18, z, '#1F5E66'); box(c, f.x + f.w - .55, f.y + .3, .35, .45, .02, z, '#fbf6ea');
        return;
      }
      const mx = f.x + f.w / 2 - .45;
      box(c, mx + .38, f.y + .2, .14, .1, .18, z, DARK);
      box(c, mx, f.y + .14, .9, .08, .56, z + .14, DARK);
      wallRect(c, { y: f.y + .22 }, mx + .06, mx + .84, z + .2, z + .64, '#8fd0ee', null);
      box(c, mx + .1, f.y + .5, .7, .22, .03, z, '#f4f1ea');
      box(c, f.x + .15, f.y + .3, .4, .5, .02, z, '#ffffff');
      cyl(c, f.x + f.w - .3, f.y + .45, .09, .16, z, '#ffffff');
      if (f.boss) { box(c, f.x + f.w / 2 - .45, f.y + f.d - .28, .9, .12, .16, z, '#e5a83a');
        const [ax, ay] = P(f.x + f.w / 2 - .42, f.y + f.d - .16, z + .08), [bx, by] = P(f.x + f.w / 2 + .42, f.y + f.d - .16, z + .08);
        c.save(); c.translate((ax + bx) / 2, (ay + by) / 2); c.transform(1, (by - ay) / (bx - ax), 0, 1, 0, 0); c.fillStyle = '#17211e'; c.font = `900 ${TW * .17}px "Noto Sans KR", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('대표 하쿠', 0, 0); c.restore(); }
    },
    chair(c, f) {
      floorShadow(c, f.x, f.y, f.w, f.d, .14);
      box(c, f.x + f.w / 2 - .05, f.y + f.d / 2 - .05, .1, .1, .42, 0, '#59646b');
      const cc = f.camp ? '#6F7F4C' : '#4a5a66';
      box(c, f.x, f.y, f.w, f.d, .1, .4, cc);
      if (f.boss) { box(c, f.x + .03, f.y + .02, f.w - .06, .14, .85, .5, '#2f3a40'); box(c, f.x, f.y, f.w, f.d, .1, .4, '#2f3a40'); return; }
      box(c, f.x + .05, f.y + f.d - .14, f.w - .1, .12, .5, .5, shade(cc, -.1));
    },
    shelf(c, f) {
      box(c, f.x, f.y, f.w, f.d, f.h, 0, WOOD);
      const cols = ['#c9402b', '#2c6142', '#e5a83a', '#38597c', '#f2efe6', '#5f5d92'];
      for (let r = 0; r < 4; r++) {
        const z = .12 + r * .48; poly(c, [P(f.x + f.w, f.y + .05, z - .04), P(f.x + f.w, f.y + f.d - .05, z - .04), P(f.x + f.w, f.y + f.d - .05, z), P(f.x + f.w, f.y + .05, z)], shade(WOOD, -.35), null);
        for (let i = 0; i < 9; i++) { const y = f.y + .1 + i * .2, hh = .3 + ((i * 7 + r * 3) % 4) * .03; poly(c, [P(f.x + f.w, y, z), P(f.x + f.w, y + .15, z), P(f.x + f.w, y + .15, z + hh), P(f.x + f.w, y, z + hh)], cols[(i + r * 2) % 6], 'rgba(0,0,0,.15)'); }
      }
    },
    plant(c, f) {
      const cx = f.x + f.w / 2, cy = f.y + f.d / 2;
      floorShadow(c, cx - .3, cy - .3, .6, .6, .14);
      box(c, cx - .25, cy - .25, .5, .5, .45, 0, '#d0764e');
      for (const [dx, dy, z, r, col] of [[-.15, .1, .75, .28, '#3f8a55'], [.15, -.1, .85, .3, '#4f9a5c'], [0, .12, 1.0, .27, '#64b06f'], [-.08, -.12, 1.15, .22, '#5aa766'], [.08, .05, 1.25, .17, '#78c283']]) blob(c, cx + dx, cy + dy, z, r, col);
    },
    printer(c, f) { floorShadow(c, f.x, f.y, f.w, f.d); box(c, f.x, f.y, f.w, f.d, .55, 0, '#cfd3d6'); box(c, f.x + .05, f.y + .05, f.w - .1, f.d - .1, .3, .55, '#eceeef'); box(c, f.x + .15, f.y + .2, f.w - .3, .4, .03, .85, '#ffffff'); },
    water(c, f) { floorShadow(c, f.x, f.y, f.w, f.d); box(c, f.x, f.y, f.w, f.d, .85, 0, '#f2f4f5'); cyl(c, f.x + f.w / 2, f.y + f.d / 2, .24, .45, .85, '#9fd3f0'); },
    table(c, f) {
      floorShadow(c, f.x, f.y, f.w, f.d);
      box(c, f.x + .6, f.y + f.d / 2 - .2, .3, .4, .66, 0, '#6b5642'); box(c, f.x + f.w - .9, f.y + f.d / 2 - .2, .3, .4, .66, 0, '#6b5642');
      box(c, f.x, f.y, f.w, f.d, .08, .66, '#c99a64');
      for (let i = 0; i < 4; i++) { box(c, f.x + .5 + i * 1.35, f.y + .2, .5, .35, .02, .74, '#ffffff'); box(c, f.x + .5 + i * 1.35, f.y + f.d - .55, .5, .35, .02, .74, '#ffffff'); }
      box(c, f.x + f.w / 2 - .35, f.y + f.d / 2 - .25, .7, .5, .04, .74, '#3b464d'); cyl(c, f.x + 1.1, f.y + f.d / 2, .1, .14, .74, '#c9402b');
    },
    cabinet(c, f) { floorShadow(c, f.x, f.y, f.w, f.d); box(c, f.x, f.y, f.w, f.d, f.h, 0, WOOD); for (let i = 1; i < 3; i++) poly(c, [P(f.x + f.w, f.y + i * .8, .1), P(f.x + f.w, f.y + i * .8, .8)], null, 'rgba(60,45,30,.35)'); box(c, f.x + .2, f.y + .3, .5, .6, .12, f.h, '#38597c'); },
    sofa(c, f) {
      floorShadow(c, f.x, f.y, f.w, f.d);
      const S = f.c || '#5b8fd6';
      box(c, f.x, f.y, f.w, f.d, .4, 0, S);
      box(c, f.x, f.y, .3, f.d, .45, .4, shade(S, -.08));
      box(c, f.x, f.y, f.w, .25, .3, .4, shade(S, -.04)); box(c, f.x, f.y + f.d - .25, f.w, .25, .3, .4, shade(S, -.04));
      box(c, f.x + .35, f.y + .4, .6, 1.05, .1, .4, shade(S, .12)); box(c, f.x + .35, f.y + 1.55, .6, 1.05, .1, .4, shade(S, .12));
      box(c, f.x + .32, f.y + .55, .18, .45, .35, .5, '#e5a83a');
    },
    coffeetable(c, f) { floorShadow(c, f.x, f.y, f.w, f.d); box(c, f.x, f.y, f.w, f.d, f.h, 0, '#9a6b47'); cyl(c, f.x + .45, f.y + .45, .12, .14, f.h, '#ffffff'); box(c, f.x + .8, f.y + .5, .55, .65, .06, f.h, '#2c6142'); },
    counter(c, f) { box(c, f.x, f.y, f.w, f.d, f.h - .06, 0, '#f1ece2'); box(c, f.x - .03, f.y, f.w + .06, f.d + .05, .06, f.h - .06, '#a8b2b7'); for (let i = 1; i < 4; i++) poly(c, [P(f.x + i * f.w / 4, f.y + f.d, .08), P(f.x + i * f.w / 4, f.y + f.d, f.h - .12)], null, 'rgba(60,45,30,.3)'); cyl(c, f.x + 2.6, f.y + .4, .16, .22, f.h, '#2c6142'); box(c, f.x + 3.1, f.y + .15, .5, .4, .06, f.h, '#ffffff'); },
    coffee(c, f) { box(c, f.x, f.y, f.w, f.d, f.h, f.z, '#2f2f33'); wallRect(c, { y: f.y + f.d }, f.x + .1, f.x + f.w - .1, f.z + .25, f.z + .38, '#c9402b', null); cyl(c, f.x + f.w / 2, f.y + f.d + .12, .07, .1, f.z, '#ffffff'); },
    fridge(c, f) { floorShadow(c, f.x, f.y, f.w, f.d); box(c, f.x, f.y, f.w, f.d, f.h, 0, '#f4f6f7'); poly(c, [P(f.x, f.y + f.d, 1.3), P(f.x + f.w, f.y + f.d, 1.3)], null, 'rgba(60,45,30,.35)'); box(c, f.x + f.w - .22, f.y + f.d, .06, .02, .5, 1.4, '#9aa6ad'); box(c, f.x + f.w - .22, f.y + f.d, .06, .02, .6, .5, '#9aa6ad'); box(c, f.x + .2, f.y + f.d, .25, .01, .25, 1.55, '#e5a83a'); },
    roundtable(c, f) { const cx = f.x + f.w / 2, cy = f.y + f.d / 2; ellipseFloor(c, cx + .08, cy + .12, .55, .55, 0, 'rgba(70,50,30,.16)'); cyl(c, cx, cy, .12, f.h, 0, '#6b5642'); cyl(c, cx, cy, f.w / 2, .07, f.h, '#c99a64'); cyl(c, cx - .25, cy, .1, .12, f.h + .07, '#ffffff'); cyl(c, cx + .2, cy + .15, .14, .05, f.h + .07, '#e14d32'); },
    stool(c, f) { const cx = f.x + f.w / 2, cy = f.y + f.d / 2; cyl(c, cx, cy, .06, f.h, 0, '#59646b'); cyl(c, cx, cy, .27, .08, f.h, '#e5a83a'); },
    treadmill(c, f) {
      floorShadow(c, f.x, f.y, f.w, f.d);
      box(c, f.x, f.y, f.w, f.d, .22, 0, '#3c4448'); box(c, f.x + .15, f.y + .5, f.w - .3, f.d - .6, .03, .22, '#22282b');
      box(c, f.x + .08, f.y + .2, .1, .1, 1.05, .22, '#59646b'); box(c, f.x + f.w - .18, f.y + .2, .1, .1, 1.05, .22, '#59646b');
      box(c, f.x + .05, f.y + .1, f.w - .1, .35, .12, 1.2, '#4b555b'); wallRect(c, { y: f.y + .45 }, f.x + .35, f.x + f.w - .35, 1.23, 1.3, '#7fd4a8', null);
    },
    bike(c, f) { floorShadow(c, f.x, f.y, f.w, f.d); box(c, f.x + .25, f.y + .1, .3, f.d - .2, .25, 0, '#3c4448'); box(c, f.x + .33, f.y + .2, .14, .14, .8, .25, '#c9402b'); box(c, f.x + .15, f.y + .1, .5, .25, .08, 1.0, '#2f3a40'); box(c, f.x + .33, f.y + 1.1, .14, .14, .55, .25, '#59646b'); box(c, f.x + .2, f.y + 1.0, .4, .35, .08, .8, '#2f3a40'); },
    rack(c, f) {
      floorShadow(c, f.x, f.y, f.w, f.d);
      box(c, f.x, f.y, f.w, .1, f.h, 0, '#59646b'); box(c, f.x, f.y + f.d - .1, f.w, .1, f.h, 0, '#59646b');
      for (const z of [.35, .8]) { box(c, f.x, f.y + .1, f.w, f.d - .2, .05, z, '#9aa6ad'); for (let i = 0; i < 5; i++) { const y = f.y + .3 + i * .55; box(c, f.x + .15, y, .2, .4, .16, z + .05, '#2f3a40'); box(c, f.x + .45, y, .2, .4, .16, z + .05, '#2f3a40'); } }
    },
    bench(c, f) { floorShadow(c, f.x, f.y, f.w, f.d); box(c, f.x + .2, f.y + .2, .15, .3, .35, 0, '#3c4448'); box(c, f.x + f.w - .35, f.y + .2, .15, .3, .35, 0, '#3c4448'); box(c, f.x, f.y, f.w, f.d, .14, .35, '#c9402b'); },
    ball(c, f) { const cx = f.x + f.w / 2, cy = f.y + f.d / 2; ellipseFloor(c, cx + .1, cy + .1, .42, .42, 0, 'rgba(70,50,30,.16)'); const [sx, sy] = P(cx, cy, .45); const g = c.createRadialGradient(sx - TW * .15, sy - TW * .2, TW * .05, sx, sy, TW * .48); g.addColorStop(0, '#9fd6ee'); g.addColorStop(1, '#3f8fb8'); c.beginPath(); c.arc(sx, sy, TW * .46, 0, 7); c.fillStyle = g; c.fill(); },
    magrack(c, f) {
      box(c, f.x, f.y, f.w, f.d, f.h, 0, '#b8875a');
      const cols = ['#C9402B', '#2C6142', '#E5A83A', '#38597C', '#5F5D92', '#1F5E66'];
      for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) { const y = f.y + .1 + i * .52, z = .15 + r * .48; poly(c, [P(f.x + f.w, y, z), P(f.x + f.w, y + .42, z), P(f.x + f.w + .04, y + .42, z + .4), P(f.x + f.w + .04, y, z + .4)], cols[(i + r) % 6], 'rgba(0,0,0,.25)'); }
    },
    magtable(c, f) {
      floorShadow(c, f.x, f.y, f.w, f.d); box(c, f.x, f.y, f.w, f.d, f.h, 0, '#f1e6d4');
      [['#C9402B', .15, .2], ['#2C6142', .55, .55], ['#E5A83A', .2, .95]].forEach(([col, dx, dy]) => box(c, f.x + dx, f.y + dy, .5, .55, .03, f.h, col));
    },
    tripod(c, f) {
      const cx = f.x + f.w / 2, cy = f.y + f.d / 2; c.strokeStyle = '#2f3a40'; c.lineWidth = Math.max(1.5, TW * .07);
      for (const [dx, dy] of [[-.25, .2], [.25, .2], [0, -.28]]) { c.beginPath(); c.moveTo(...P(cx + dx, cy + dy, 0)); c.lineTo(...P(cx, cy, 1.15)); c.stroke(); }
      box(c, cx - .22, cy - .14, .44, .28, .28, 1.15, '#2f3a40'); cyl(c, cx + .05, cy + .14, .09, .05, 1.22, '#8fd0ee');
    },
    tent(c, f) {
      const { x, y, w, d, h } = f, mx = x + w / 2; floorShadow(c, x, y, w, d, .2);
      poly(c, [P(x, y + d), P(x + w, y + d), P(mx, y + d, h)], '#E57A34');                       // 앞면
      poly(c, [P(mx - .3, y + d), P(mx + .3, y + d), P(mx, y + d, h * .55)], '#3a2a1f', null);     // 입구
      poly(c, [P(x + w, y), P(x + w, y + d), P(mx, y + d, h), P(mx, y, h)], '#c9632a');           // 오른쪽 지붕
      poly(c, [P(mx, y, h), P(mx, y + d, h)], null, 'rgba(255,255,255,.5)', 2);
    },
    fire(c, f) {
      const cx = f.x + f.w / 2, cy = f.y + f.d / 2;
      for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; blob(c, cx + Math.cos(a) * .32, cy + Math.sin(a) * .32, .05, .1, '#8a8f93'); }
      box(c, cx - .25, cy - .06, .5, .12, .08, 0, '#7a4b2a'); box(c, cx - .06, cy - .25, .12, .5, .08, .06, '#8a5a35');
      const tt = performance.now() / 160;
      blob(c, cx, cy, .3 + Math.sin(tt) * .02, .2, '#E57A34'); blob(c, cx, cy, .38 + Math.sin(tt * 1.3) * .03, .13, '#E5A83A'); blob(c, cx, cy, .44, .07, '#fff3c4');
    },
    campchair(c, f) {
      floorShadow(c, f.x, f.y, f.w, f.d, .14); c.strokeStyle = '#3b464d'; c.lineWidth = Math.max(1.2, TW * .05);
      for (const [a, b] of [[[f.x, f.y], [f.x + f.w, f.y + f.d]], [[f.x + f.w, f.y], [f.x, f.y + f.d]]]) { c.beginPath(); c.moveTo(...P(a[0], a[1], 0)); c.lineTo(...P(b[0], b[1], .42)); c.stroke(); }
      box(c, f.x + .05, f.y + .05, f.w - .1, f.d - .1, .06, .36, f.c); box(c, f.x + .05, f.y + .05, f.w - .1, .1, .5, .4, shade(f.c, -.1));
    },
    surf(c, f) {
      const cx = f.x + f.w / 2, [bx, by] = P(cx, f.y + f.d, 0), [tx, ty] = P(cx - .15, f.y, f.h);
      c.save(); c.translate((bx + tx) / 2, (by + ty) / 2); c.rotate(Math.atan2(ty - by, tx - bx) + Math.PI / 2);
      const L = Math.hypot(tx - bx, ty - by) / 2, Wd = TW * .32;
      c.beginPath(); c.ellipse(0, 0, Wd, L, 0, 0, 7); c.fillStyle = '#fbf6ea'; c.fill(); c.strokeStyle = 'rgba(23,33,30,.45)'; c.lineWidth = 1.2; c.stroke();
      c.fillStyle = '#1F5E66'; c.fillRect(-Wd * .18, -L * .9, Wd * .36, L * 1.8); c.fillStyle = '#E57A34'; c.fillRect(-Wd * .9, -L * .05, Wd * 1.8, L * .1);
      c.restore();
    },
    pack(c, f) { floorShadow(c, f.x, f.y, f.w, f.d, .16); box(c, f.x, f.y, f.w, f.d, f.h, 0, '#1F5E66'); box(c, f.x + .08, f.y + f.d, f.w - .16, .08, .3, .15, '#E57A34'); box(c, f.x + .05, f.y, f.w - .1, f.d, .12, f.h, '#6F7F4C'); },
    signpost(c, f) {
      box(c, f.x, f.y, f.w, f.d, f.h, 0, '#a77a4a');
      const z0 = f.h - .75, Q = (a, z) => P(a, f.y + f.d + .02, z);
      poly(c, [Q(f.x - 1.1, z0), Q(f.x + f.w + 1.1, z0), Q(f.x + f.w + 1.1, z0 + .55), Q(f.x - 1.1, z0 + .55)], '#1F5E66', 'rgba(23,33,30,.6)', 1.5);
      const [ax, ay] = Q(f.x - 1.1, z0 + .27), [bx, by] = Q(f.x + f.w + 1.1, z0 + .27);
      c.save(); c.translate((ax + bx) / 2, (ay + by) / 2); c.transform(1, (by - ay) / (bx - ax), 0, 1, 0, 0);
      c.fillStyle = '#fff'; c.font = `900 ${TW * .34}px "Noto Sans KR", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('OUTSIDE.HAKU', 0, 0); c.restore();
    },
    wall(c, f) {
      box(c, f.x, f.y, f.w, f.d, f.h, 0, '#f1ebe0', { top: '#fbf8f2' });
      // OUTSIDE.HAKU 쪽 낮은 벽 앞면: 산과 바다 포스터
      if (f.y > MY - 1 && f.x >= MX && f.w > 4) {
        const fy = { y: f.y + f.d }, Q = (a, z) => P(a, f.y + f.d, z);
        wallRect(c, fy, f.x + .6, f.x + 2.0, .2, .95, '#fbf6ea'); poly(c, [Q(f.x + .7, .28), Q(f.x + 1.15, .78), Q(f.x + 1.45, .55), Q(f.x + 1.9, .85), Q(f.x + 1.9, .28)], '#2C6142', null); blob(c, f.x + 1.6, f.y + f.d, .8, .07, '#E57A34');
        wallRect(c, fy, f.x + 2.5, f.x + 3.9, .2, .95, '#cfe6ef'); poly(c, [Q(f.x + 2.5, .2), Q(f.x + 3.9, .2), Q(f.x + 3.9, .45), Q(f.x + 3.5, .55), Q(f.x + 3.1, .42), Q(f.x + 2.5, .55)], '#1F5E66', null);
      }
      // WOC.mag 쪽 낮은 벽 앞면: 빨간 띠
      if (f.y > MY - 1 && f.x < MX && f.w > 4) wallRect(c, { y: f.y + f.d }, f.x + .2, f.x + f.w - .2, .55, .7, '#C9402B', null);
    },
  };

  // ---- 앞뒤 순서 정하기: 뒤에 있는 것부터 그린다 ----
  function behind(a, b) { // a가 b 뒤에 있으면 true
    const ax = a.x + a.w <= b.x + 1e-3, ay = a.y + a.d <= b.y + 1e-3, bx = b.x + b.w <= a.x + 1e-3, by = b.y + b.d <= a.y + 1e-3;
    if ((ax || ay) && !(bx || by)) return true;
    if ((bx || by) && !(ax || ay)) return false;
    if ((ax || ay) && (bx || by)) return (a.x + a.w / 2 + a.y + a.d / 2) < (b.x + b.w / 2 + b.y + b.d / 2);
    return (a.z || 0) < (b.z || 0) || ((a.z || 0) === (b.z || 0) && (a.x + a.y) < (b.x + b.y));
  }
  function order(items) {
    const n = items.length, after = items.map(() => []);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = items[i], b = items[j];
      // 화면에서 겹칠 수 있는 것만 비교
      if (a.sx1 < b.sx0 || b.sx1 < a.sx0) continue;
      if (behind(a, b)) after[j].push(i); else after[i].push(j);
    }
    const out = [], mark = new Uint8Array(n);
    const visit = i => { if (mark[i]) return; mark[i] = 1; for (const k of after[i]) visit(k); out.push(items[i]); };
    for (let i = 0; i < n; i++) visit(i);
    return out;
  }
  const solidsToDraw = walls.concat(furniture.filter(f => !['rug', 'mat', 'sand'].includes(f.t)));

  // ---- 아바타 ----
  const sheets = {};
  function sheet(id) {
    if (!sheets[id]) { const im = new Image(); im.src = `img/${id}.png`; sheets[id] = im; }
    return sheets[id];
  }
  function avatar(c, u, t) {
    const [sx, sy] = P(u.dx, u.dy), S = TW * 2.5, im = sheet(u.avatar), fr = im.naturalWidth / 4;
    c.beginPath(); c.ellipse(sx, sy, TW * .42, TW * .2, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(60,40,20,.2)'; c.fill();
    let col = 0;
    if (u.walking) col = [1, 0, 2, 0][Math.floor(t / 125) % 4];
    else if ((u.dir === 0 || u.dir === 1) && (t + u.seed) % 4300 < 140) col = 3;
    if (im.complete && fr) c.drawImage(im, col * fr, u.dir * fr, fr, fr, sx - S / 2, sy - S * .93, S, S);
  }
  // 이름표는 가구에 가리지 않게 맨 위에 그린다
  function labels(c, u) {
    const [sx, sy] = P(u.dx, u.dy), S = TW * 2.5;
    c.font = `700 ${Math.max(11, TW * .5)}px "Noto Sans KR", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const nh = Math.max(17, TW * .78), nw = c.measureText(u.name).width + nh * .8, ny = sy + TW * .35;
    c.beginPath(); c.roundRect(sx - nw / 2, ny, nw, nh, nh / 2);
    c.fillStyle = u.me ? '#17211e' : 'rgba(255,255,255,.95)'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#17211e'; c.stroke();
    c.fillStyle = u.me ? '#fff' : '#17211e'; c.fillText(u.name, sx, ny + nh / 2 + .5);
  }

  function wrap(c, text, max) {
    const out = []; let line = '';
    for (const ch of text) { if (ch === '\n') { if (line) out.push(line); line = ''; if (out.length >= 4) break; continue; } if (c.measureText(line + ch).width > max && line) { out.push(line); line = ch; if (out.length === 4) break; } else line += ch; }
    if (out.length < 4 && line) out.push(line);
    if (out.length === 4 && out.join('').length < text.length) out[3] = out[3].slice(0, -1) + '…';
    return out;
  }
  function bubble(c, u, now) {
    if (u.typing && (!u.bubble || now - u.bubble.at > 1500)) u = { ...u, bubble: { text: '·'.repeat(1 + Math.floor(now / 350) % 3) + ' 입력 중', at: now } };
    if (!u.bubble) return;
    const age = now - u.bubble.at; if (age > 7000) return;
    c.save(); c.globalAlpha = age > 6200 ? 1 - (age - 6200) / 800 : 1;
    const fs = Math.max(13, TW * .56), lh = fs * 1.4;
    c.font = `500 ${fs}px "Noto Sans KR", sans-serif`;
    const lines = wrap(c, u.bubble.text, Math.max(190, TW * 12));
    const [sx, sy] = P(u.dx, u.dy), S = TW * 2.5;
    const w = Math.max(...lines.map(l => c.measureText(l).width)) + fs * 1.5, h = lines.length * lh + fs * .9;
    const x = sx - w / 2, y = sy - S * .86 - h - 10;
    c.beginPath(); c.roundRect(x + 3, y + 4, w, h, 12); c.fillStyle = 'rgba(23,33,30,.14)'; c.fill();
    c.beginPath(); c.roundRect(x, y, w, h, 12); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#17211e'; c.stroke();
    c.beginPath(); c.moveTo(sx - 7, y + h - 1); c.lineTo(sx, y + h + 9); c.lineTo(sx + 7, y + h - 1); c.fillStyle = '#fff'; c.fill();
    c.beginPath(); c.moveTo(sx - 7, y + h); c.lineTo(sx, y + h + 9); c.lineTo(sx + 7, y + h); c.stroke();
    c.fillStyle = '#17211e'; c.textAlign = 'left'; c.textBaseline = 'top';
    lines.forEach((l, i) => c.fillText(l, x + fs * .75, y + fs * .5 + i * lh));
    c.restore();
  }

  // 방 이름 팻말 (하쿠 AI OFFICE 사무실의 초록·남색 팻말)
  const SIGNS = { lounge: ['#E5A83A', 5.2, .25, 2.4], ceo: ['#17211e', 13.6, .25, 2.5], woc: ['#C9402B', 7.2, MY + .3, 1.6], outside: ['#1F5E66', 16.4, MY + .3, 1.6] };
  function signs(c) {
    for (const r of ROOMS) {
      const [col, x, y, z] = SIGNS[r.id], [sx, sy] = P(x, y, z);
      c.font = `900 ${Math.max(12, TW * .58)}px "Noto Sans KR", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      const h = Math.max(20, TW * .95), w = c.measureText(r.name).width + h;
      c.beginPath(); c.roundRect(sx - w / 2, sy - h / 2, w, h, 8); c.fillStyle = col; c.fill(); c.lineWidth = 2; c.strokeStyle = '#17211e'; c.stroke();
      c.fillStyle = '#fff'; c.fillText(r.name, sx, sy + 1);
    }
  }

  // 한 장면 그리기
  function scene(c, people, now, target) {
    const b = background();
    c.drawImage(b, b.ox, b.oy);
    if (target) { const [sx, sy] = P(target.x, target.y); c.beginPath(); c.ellipse(sx, sy, TW * .45, TW * .22, 0, 0, 7); c.strokeStyle = 'rgba(201,64,43,.85)'; c.lineWidth = 2.5; c.stroke(); }
    const items = solidsToDraw.map(f => ({ ...f, z: f.z || 0, kind: 'f' }));
    for (const u of people) items.push({ x: u.dx - .22, y: u.dy - .22, w: .44, d: .44, z: 0, kind: 'u', u });
    for (const it of items) { const xs = [P(it.x, it.y + it.d)[0], P(it.x + it.w, it.y)[0]]; it.sx0 = xs[0] - (it.kind === 'u' ? TW : 0); it.sx1 = xs[1] + (it.kind === 'u' ? TW : 0); }
    for (const it of order(items)) { if (it.kind === 'u') avatar(c, it.u, now); else (DRAW_F[it.t] || DRAW_F.cabinet)(c, it); }
    signs(c);
    for (const u of people) labels(c, u);
    for (const u of people) bubble(c, u, now);
  }

  window.DRAW = {
    setScale(tw) { TW = tw; }, get TW() { return TW; }, P, bounds,
    toWorld(sx, sy) { const a = sx / TW, b = sy / (TW / 2); return { x: (a + b) / 2, y: (b - a) / 2 }; },
    scene, sheet, reset() { bg = null; },
  };
})();
