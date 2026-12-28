'use strict';
App.games.botella = (() => {
  const cv = $('#cv-botella'), c = cv.getContext('2d'), S = 1000, CX = 500, CY = 500, R = 300, TAU = Math.PI * 2;
  let names = [], rot = -Math.PI / 2 + .6, spinning = false, raf = 0, landed = -1;
  const mod = (a, m) => ((a % m) + m) % m;
  const angOf = i => i / names.length * TAU - Math.PI / 2;
  const idxAt = () => names.length ? Math.round(mod(rot + Math.PI / 2, TAU) / (TAU / names.length)) % names.length : -1;
  function setup() {
    let p = App.pool();
    if (p.length > 60) p = App.shuffle(p.slice()).slice(0, 60);
    names = p; landed = -1; draw();
    const tot = App.pool().length; $('#bo-note').textContent = tot > 60 ? `Se ven 60 de ${tot}; en cada giro cambian y todos tienen la misma oportunidad.` : '';
  }
  function rr(x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function drawBottle() {
    c.save(); c.translate(CX, CY); c.rotate(rot);
    // sombra en el petate
    c.save(); c.translate(10, 16); c.globalAlpha = .35; c.fillStyle = '#000'; bottlePath(); c.fill(); c.restore();
    const g = c.createLinearGradient(0, -46, 0, 46); g.addColorStop(0, '#0B5E40'); g.addColorStop(.3, '#2FBF86'); g.addColorStop(.55, '#0E8A5F'); g.addColorStop(1, '#063D29');
    bottlePath(); c.fillStyle = g; c.fill(); c.lineWidth = 5; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
    // etiqueta
    rr(-150, -40, 120, 80, 6); c.fillStyle = PAPEL; c.fill(); c.lineWidth = 3; c.stroke();
    c.save(); c.translate(-90, 0); c.rotate(Math.PI / 2); c.fillStyle = '#E5006E'; c.font = `30px ${FD}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('★', 0, 2); c.restore();
    // brillo de vidrio
    c.fillStyle = 'rgba(255,255,255,.45)'; rr(-210, -32, 170, 9, 4); c.fill(); rr(40, -16, 120, 6, 3); c.fill();
    // corcholata
    rr(182, -20, 26, 40, 4); c.fillStyle = '#D7262E'; c.fill(); c.lineWidth = 4; c.stroke();
    c.restore();
  }
  function bottlePath() { // apunta hacia +x
    c.beginPath(); c.moveTo(-230, -44); c.lineTo(-10, -44); c.quadraticCurveTo(60, -44, 100, -16); c.lineTo(185, -16); c.lineTo(185, 16); c.lineTo(100, 16); c.quadraticCurveTo(60, 44, -10, 44); c.lineTo(-230, 44); c.quadraticCurveTo(-246, 0, -230, -44); c.closePath();
  }
  function draw() {
    c.clearRect(0, 0, S, S);
    const n = names.length;
    // petate redondo
    c.beginPath(); c.arc(CX, CY + 10, 470, 0, TAU); c.fillStyle = 'rgba(0,0,0,.35)'; c.fill();
    c.beginPath(); c.arc(CX, CY, 470, 0, TAU); c.fillStyle = INK; c.fill();
    c.beginPath(); c.arc(CX, CY, 460, 0, TAU); c.fillStyle = '#C9A55A'; c.fill();
    c.save(); c.clip(); c.strokeStyle = 'rgba(90,60,20,.28)'; c.lineWidth = 3;
    for (let r = 40; r < 470; r += 22) { c.beginPath(); c.arc(CX, CY, r, 0, TAU); c.stroke(); }
    c.restore();
    c.beginPath(); c.arc(CX, CY, R - 30, 0, TAU); c.fillStyle = '#E5006E'; c.fill(); c.lineWidth = 5; c.strokeStyle = INK; c.stroke();
    c.beginPath(); c.arc(CX, CY, R - 50, 0, TAU); c.fillStyle = '#22307E'; c.fill(); c.lineWidth = 3; c.stroke();
    c.save(); c.setLineDash([4, 12]); c.lineCap = 'round'; c.lineWidth = 3; c.strokeStyle = 'rgba(247,235,211,.7)'; c.beginPath(); c.arc(CX, CY, R - 40, 0, TAU); c.stroke(); c.restore();
    if (!n) {
      c.fillStyle = PAPEL; c.font = `48px ${FD}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Sin elementos', CX, CY - 20);
      c.font = `800 30px ${FT}`; c.fillText('Presiona Reiniciar', CX, CY + 36); return;
    }
    const cur = spinning ? idxAt() : landed;
    const big = n <= 16, fs = big ? 40 : n <= 30 ? 30 : n <= 45 ? 22 : 17;
    for (let i = 0; i < n; i++) {
      const a = angOf(i), on = i === cur, col = COLORS[i % COLORS.length];
      // muesca de color en el aro
      c.beginPath(); c.arc(CX, CY, R - 30, a - TAU / n / 2, a + TAU / n / 2); c.lineWidth = 12; c.strokeStyle = on ? '#FFC94D' : col; c.stroke();
      c.save(); c.translate(CX + Math.cos(a) * (R - 6), CY + Math.sin(a) * (R - 6));
      let ta = a; const flip = Math.cos(a) < -1e-6; if (flip) ta += Math.PI; c.rotate(ta);
      const maxW = 470 - R - 10, txt = fitText(c, names[i], maxW - 20, on ? fs + 4 : fs, 11, 800), w = Math.min(maxW, c.measureText(txt).width + 22), h = (on ? fs + 4 : fs) * 1.25;
      const x0 = flip ? -w : 0;
      rr(x0, -h / 2, w, h, 5); c.fillStyle = on ? '#FFC94D' : PAPEL; c.fill(); c.lineWidth = on ? 4 : 2.5; c.strokeStyle = INK; c.stroke();
      c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, x0 + w / 2, 2);
      c.restore();
    }
    drawBottle();
    c.beginPath(); c.arc(CX, CY, 14, 0, TAU); c.fillStyle = '#D9A441'; c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
  }
  function spin() {
    if (spinning || !$('#reveal').hidden) return;
    if (!names.length || names.some(x => !App.pool().includes(x))) setup();
    const w = App.pick(); if (!w) return;
    if (!names.includes(w)) names[App.rand(names.length)] = w; // >60: garantizar
    const n = names.length, s = TAU / n, wi = names.indexOf(w);
    const final = angOf(wi) + (App.frand() - .5) * s * .5;
    const turns = 3 + App.rand(3), rot0 = rot, delta = mod(final - rot0, TAU) + turns * TAU;
    const dur = (4800 + App.frand() * 1400) * App.motion, t0 = performance.now();
    let last = idxAt(); spinning = true; landed = -1; $('#btn-botella').disabled = true; Snd.motor(.4);
    const step = t => {
      const k = Math.min(1, (t - t0) / dur);
      // desaceleración por fricción, con un pequeño tambaleo al final
      rot = rot0 + delta * easeOut(k, 3.2) + (App.reduced ? 0 : Math.sin(k * 40) * .012 * k * (1 - k) * 4);
      const i = idxAt(); if (i !== last) { last = i; Snd.tick(); }
      draw();
      if (k < 1) raf = requestAnimationFrame(step);
      else {
        rot = rot0 + delta; spinning = false; landed = idxAt(); draw();
        window.__bottleLanded = names[landed];
        $('#btn-botella').disabled = false; Snd.pop();
        setTimeout(() => App.reveal(names[landed], 'La botella apuntó'), 400 * App.motion);
      }
    };
    raf = requestAnimationFrame(step);
  }
  cv.addEventListener('pointerdown', () => spin());
  $('#btn-botella').onclick = () => spin();
  return {
    enter() { if (!spinning) setup(); },
    leave() { cancelAnimationFrame(raf); spinning = false; $('#btn-botella').disabled = false; },
    reset() { if (!spinning) setup(); },
    play: spin,
    key(e) { if (e.code === 'Space' || e.key === 'Enter') { spin(); return true; } }
  };
})();
