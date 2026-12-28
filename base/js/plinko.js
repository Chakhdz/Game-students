'use strict';
App.games.plinko = (() => {
  const cv = $('#cv-plinko'), c = cv.getContext('2d'), W = 1000, H = 1000, TAU = Math.PI * 2;
  const L = 60, Rt = 940, TOP = 150, ROWS = 11, ROW_H = 54, PR = 7, BR = 15, SLOT_Y = TOP + ROWS * ROW_H + 20, FLOOR = 975, MAXS = 14;
  let slots = [], pegs = [], ball = null, path = null, fi = 0, phase = 'idle', raf = 0, active = false, hitT = 0, glow = [], landed = -1, token = 0;
  function layout() {
    pegs = []; const dx = 66;
    for (let r = 0; r < ROWS; r++) {
      const y = TOP + r * ROW_H, off = r % 2 ? dx / 2 : 0;
      for (let x = L + 30 + off; x <= Rt - 30; x += dx) pegs.push({ x, y });
    }
  }
  function setup() {
    let p = App.pool();
    if (p.length > MAXS) p = App.shuffle(p.slice()).slice(0, MAXS);
    slots = p.slice(); ball = null; path = null; phase = 'idle'; landed = -1; glow = pegs.map(() => 0);
    const tot = App.pool().length; $('#pl-note').textContent = tot > MAXS ? `Se ven ${MAXS} casillas de ${tot}; en cada tiro cambian y todos tienen la misma oportunidad.` : '';
  }
  const SW = () => (Rt - L) / Math.max(1, slots.length);
  const slotX = i => L + SW() * (i + .5);
  // simulación con física real + empuje sutil hacia la ranura elegida; se prueba hasta que caiga ahí
  function simulate(target, startX, gain) {
    const dt = 1 / 120, g = 1900, tx = slotX(target), frames = [], hits = [];
    let x = startX, y = 70, vx = (App.frand() - .5) * 40, vy = 0;
    for (let n = 0; n < 2400; n++) {
      vy += g * dt;
      const depth = Math.max(0, (y - TOP) / (SLOT_Y - TOP));
      vx += (tx - x) * gain * (.2 + depth * depth) * dt;
      vx *= .995; x += vx * dt; y += vy * dt;
      for (let j = 0; j < pegs.length; j++) {
        const pg = pegs[j], ddx = x - pg.x, ddy = y - pg.y, md = PR + BR, d2 = ddx * ddx + ddy * ddy;
        if (d2 < md * md) {
          const d = Math.sqrt(d2) || .01, nx = ddx / d, ny = ddy / d; x = pg.x + nx * md; y = pg.y + ny * md;
          const vn = vx * nx + vy * ny; if (vn < 0) { vx -= 1.5 * vn * nx; vy -= 1.5 * vn * ny; if (-vn > 120) hits.push([frames.length, j]); }
        }
      }
      if (x < L + BR) { x = L + BR; vx = Math.abs(vx) * .5; } if (x > Rt - BR) { x = Rt - BR; vx = -Math.abs(vx) * .5; }
      if (y > SLOT_Y) { // dentro de las ranuras: paredes divisoras
        const i = Math.max(0, Math.min(slots.length - 1, Math.floor((x - L) / SW()))), lo = L + i * SW() + BR + 3, hi = L + (i + 1) * SW() - BR - 3;
        if (lo < hi) { if (x < lo) { x = lo; vx = Math.abs(vx) * .4; } if (x > hi) { x = hi; vx = -Math.abs(vx) * .4; } } else x = (lo + hi) / 2;
      }
      if (y > FLOOR - BR) { y = FLOOR - BR; vy *= -.3; vx *= .7; if (Math.abs(vy) < 60) { frames.push([x, y]); break; } }
      frames.push([x, y]);
    }
    const i = Math.floor((frames.at(-1)[0] - L) / SW());
    return { frames, hits, slot: i };
  }
  function play() {
    if (phase !== 'idle' || !$('#reveal').hidden) return;
    if (!slots.length || landed >= 0 || slots.some(s => !App.pool().includes(s))) setup();
    const w = App.pick(); if (!w) return;
    if (!slots.includes(w)) slots[App.rand(slots.length)] = w; // más de 14: garantizar
    const ti = slots.indexOf(w);
    let res = null;
    for (let tries = 0; tries < 60 && !(res && res.slot === ti); tries++) {
      const sx = L + 80 + App.frand() * (Rt - L - 160);
      res = simulate(ti, sx, 1.2 + tries * .5);
    }
    if (res.slot !== ti) { // respaldo: deslizar al final hacia la ranura (nunca debería pasar)
      const tx = slotX(ti), f = res.frames, k0 = Math.floor(f.length * .7);
      for (let k = k0; k < f.length; k++) { const u = (k - k0) / (f.length - k0); f[k][0] += (tx - f[k][0]) * u; }
    }
    path = res; fi = 0; phase = 'drop'; landed = -1; window.__plinkoTarget = w; $('#btn-plinko').disabled = true;
    const my = ++token, speed = App.reduced ? 4 : 2; let acc = 0, lastT = 0, hi = 0;
    const step = t => {
      if (my !== token) return;
      const dt = lastT ? Math.min(50, t - lastT) : 16; lastT = t; acc += dt / (1000 / 120) * speed / 2;
      const n = Math.floor(acc); acc -= n; fi = Math.min(path.frames.length - 1, fi + n);
      while (hi < path.hits.length && path.hits[hi][0] <= fi) { glow[path.hits[hi][1]] = 1; if (t - hitT > 50) { hitT = t; Snd.tick(); } hi++; }
      ball = { x: path.frames[fi][0], y: path.frames[fi][1] };
      if (fi < path.frames.length - 1) raf = requestAnimationFrame(step);
      else {
        landed = ti; phase = 'idle'; $('#btn-plinko').disabled = false; Snd.pop();
        window.__plinkoLanded = slots[ti];
        setTimeout(() => { if (my === token) App.reveal(slots[ti], 'Cayó en su casilla'); }, 450 * App.motion);
      }
    };
    raf = requestAnimationFrame(step);
  }
  function rr(x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function draw() {
    c.clearRect(0, 0, W, H);
    rr(20, 10, W - 40, H - 16, 18); c.fillStyle = INK; c.fill();
    rr(32, 22, W - 64, H - 40, 12); const bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#22307E'); bg.addColorStop(1, '#0E1440'); c.fillStyle = bg; c.fill();
    // letrero
    c.save(); c.translate(500, 64); c.rotate(-.012); rr(-200, -34, 400, 68, 6); c.fillStyle = PAPEL; c.fill(); c.lineWidth = 5; c.strokeStyle = INK; c.stroke();
    c.font = `42px ${FD}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#E5006E'; c.fillText('PLINKO', 3, 5); c.fillStyle = INK; c.fillText('PLINKO', 0, 2); c.restore();
    // clavos de latón
    for (let j = 0; j < pegs.length; j++) {
      const p = pegs[j], gl = glow[j] || 0;
      if (gl > 0) { c.beginPath(); c.arc(p.x, p.y, PR + 10 * gl, 0, TAU); c.fillStyle = `rgba(255,201,77,${.5 * gl})`; c.fill(); glow[j] = Math.max(0, gl - .04); }
      const g = c.createRadialGradient(p.x - 2, p.y - 2, 1, p.x, p.y, PR); g.addColorStop(0, '#FFF1C2'); g.addColorStop(.5, '#D9A441'); g.addColorStop(1, '#7A5418');
      c.beginPath(); c.arc(p.x, p.y, PR, 0, TAU); c.fillStyle = g; c.fill();
    }
    // ranuras con nombres
    const n = slots.length, sw = SW();
    if (!n) { c.fillStyle = PAPEL; c.font = `48px ${FD}`; c.textAlign = 'center'; c.fillText('Sin elementos', 500, 500); c.font = `800 30px ${FT}`; c.fillText('Presiona Reiniciar', 500, 550); }
    for (let i = 0; i < n; i++) {
      const x = L + i * sw, on = i === landed, col = COLORS[i % COLORS.length];
      c.fillStyle = on ? '#FFC94D' : col; c.fillRect(x + 2, SLOT_Y, sw - 4, FLOOR - SLOT_Y);
      c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x + 2, SLOT_Y, sw - 4, 10);
      c.save(); c.translate(x + sw / 2, (SLOT_Y + FLOOR) / 2 + 8); c.rotate(-Math.PI / 2);
      const fs = Math.max(14, Math.min(40, sw * .5)), txt = fitText(c, slots[i], FLOOR - SLOT_Y - 30, fs, 12, 800);
      c.fillStyle = on ? INK : onCol(col); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 0, 1); c.restore();
    }
    for (let i = 0; i <= n; i++) { const x = L + i * sw; rr(x - 4, SLOT_Y - 14, 8, FLOOR - SLOT_Y + 14, 3); c.fillStyle = PAPEL; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); }
    c.fillStyle = '#8A5A2B'; c.fillRect(L - 4, FLOOR, Rt - L + 8, 12);
    // ficha
    const b = ball || (phase === 'idle' && landed < 0 && n ? { x: 500, y: 118 } : null);
    if (b) {
      c.beginPath(); c.ellipse(b.x + 4, b.y + 6, BR, BR * .9, 0, 0, TAU); c.fillStyle = 'rgba(0,0,0,.35)'; c.fill();
      const g = c.createRadialGradient(b.x - 5, b.y - 6, 1, b.x, b.y, BR); g.addColorStop(0, '#FFE3F0'); g.addColorStop(.35, '#E5006E'); g.addColorStop(1, '#7A0039');
      c.beginPath(); c.arc(b.x, b.y, BR, 0, TAU); c.fillStyle = g; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
      c.beginPath(); c.arc(b.x, b.y, BR * .45, 0, TAU); c.strokeStyle = 'rgba(247,235,211,.8)'; c.lineWidth = 2; c.stroke();
    }
  }
  function loop() { draw(); if (active) raf2 = requestAnimationFrame(loop); }
  let raf2 = 0;
  layout();
  cv.addEventListener('pointerdown', () => play());
  $('#btn-plinko').onclick = () => play();
  return {
    enter() { active = true; if (phase === 'idle') setup(); cancelAnimationFrame(raf2); loop(); },
    leave() { active = false; token++; cancelAnimationFrame(raf); cancelAnimationFrame(raf2); phase = 'idle'; $('#btn-plinko').disabled = false; },
    reset() { if (phase === 'idle') setup(); },
    play,
    key(e) { if (e.code === 'Space' || e.key === 'Enter') { play(); return true; } }
  };
})();
