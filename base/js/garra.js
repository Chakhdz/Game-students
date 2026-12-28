'use strict';
App.games.garra = (() => {
  const cv = $('#cv-garra'), c = cv.getContext('2d'), W = 1200, H = 900;
  const GL = 70, GR = 1130, GT = 110, GB = 800, RAIL = 140, CHUTE_X = 175, AREA_L = 300, AREA_R = 1110;
  let opening = null, toys = [], claw = { x: 700, y: 200, open: 1 }, held = null, phase = 'idle', countdown = 0, raf = 0, token = 0, dir = 0, manual = false, active = false;
  function setup() {
    let p = App.pool();
    if (p.length > 30) p = App.shuffle(p.slice()).slice(0, 30);
    const m = p.length, r0 = m <= 10 ? 54 : m <= 20 ? 48 : 44;
    // se dejan caer desde arriba y se acomodan solas: montón natural, sin cuadrícula
    toys = p.map((name, i) => {
      const r = r0 * (.93 + App.frand() * .14);
      return { name, r, x: AREA_L + r + App.frand() * (AREA_R - AREA_L - 2 * r), y: GB - r - App.frand() * 520 - (i / m) * 200,
        vx: 0, vy: 0, col: COLORS[App.rand(COLORS.length)], tint: (App.frand() - .5) * .16, rot: (App.frand() - .5) * .5, va: 0, spr: null };
    });
    for (let i = 0; i < (App.reduced ? 420 : 340); i++) physics(1 / 120);
    if (!App.reduced) toys.forEach(t => { t.y -= 18 + App.frand() * 26; t.vy = 0; }); // asentado visible al entrar
    toys.forEach(t => t.spr = sprite(t));
    held = null; claw = { x: 700, y: RAIL + 50, open: 1 }; phase = 'idle';
  }
  function physics(dt) {
    const g = 1800;
    for (const t of toys) {
      if (t === held || t.fixed) continue;
      t.vy += g * dt; t.x += t.vx * dt; t.y += t.vy * dt; t.rot += t.va * dt;
      t.vx *= .985; t.va *= .97;
      if (t.y > GB - t.r) { t.y = GB - t.r; if (t.vy > 0) t.vy *= -.22; t.vx *= .9; }
      if (t.x < AREA_L + t.r) { t.x = AREA_L + t.r; t.vx = Math.abs(t.vx) * .3; }
      if (t.x > AREA_R - t.r) { t.x = AREA_R - t.r; t.vx = -Math.abs(t.vx) * .3; }
    }
    for (let i = 0; i < toys.length; i++) for (let j = i + 1; j < toys.length; j++) {
      const a = toys[i], b = toys[j]; if (a === held || b === held) continue;
      const dx = b.x - a.x, dy = b.y - a.y, md = a.r + b.r - 3, d2 = dx * dx + dy * dy;
      if (d2 >= md * md) continue;
      const d = Math.sqrt(d2) || .01, nx = d2 ? dx / d : (App.frand() - .5), ny = d2 ? dy / d : 1, ov = md - d;
      const fa = a.fixed ? 0 : b.fixed ? 1 : .5, fb = 1 - fa;
      a.x -= nx * ov * fa; a.y -= ny * ov * fa; b.x += nx * ov * fb; b.y += ny * ov * fb;
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rv < 0) { const im = -.6 * rv; if (!a.fixed) { a.vx -= im * nx * 2 * fa; a.vy -= im * ny * 2 * fa; } if (!b.fixed) { b.vx += im * nx * 2 * fb; b.vy += im * ny * 2 * fb; } }
      const tv = (b.vx - a.vx) * -ny + (b.vy - a.vy) * nx; a.va += tv * .002; b.va -= tv * .002;
    }
  }
  const mix = (h, k) => { const n = parseInt(h.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
  // cápsula de plástico pre-dibujada (rápida en teléfono con 30 bolas)
  function sprite(t) {
    const r = t.r, pad = 6, S = Math.ceil((r * 1.15 + pad) * 2), o = document.createElement('canvas');
    const q = 2; o.width = o.height = S * q; const g = o.getContext('2d'); g.scale(q, q); g.translate(S / 2, S / 2);
    const base = mix(t.col, t.tint), TAU = Math.PI * 2;
    g.save(); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.clip();
    // mitad de color translúcida (arriba) y mitad crema (abajo)
    let gr = g.createRadialGradient(-r * .35, -r * .45, r * .05, 0, 0, r * 1.05);
    gr.addColorStop(0, mix(t.col, .55)); gr.addColorStop(.45, base); gr.addColorStop(1, mix(t.col, -.55));
    g.globalAlpha = .8; g.fillStyle = gr; g.fillRect(-r, -r, 2 * r, r + 1); g.globalAlpha = 1;
    gr = g.createRadialGradient(-r * .3, r * .1, r * .05, 0, 0, r * 1.05);
    gr.addColorStop(0, '#FFFBEF'); gr.addColorStop(.55, PAPEL); gr.addColorStop(1, '#B9A27A');
    g.fillStyle = gr; g.fillRect(-r, 0, 2 * r, r);
    // juguetito visible dentro del plástico
    g.globalAlpha = .5; g.fillStyle = mix(t.col, -.65); g.beginPath(); g.ellipse(r * .08, -r * .28, r * .34, r * .26, .3, 0, TAU); g.fill();
    g.beginPath(); g.arc(-r * .14, -r * .5, r * .12, 0, TAU); g.arc(r * .3, -r * .5, r * .12, 0, TAU); g.fill();
    g.globalAlpha = .45; g.fillStyle = '#FFFBEF'; g.fillRect(-r * .3, -r * .12, r * .55, r * .1); g.globalAlpha = 1;
    // costura
    g.fillStyle = 'rgba(27,21,18,.35)'; g.fillRect(-r, -2, 2 * r, 3); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(-r, 1, 2 * r, 1.5);
    // sombra interior (volumen) y luz de borde
    gr = g.createRadialGradient(-r * .2, -r * .25, r * .55, 0, 0, r);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(10,10,40,.38)'); g.fillStyle = gr; g.fillRect(-r, -r, 2 * r, 2 * r);
    g.lineWidth = r * .12; g.strokeStyle = 'rgba(160,190,255,.35)'; g.beginPath(); g.arc(0, 0, r - r * .07, .15 * Math.PI, .65 * Math.PI); g.stroke();
    g.restore();
    // brillo especular
    gr = g.createRadialGradient(-r * .38, -r * .5, 0, -r * .38, -r * .5, r * .42);
    gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.35, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(-r * .36, -r * .5, r * .42, r * .26, -.55, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(r * .42, -r * .52, r * .05, 0, TAU); g.fill();
    g.lineWidth = 2.5; g.strokeStyle = 'rgba(27,21,18,.75)'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
    return { cv: o, S };
  }
  function rrg(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  const tween = (dur, fn, my) => new Promise((res, rej) => {
    const t0 = performance.now(); dur *= App.motion;
    const st = t => { if (my !== token) return rej('cancel'); const k = dur <= 0 ? 1 : Math.min(1, (t - t0) / dur); fn(k); if (k < 1) requestAnimationFrame(st); else res(); };
    requestAnimationFrame(st);
  });
  const wait = (ms, my) => tween(ms, () => {}, my);
  async function play() {
    if (phase !== 'idle' || !$('#reveal').hidden) return;
    if (!toys.length || toys.some(t => !App.pool().includes(t.name))) setup();
    const w = App.pick(); if (!w) return;
    let toy = toys.find(t => t.name === w);
    if (!toy) { toy = toys[App.rand(toys.length)]; toy.name = w; }
    window.__clawTarget = w;
    const my = ++token; $('#btn-garra').disabled = true;
    try {
      // 1) el jugador (o el automático) mueve la garra durante 5 s
      phase = 'steer'; manual = false; dir = 0;
      const steerMs = 5000 * App.motion, t0 = performance.now(); let last = t0, phaseA = App.frand() * 6;
      await new Promise((res, rej) => {
        const st = t => {
          if (my !== token) return rej('cancel');
          const dt = Math.min(50, t - last) / 1000; last = t;
          countdown = Math.max(0, Math.ceil((steerMs - (t - t0)) / 1000));
          if (manual) claw.x += dir * 420 * dt;
          else claw.x = (AREA_L + AREA_R) / 2 + Math.sin(phaseA + (t - t0) / 650) * 330;
          claw.x = Math.max(AREA_L - 20, Math.min(AREA_R - 20, claw.x));
          if (t - t0 >= steerMs || phase === 'release') return res();
          requestAnimationFrame(st);
        };
        requestAnimationFrame(st);
      });
      // 2) se acomoda sobre el premio (con un pequeño ajuste "de mano")
      phase = 'align'; countdown = 0;
      const x0 = claw.x, over = (toy.x > x0 ? 1 : -1) * 18, d1 = Math.min(1400, 350 + Math.abs(toy.x + over - x0) * 1.6);
      Snd.motor(d1 / 1000 * App.motion);
      await tween(d1, k => claw.x = x0 + (toy.x + over - x0) * ease(k), my);
      await tween(260, k => claw.x = toy.x + over * (1 - ease(k)), my);
      // 3) baja
      toy.fixed = true; toy.vx = toy.vy = 0;
      phase = 'drop'; const y0 = claw.y, yT = toy.y - toy.r - 50;
      Snd.motor(1.1 * App.motion);
      await tween(1100, k => claw.y = y0 + (yT - y0) * ease(k), my);
      // 4) cierra
      Snd.clank();
      await tween(450, k => claw.open = 1 - k, my);
      held = toy; toy.fixed = false; await wait(200, my);
      // 5) sube
      if (!App.reduced) toys.forEach(t => { if (t !== toy && Math.abs(t.x - toy.x) < toy.r * 3) { t.vy -= 120 * App.frand(); t.vx += (t.x - toy.x) * .8; } });
      phase = 'lift'; Snd.motor(1.2 * App.motion);
      await tween(1200, k => { claw.y = yT + (RAIL + 50 - yT) * ease(k); toy.x = claw.x; toy.y = claw.y + 50 + toy.r * .9; toy.rot = Math.sin(k * 12) * .15; }, my);
      // 6) lleva al conducto de premios
      phase = 'carry'; const x1 = claw.x; Snd.motor(1.3 * App.motion);
      await tween(Math.max(600, Math.abs(x1 - CHUTE_X) * 1.4), k => { claw.x = x1 + (CHUTE_X - x1) * ease(k); toy.x = claw.x; toy.rot = Math.sin(k * 9) * .2; }, my);
      // 7) suelta
      phase = 'release'; Snd.clank(); toy.fixed = true; held = null;
      const ty0 = toy.y;
      await tween(700, k => { claw.open = Math.min(1, k * 2.5); toy.y = ty0 + (H + 140 - ty0) * k * k; toy.rot += .08; }, my);
      // la cápsula se abre y muestra el nombre
      phase = 'open'; opening = { name: toy.name, col: toy.col, r: 90, k: 0, tw: 0 };
      if (App.reduced) { Snd.pop(); await tween(600, k => opening.k = k, my); }
      else {
        await tween(700, k => opening.tw = k, my);      // gira para abrir
        Snd.pop();
        await tween(900, k => { opening.k = k; window.__clawOpenK = k; }, my);       // ¡pop! y sale el papelito
      }
      await wait(App.reduced ? 150 : 450, my);
      opening = null;
      phase = 'idle'; $('#btn-garra').disabled = false;
      window.__clawDelivered = toy.name;
      App.reveal(toy.name, '¡Sacaste el peluche!');
    } catch (e) { if (e !== 'cancel') throw e; }
  }
  /* ------------ dibujo ------------ */
  function rr(x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function drawToy(t) {
    if (!t.spr) t.spr = sprite(t);
    const rot = Math.max(-.45, Math.min(.45, t.rot));
    c.save(); c.translate(t.x, t.y); c.rotate(rot); c.drawImage(t.spr.cv, -t.spr.S / 2, -t.spr.S / 2, t.spr.S, t.spr.S); c.restore();
  }
  function drawOpening() {
    const { k, tw, r, col, name } = opening, TAU = Math.PI * 2, cx = 600, cy = 430, red = App.reduced;
    c.save(); c.fillStyle = `rgba(10,12,40,${.55 * Math.min(1, (red ? k : tw + k) * 2)})`; c.fillRect(GL, GT, GR - GL, GB - GT);
    c.translate(cx, cy);
    const e = ease(Math.min(1, k * 1.3)), sep = red ? 0 : e * r * 1.5;
    const half = (top) => {
      c.save();
      const twist = (top ? 1 : -1) * Math.sin(tw * Math.PI * 3) * .18 * (1 - k);
      c.translate(0, top ? -sep : sep); c.rotate(twist + (top ? -e * .4 : e * .3));
      c.beginPath(); c.arc(0, 0, r, top ? Math.PI : 0, top ? TAU : Math.PI); c.closePath();
      const g = c.createRadialGradient(-r * .35, -r * .4, r * .05, 0, 0, r * 1.05);
      if (top) { g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.4, col); g.addColorStop(1, mix(col, -.6)); c.globalAlpha = .8; }
      else { g.addColorStop(0, '#FFFBEF'); g.addColorStop(.6, PAPEL); g.addColorStop(1, '#9C8662'); }
      c.fillStyle = g; c.fill(); c.globalAlpha = 1; c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
      c.fillStyle = 'rgba(27,21,18,.4)'; c.fillRect(-r, top ? -4 : 0, 2 * r, 4);
      if (top) { c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(-r * .35, -r * .55, r * .3, r * .14, -.5, 0, TAU); c.fill(); }
      c.restore();
    };
    if (red) { c.globalAlpha = 1 - k; half(true); half(false); c.globalAlpha = 1; }
    else {
      // destello del «pop»
      if (k > 0 && k < .7) { const a = 1 - k / .7; c.strokeStyle = `rgba(255,201,77,${a})`; c.lineWidth = 6; c.lineCap = 'round';
        for (let i = 0; i < 12; i++) { const an = i / 12 * TAU, d0 = r * (.6 + k * 1.6), d1 = d0 + 40; c.beginPath(); c.moveTo(Math.cos(an) * d0, Math.sin(an) * d0); c.lineTo(Math.cos(an) * d1, Math.sin(an) * d1); c.stroke(); }
        c.lineCap = 'butt'; }
      half(false);
    }
    // papelito con el nombre que sale de adentro
    const s2 = red ? 1 : .15 + .85 * e, al = red ? k : Math.min(1, k * 2);
    c.save(); c.globalAlpha = al; c.rotate(red ? 0 : (1 - e) * -.5); c.scale(s2, s2);
    const txt = fitText(c, name, 460, 64, 16, 900); rr(-260, -46, 520, 92, 6); c.fillStyle = PAPEL; c.fill(); c.lineWidth = 5; c.strokeStyle = INK; c.stroke();
    c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 0, 3); c.restore();
    if (!red) half(true);
    c.restore();
  }
  function drawShadows() {
    for (const t of toys) {
      if (t === held || t.y > GB + 10) continue;
      const near = Math.max(0, 1 - (GB - t.r - t.y) / 260); if (near <= .02) continue;
      const g = c.createRadialGradient(t.x, GB - 2, 0, t.x, GB - 2, t.r * 1.1);
      g.addColorStop(0, `rgba(0,0,10,${.45 * near})`); g.addColorStop(1, 'rgba(0,0,10,0)');
      c.fillStyle = g; c.beginPath(); c.ellipse(t.x, GB - 2, t.r * 1.1, t.r * .28, 0, 0, Math.PI * 2); c.fill();
    }
  }
  function drawGlass() {
    c.save(); c.beginPath(); c.rect(GL, GT, GR - GL, GB - GT); c.clip();
    // tinte del cristal (más denso hacia las orillas)
    let g = c.createLinearGradient(GL, 0, GR, 0);
    g.addColorStop(0, 'rgba(170,210,255,.16)'); g.addColorStop(.12, 'rgba(170,210,255,.04)'); g.addColorStop(.88, 'rgba(170,210,255,.04)'); g.addColorStop(1, 'rgba(170,210,255,.18)');
    c.fillStyle = g; c.fillRect(GL, GT, GR - GL, GB - GT);
    // reflejo del techo
    g = c.createLinearGradient(0, GT, 0, GT + 120); g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(GL, GT, GR - GL, 120);
    // destellos diagonales
    const sk = (x, w, a) => { c.save(); c.translate(x, 0); c.transform(1, 0, -.32, 1, GT * .32, 0); const gg = c.createLinearGradient(0, 0, w, 0); gg.addColorStop(0, 'rgba(255,255,255,0)'); gg.addColorStop(.5, `rgba(255,255,255,${a})`); gg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gg; c.fillRect(0, GT, w, GB - GT); c.restore(); };
    sk(GL + 330, 130, .16); sk(GL + 490, 40, .2); sk(GL + 900, 70, .09);
    c.restore();
    // reflejo de las lucecitas en la parte baja
    for (let i = 0; i < 9; i++) { c.fillStyle = 'rgba(255,220,140,.10)'; c.beginPath(); c.ellipse(GL + 120 + i * 110, GB - 40, 22, 6, 0, 0, Math.PI * 2); c.fill(); }
    c.restore();
    // canto del vidrio: brillo en las orillas
    c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.55)'; c.strokeRect(GL + 8, GT + 8, GR - GL - 16, GB - GT - 16);
    c.lineWidth = 1.5; c.strokeStyle = 'rgba(120,170,255,.5)'; c.strokeRect(GL + 12, GT + 12, GR - GL - 24, GB - GT - 24);
    c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(GL + 9, GT + 9, 3, (GB - GT) * .45);
  }
  function drawClaw() {
    const { x, y, open } = claw;
    c.fillStyle = '#D9A441'; rr(x - 46, RAIL - 18, 92, 34, 6); c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke();
    c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.moveTo(x, RAIL + 10); c.lineTo(x, y); c.stroke();
    c.fillStyle = '#E5006E'; rr(x - 32, y - 6, 64, 34, 6); c.fill(); c.lineWidth = 4; c.stroke();
    c.lineCap = 'round'; c.lineJoin = 'round';
    [-1, 1].forEach(s => {
      const a = s * (.15 + open * .55), L1 = 48, L2 = 40;
      const x1 = x + s * 24 + Math.sin(a) * L1, y1 = y + 26 + Math.cos(a) * L1;
      const a2 = a - s * (1.0 - open * .3), x2 = x1 + Math.sin(a2) * L2, y2 = y1 + Math.cos(a2) * L2;
      c.beginPath(); c.moveTo(x + s * 24, y + 26); c.lineTo(x1, y1); c.lineTo(x2, y2);
      c.lineWidth = 13; c.strokeStyle = INK; c.stroke(); c.lineWidth = 7; c.strokeStyle = '#E8D9B5'; c.stroke();
    });
    c.lineCap = 'butt';
  }
  function draw() {
    c.clearRect(0, 0, W, H);
    // caseta de feria: madera pintada de añil
    rr(20, 10, W - 40, H - 20, 18); c.fillStyle = '#22307E'; c.fill();
    c.save(); c.clip(); c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 2;
    for (let x = 40; x < W; x += 46) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
    // toldo a rayas con orilla de picos
    const sw = 70;
    for (let i = 0, x = 20; x < W - 20; i++, x += sw) {
      c.fillStyle = i % 2 ? PAPEL : '#E5006E'; c.fillRect(x, 10, sw, 74);
      c.beginPath(); c.moveTo(x, 84); c.quadraticCurveTo(x + sw / 2, 116, x + sw, 84); c.fill();
    }
    c.restore();
    c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(20, 84); c.lineTo(W - 20, 84); c.stroke();
    // letrero pintado a mano
    c.save(); c.translate(600, 54); c.rotate(-.015);
    rr(-250, -38, 500, 76, 6); c.fillStyle = PAPEL; c.fill(); c.lineWidth = 6; c.strokeStyle = INK; c.stroke();
    c.font = `46px ${FD}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#E5006E'; c.fillText('LA GARRA', 4, 6); c.fillStyle = INK; c.fillText('LA GARRA', 0, 2);
    c.restore();
    // vitrina de noche
    const gl = c.createLinearGradient(0, GT, 0, GB); gl.addColorStop(0, '#0E1440'); gl.addColorStop(1, '#2D3FA8');
    c.fillStyle = gl; c.fillRect(GL, GT, GR - GL, GB - GT);
    for (let i = 0; i < 22; i++) { const x = GL + 26 + i * ((GR - GL - 52) / 21); c.beginPath(); c.arc(x, GT + 14, 6, 0, Math.PI * 2); c.fillStyle = i % 2 ? '#FFC94D' : '#F7EBD3'; c.fill(); }
    { const v = c.createRadialGradient(700, 460, 120, 700, 460, 720); v.addColorStop(0, 'rgba(90,120,255,.18)'); v.addColorStop(1, 'rgba(0,0,20,.45)'); c.fillStyle = v; c.fillRect(GL, GT, GR - GL, GB - GT); }
    c.fillStyle = '#8A5A2B'; c.fillRect(GL, GB, GR - GL, 22); // piso
    // buzón de premios
    c.fillStyle = '#E5006E'; c.fillRect(GL, 560, 200, GB - 560 + 22);
    c.fillStyle = '#FFA41B'; c.fillRect(GL, 548, 200, 16);
    c.fillStyle = INK; c.fillRect(GL + 25, 565, 150, 10);
    c.fillStyle = PAPEL; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 38px ${FT}`; c.fillText('PREMIO', GL + 100, 640);
    c.beginPath(); c.moveTo(GL + 76, 680); c.lineTo(GL + 124, 680); c.lineTo(GL + 100, 716); c.closePath(); c.fill();
    c.fillStyle = '#C9A55A'; c.fillRect(GL, RAIL - 6, GR - GL, 12);
    drawShadows();
    const pile = toys.filter(t => t !== held && t.y < H + 100);
    pile.forEach(drawToy);
    drawClaw();
    if (held) drawToy(held);
    drawGlass();
    c.lineWidth = 12; c.strokeStyle = '#FFA41B'; c.strokeRect(GL, GT, GR - GL, GB - GT);
    c.lineWidth = 3; c.strokeStyle = INK; c.strokeRect(GL - 6, GT - 6, GR - GL + 12, GB - GT + 12);
    // tablilla de mensajes
    rr(250, GB + 28, 700, 54, 4); c.fillStyle = INK; c.fill();
    c.fillStyle = PAPEL; c.font = `800 34px ${FT}`;
    const msg = { idle: toys.length ? '¡Presiona JUGAR!' : 'Sin elementos: presiona Reiniciar', steer: manual ? '¡Mueve la garra! ◀ ▶' : '◀ ▶ para mover · Soltar para bajar', align: 'Apuntando…', drop: 'Bajando…', lift: '¡Lo atrapó!', carry: 'Llevando el premio…', release: '¡Premio!', open: '¡Abriendo la cápsula!' }[phase];
    c.fillText(msg, 600, GB + 57);
    if (opening) drawOpening();
    if (phase === 'steer' && countdown > 0) {
      c.font = `150px ${FD}`; c.lineWidth = 14; c.lineJoin = 'round'; c.strokeStyle = INK; c.strokeText(countdown, 640, 340); c.fillStyle = '#FFA41B'; c.fillText(countdown, 640, 340);
    }
  }
  let lastT = 0;
  function loop(t) {
    const dt = Math.min(.033, ((t || 0) - (lastT || t || 0)) / 1000); lastT = t || 0;
    if (dt > 0) { physics(dt / 2); physics(dt / 2); }
    draw(); if (active) raf = requestAnimationFrame(loop);
  }
  // controles
  const hold = (id, d) => {
    const b = $(id);
    b.addEventListener('pointerdown', e => { e.preventDefault(); if (phase === 'steer') { manual = true; dir = d; } else if (phase === 'idle') play(); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, () => { if (dir === d) dir = 0; }));
  };
  hold('#g-izq', -1); hold('#g-der', 1);
  $('#g-soltar').onclick = () => { if (phase === 'steer') phase = 'release'; else if (phase === 'idle') play(); };
  $('#btn-garra').onclick = () => play();
  document.addEventListener('keyup', e => { if (App.route === 'garra' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) dir = 0; });
  return {
    enter() { active = true; if (phase === 'idle') setup(); cancelAnimationFrame(raf); lastT = 0; loop(); },
    leave() { active = false; token++; opening = null; cancelAnimationFrame(raf); phase = 'idle'; $('#btn-garra').disabled = false; },
    reset() { if (phase === 'idle') setup(); },
    play,
    key(e) {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { if (phase === 'steer') { manual = true; dir = e.key === 'ArrowLeft' ? -1 : 1; } return true; }
      if (e.code === 'Space' || e.key === 'Enter' || e.key === 'ArrowDown') { if (phase === 'steer') phase = 'release'; else play(); return true; }
    }
  };
})();
