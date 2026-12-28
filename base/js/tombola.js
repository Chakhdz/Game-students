'use strict';
App.games.tombola = (() => {
  const cv = $('#cv-tombola'), c = cv.getContext('2d'), W = 1200, H = 900, CX = 500, CY = 390, R = 310, TAU = Math.PI * 2;
  const EXIT = { x: CX, y: CY + R + 30 }, TRAY = { x: 1010, y: 810 };
  let balls = [], drumA = 0, drumW = 0, phase = 'idle', raf = 0, active = false, last = 0, sndT = 0, token = 0, out = null, kick = 0;
  function setup() {
    let p = App.pool(); if (p.length > 40) p = App.shuffle(p.slice()).slice(0, 40);
    const r = p.length <= 15 ? 40 : p.length <= 28 ? 34 : 29;
    balls = p.map((name, i) => {
      const a = App.frand() * TAU, d = App.frand() * (R - r - 10);
      return { name, num: App.number(name), x: CX + Math.cos(a) * d, y: CY + R * .4 - App.frand() * R * .8, vx: 0, vy: 0, r, col: COLORS[(App.number(name) - 1) % COLORS.length], spin: App.frand() * TAU };
    });
    out = null; phase = 'idle'; drumW = 0;
  }
  function physics(dt) {
    const g = 1500;
    for (const b of balls) {
      b.vy += g * dt;
      if (kick > 0) { b.vx += (App.frand() - .5) * 5200 * dt; b.vy -= App.frand() * 3600 * dt; }
      b.x += b.vx * dt; b.y += b.vy * dt; b.spin += b.vx * dt / b.r;
      const dx = b.x - CX, dy = b.y - CY, d = Math.hypot(dx, dy) || 1, lim = R - 14 - b.r;
      if (d > lim) {
        const nx = dx / d, ny = dy / d; b.x = CX + nx * lim; b.y = CY + ny * lim;
        const vn = b.vx * nx + b.vy * ny;
        if (vn > 0) { b.vx -= 1.65 * vn * nx; b.vy -= 1.65 * vn * ny; if (vn > 260) snd(); }
        const tx = -ny, ty = nx, vt = b.vx * tx + b.vy * ty, wall = drumW * R;
        b.vx += (wall - vt) * .25 * tx; b.vy += (wall - vt) * .25 * ty;
      }
    }
    for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
      const a = balls[i], b = balls[j], dx = b.x - a.x, dy = b.y - a.y, md = a.r + b.r, d2 = dx * dx + dy * dy;
      if (d2 >= md * md || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, ov = (md - d) / 2;
      a.x -= nx * ov; a.y -= ny * ov; b.x += nx * ov; b.y += ny * ov;
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rv < 0) { const im = -.9 * rv; a.vx -= im * nx; a.vy -= im * ny; b.vx += im * nx; b.vy += im * ny; if (-rv > 350) snd(); }
    }
  }
  function snd() { const t = performance.now(); if (t - sndT > 45) { sndT = t; Snd.bounce(); } }
  const tween = (dur, fn, my) => new Promise((res, rej) => { const t0 = performance.now(); dur *= App.motion; const st = t => { if (my !== token) return rej('cancel'); const k = Math.min(1, (t - t0) / Math.max(1, dur)); fn(k); if (k < 1) requestAnimationFrame(st); else res(); }; requestAnimationFrame(st); });
  async function play() {
    if (phase !== 'idle' || !$('#reveal').hidden) return;
    if (!balls.length || out || balls.some(b => !App.pool().includes(b.name))) setup();
    const w = App.pick(); if (!w) return;
    let ball = balls.find(b => b.name === w);
    if (!ball) { ball = balls[App.rand(balls.length)]; ball.name = w; ball.num = App.number(w); ball.col = COLORS[(ball.num - 1) % COLORS.length]; }
    window.__tombolaTarget = w;
    const my = ++token; $('#btn-tombola').disabled = true; phase = 'mix';
    try {
      Snd.roll(3 * App.motion);
      await tween(3000, k => { drumW = Math.sin(Math.min(1, k * 1.3) * Math.PI) * 7 + (k < .8 ? 2 : 0); kick = k < .85 ? 1 : 0; }, my);
      kick = 0; phase = 'settle';
      await tween(700, k => { drumW *= .9; }, my);
      drumW = 0;
      // la pelotita sale por la compuerta y rueda por el conducto
      phase = 'out'; balls = balls.filter(b => b !== ball); out = ball;
      const x0 = ball.x, y0 = ball.y, inner = { x: CX, y: CY + R - 14 - ball.r };
      await tween(600, k => { const e = ease(k); ball.x = x0 + (inner.x - x0) * e; ball.y = y0 + (inner.y - y0) * e; }, my);
      Snd.clank();
      await tween(450, k => { ball.y = inner.y + (EXIT.y - inner.y) * k * k; }, my);
      Snd.roll(1.3 * App.motion);
      await tween(1300, k => { const e = easeOut(k, 2); ball.x = EXIT.x + (TRAY.x - EXIT.x) * e; ball.y = EXIT.y + (TRAY.y - EXIT.y) * e - Math.abs(Math.sin(k * 9)) * 14 * (1 - k); ball.spin += .18 * (1 - k); }, my);
      phase = 'open'; Snd.pop();
      await tween(900, k => { ball.open = k; }, my);
      phase = 'idle'; $('#btn-tombola').disabled = false;
      window.__tombolaOut = ball.name;
      App.reveal(ball.name, 'Pelotita número ' + ball.num);
    } catch (e) { if (e !== 'cancel') throw e; }
  }
  function drawBall(b) {
    c.save(); c.translate(b.x, b.y);
    const o = b.open || 0, r = b.r * (1 + o * .6);
    if (o > 0) { // se abre en dos mitades y deja ver el boleto
      const sep = o * r * .9;
      c.lineWidth = 3; c.strokeStyle = INK;
      c.save(); c.translate(0, -sep); c.beginPath(); c.arc(0, 0, r, Math.PI, 0); c.closePath(); c.fillStyle = b.col; c.fill(); c.stroke(); c.restore();
      c.save(); c.translate(0, sep); c.beginPath(); c.arc(0, 0, r, 0, Math.PI); c.closePath(); c.fillStyle = b.col; c.fill(); c.stroke(); c.restore();
      c.globalAlpha = o; c.fillStyle = PAPEL; rrect(-175, -34, 350, 68, 4); c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke(); c.globalAlpha = 1;
      const txt = fitText(c, b.name, 320, 46, 14, 900); c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 0, 2);
      c.restore(); return;
    }
    // sombreado fijo a la luz (no gira) + número que gira
    const g = c.createRadialGradient(-r * .35, -r * .42, r * .05, 0, 0, r * 1.05); g.addColorStop(0, '#fff6dc'); g.addColorStop(.3, b.col); g.addColorStop(1, shade(b.col));
    c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = g; c.fill();
    c.save(); c.rotate(b.spin);
    c.beginPath(); c.arc(0, 0, r * .56, 0, TAU); c.fillStyle = PAPEL; c.fill();
    c.fillStyle = INK; c.font = `900 ${Math.round(r * (b.num > 9 ? .62 : .76))}px ${FT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(b.num, 0, 2);
    c.restore();
    const sh = c.createRadialGradient(-r * .2, -r * .25, r * .55, 0, 0, r); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(10,10,40,.32)');
    c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = sh; c.fill();
    c.lineWidth = r * .1; c.strokeStyle = 'rgba(170,200,255,.35)'; c.beginPath(); c.arc(0, 0, r * .93, .15 * Math.PI, .65 * Math.PI); c.stroke();
    const hl = c.createRadialGradient(-r * .38, -r * .5, 0, -r * .38, -r * .5, r * .42); hl.addColorStop(0, 'rgba(255,255,255,.9)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = hl; c.beginPath(); c.ellipse(-r * .36, -r * .5, r * .42, r * .26, -.55, 0, TAU); c.fill();
    c.lineWidth = 2; c.strokeStyle = 'rgba(27,21,18,.6)'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke();
    c.restore();
  }
  function shade(h) { const n = parseInt(h.slice(1), 16); const f = v => Math.round(v * .6); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }
  function rrect(x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  const brass = (x0, y0, x1, y1) => { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, '#7A5418'); g.addColorStop(.45, '#F2D27A'); g.addColorStop(.6, '#D9A441'); g.addColorStop(1, '#8C6020'); return g; };
  function draw() {
    c.clearRect(0, 0, W, H);
    // base de madera y patas de hierro
    c.fillStyle = INK; c.beginPath(); c.moveTo(CX - 40, CY); c.lineTo(CX - 262, H - 34); c.lineTo(CX - 218, H - 34); c.lineTo(CX, CY + 44); c.fill();
    c.beginPath(); c.moveTo(CX + 40, CY); c.lineTo(CX + 262, H - 34); c.lineTo(CX + 218, H - 34); c.lineTo(CX, CY + 44); c.fill();
    rrect(CX - 330, H - 46, 660, 36, 4); c.fillStyle = '#8A5A2B'; c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
    c.fillStyle = '#FFA41B'; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(CX - 280 + i * 70, H - 28, 5, 0, TAU); c.fill(); }
    // conducto de latón
    c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#B8862B'; c.lineWidth = 92; c.beginPath(); c.moveTo(EXIT.x, EXIT.y - 10); c.lineTo(EXIT.x + 30, EXIT.y + 40); c.lineTo(TRAY.x, TRAY.y); c.stroke();
    c.strokeStyle = '#241a12'; c.lineWidth = 72; c.stroke(); c.lineCap = 'butt';
    // charola-boleto
    c.save(); c.translate(TRAY.x + 10, TRAY.y + 20); c.rotate(-.03);
    rrect(-88, -30, 176, 62, 4); c.fillStyle = '#E5006E'; c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
    c.fillStyle = PAPEL; c.font = `26px ${FD}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('¡SALIÓ!', 0, 3); c.restore();
    // tambor de vidrio
    c.beginPath(); c.arc(CX, CY, R, 0, TAU); c.fillStyle = 'rgba(247,235,211,.10)'; c.fill();
    balls.forEach(drawBall);
    c.save(); c.translate(CX, CY); c.rotate(drumA);
    c.strokeStyle = 'rgba(242,210,122,.75)'; c.lineWidth = 5;
    for (let i = 0; i < 8; i++) { c.rotate(TAU / 8); c.beginPath(); c.arc(0, 0, R - 7, -.08, .08); c.stroke(); c.beginPath(); c.moveTo(R * .9, 0); c.lineTo(R - 7, 0); c.stroke(); }
    c.restore();
    c.beginPath(); c.arc(CX, CY, R, 0, TAU); c.lineWidth = 22; c.strokeStyle = brass(CX - R, CY - R, CX + R, CY + R); c.stroke();
    c.lineWidth = 3; c.strokeStyle = INK; c.beginPath(); c.arc(CX, CY, R + 11, 0, TAU); c.stroke(); c.beginPath(); c.arc(CX, CY, R - 11, 0, TAU); c.stroke();
    c.fillStyle = '#5a3d10'; for (let i = 0; i < 20; i++) { const a = i / 20 * TAU + drumA; c.beginPath(); c.arc(CX + Math.cos(a) * R, CY + Math.sin(a) * R, 3.5, 0, TAU); c.fill(); }
    c.fillStyle = 'rgba(255,248,225,.20)'; c.beginPath(); c.ellipse(CX - R * .45, CY - R * .45, R * .28, R * .11, -.8, 0, TAU); c.fill();
    c.beginPath(); c.arc(CX, CY, 28, 0, TAU); c.fillStyle = brass(CX - 28, CY - 28, CX + 28, CY + 28); c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
    // compuerta
    c.fillStyle = brass(EXIT.x - 50, 0, EXIT.x + 50, 0); c.fillRect(EXIT.x - 50, CY + R - 6, 100, 24); c.lineWidth = 3; c.strokeStyle = INK; c.strokeRect(EXIT.x - 50, CY + R - 6, 100, 24);
    // manivela
    const hx = CX + R + 95, hy = CY, ha = drumA * 1.5;
    c.strokeStyle = brass(CX + R, hy - 7, CX + R, hy + 7); c.lineWidth = 16; c.beginPath(); c.moveTo(CX + R, CY); c.lineTo(hx, hy); c.stroke();
    c.beginPath(); c.arc(hx, hy, 30, 0, TAU); c.fillStyle = INK; c.fill();
    const ex = hx + Math.cos(ha) * 90, ey = hy + Math.sin(ha) * 90;
    c.lineCap = 'round'; c.lineWidth = 18; c.strokeStyle = INK; c.beginPath(); c.moveTo(hx, hy); c.lineTo(ex, ey); c.stroke(); c.lineWidth = 10; c.strokeStyle = '#D9A441'; c.stroke(); c.lineCap = 'butt';
    c.beginPath(); c.arc(ex, ey, 26, 0, TAU); c.fillStyle = '#E5006E'; c.fill(); c.lineWidth = 5; c.strokeStyle = INK; c.stroke();
    c.fillStyle = PAPEL; c.font = `800 34px ${FT}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.fillText({ idle: balls.length || out ? '¡Gira la manivela!' : 'Sin elementos: presiona Reiniciar', mix: '¡Revolviendo!', settle: 'Y la pelotita es…', out: '¡Ahí viene!', open: '' }[phase] || '', hx + 20, 70);
    if (out) drawBall(out);
  }
  function loop(t) {
    const dt = Math.min(.033, (t - (last || t)) / 1000); last = t;
    drumA += drumW * dt;
    const sub = 3; for (let i = 0; i < sub; i++) physics(dt / sub);
    draw(); if (active) raf = requestAnimationFrame(loop);
  }
  cv.addEventListener('pointerdown', () => play());
  $('#btn-tombola').onclick = () => play();
  return {
    enter() { active = true; if (phase === 'idle') setup(); last = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); },
    leave() { active = false; token++; cancelAnimationFrame(raf); phase = 'idle'; kick = 0; drumW = 0; $('#btn-tombola').disabled = false; },
    reset() { if (phase === 'idle') setup(); },
    play,
    key(e) { if (e.code === 'Space' || e.key === 'Enter') { play(); return true; } }
  };
})();
