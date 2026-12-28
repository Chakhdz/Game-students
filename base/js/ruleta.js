'use strict';
App.games.ruleta = (() => {
  const cv = $('#cv-ruleta'), c = cv.getContext('2d'), S = 1000, CX = 500, CY = 510, R = 450, TAU = Math.PI * 2;
  let names = [], rot = 0, spinning = false, raf = 0, drag = null;
  const mod = (a, m) => ((a % m) + m) % m;
  function setup() {
    let p = App.pool();
    if (p.length > 60) p = App.shuffle(p.slice()).slice(0, 60);
    names = p; draw();
  }
  const idxAt = () => names.length ? Math.floor(mod(-rot, TAU) / (TAU / names.length)) % names.length : -1;
  function draw() {
    c.clearRect(0, 0, S, S);
    const n = names.length;
    // aro de feria: tinta, banda de papel con focos y filo punteado
    c.beginPath(); c.arc(CX, CY + 12, R + 46, 0, TAU); c.fillStyle = 'rgba(0,0,0,.35)'; c.fill();
    c.beginPath(); c.arc(CX, CY, R + 46, 0, TAU); c.fillStyle = INK; c.fill();
    c.beginPath(); c.arc(CX, CY, R + 38, 0, TAU); c.fillStyle = PAPEL; c.fill();
    for (let i = 0; i < 48; i++) { // dientes de papel picado
      const a = i / 48 * TAU, a2 = (i + .5) / 48 * TAU;
      c.beginPath(); c.moveTo(CX + Math.cos(a) * (R + 6), CY + Math.sin(a) * (R + 6)); c.lineTo(CX + Math.cos(a2) * (R + 13), CY + Math.sin(a2) * (R + 13)); c.lineTo(CX + Math.cos(a + TAU / 48) * (R + 6), CY + Math.sin(a + TAU / 48) * (R + 6));
      c.fillStyle = i % 2 ? '#E5006E' : '#2D3FA8'; c.fill();
    }
    for (let i = 0; i < 24; i++) {
      const a = (i + .5) / 24 * TAU, x = CX + Math.cos(a) * (R + 26), y = CY + Math.sin(a) * (R + 26), on = (i + Math.floor(rot * 3)) % 2;
      c.beginPath(); c.arc(x, y, 8.5, 0, TAU); c.fillStyle = on ? '#FFC94D' : '#B49A6C'; c.fill();
      c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
      if (on) { c.beginPath(); c.arc(x - 2.5, y - 2.5, 2.6, 0, TAU); c.fillStyle = '#fff8e0'; c.fill(); }
    }
    c.beginPath(); c.arc(CX, CY, R + 4, 0, TAU); c.fillStyle = INK; c.fill();
    if (n === 0) { c.fillStyle = PAPEL; c.font = `54px ${FD}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Sin elementos', CX, CY - 20); c.font = `800 38px ${FT}`; c.fillText('Presiona Reiniciar o cambia la lista', CX, CY + 50); return; }
    const s = TAU / n;
    for (let i = 0; i < n; i++) {
      const a0 = rot + i * s - Math.PI / 2;
      c.beginPath(); c.moveTo(CX, CY); c.arc(CX, CY, R, a0, a0 + s); c.closePath();
      let col = COLORS[i % COLORS.length]; if (i === n - 1 && n % COLORS.length === 1 && n > 1) col = COLORS[2];
      c.fillStyle = col; c.fill(); c.lineWidth = n > 40 ? 1.5 : 3; c.strokeStyle = INK; c.stroke();
      c.save(); c.translate(CX, CY); c.rotate(a0 + s / 2);
      const arcH = Math.min(s * R * .66, 74);
      const txt = fitText(c, names[i], R - 120, Math.max(13, Math.min(64, arcH)), 12);
      c.textAlign = 'right'; c.textBaseline = 'middle';
      c.fillStyle = onCol(col); c.fillText(txt, R - 26, 1); c.restore();
    }
    // filo punteado dentro de los gajos
    c.save(); c.setLineDash([3, 11]); c.lineCap = 'round'; c.lineWidth = 3; c.strokeStyle = 'rgba(247,235,211,.75)';
    c.beginPath(); c.arc(CX, CY, R - 12, 0, TAU); c.stroke(); c.restore();
    // centro: sol de lotería
    c.beginPath();
    for (let i = 0; i < 32; i++) { const r = i % 2 ? 62 : 92, a = i / 32 * TAU + rot * .25; c.lineTo(CX + Math.cos(a) * r, CY + Math.sin(a) * r); }
    c.closePath(); c.fillStyle = '#FFA41B'; c.fill(); c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = INK; c.stroke();
    c.beginPath(); c.arc(CX, CY, 62, 0, TAU); c.fillStyle = PAPEL; c.fill(); c.stroke();
    c.fillStyle = INK; c.font = `30px ${FD}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(spinning ? '★' : 'GIRA', CX, CY + 3);
    // indicador: banderín de tinta y rosa
    c.beginPath(); c.moveTo(CX - 42, 2); c.lineTo(CX + 42, 2); c.lineTo(CX + 42, 34); c.lineTo(CX, 104); c.lineTo(CX - 42, 34); c.closePath();
    c.fillStyle = '#E5006E'; c.fill(); c.lineWidth = 6; c.lineJoin = 'round'; c.strokeStyle = INK; c.stroke();
    c.beginPath(); c.arc(CX, 30, 11, 0, TAU); c.fillStyle = PAPEL; c.fill(); c.lineWidth = 4; c.stroke();
  }
  function spin(power = .6) {
    if (spinning || !$('#reveal').hidden) return;
    if (!names.length) setup();
    const w = App.pick(); if (!w) return;
    if (!names.includes(w)) names[App.rand(names.length)] = w; // >60: garantizar
    const n = names.length, s = TAU / n, wi = names.indexOf(w);
    const jitter = (App.frand() - .5) * .7; // dentro del segmento, sin tocar bordes
    const final = -(wi + .5 + jitter) * s;
    const turns = 4 + Math.round(power * 4);
    const rot0 = rot, delta = mod(final - rot0, TAU) + turns * TAU;
    const dur = (4200 + power * 2200) * App.motion, t0 = performance.now();
    let last = idxAt(); spinning = true; window.__spinning = true; $('#btn-girar').disabled = true;
    const step = t => {
      const k = Math.min(1, (t - t0) / dur);
      rot = rot0 + delta * easeOut(k, 4);
      const i = idxAt(); if (i !== last) { last = i; Snd.tick(); }
      draw();
      if (k < 1) raf = requestAnimationFrame(step);
      else {
        rot = rot0 + delta; spinning = false; window.__spinning = false; draw();
        window.__wheelLanded = names[idxAt()];
        $('#btn-girar').disabled = false;
        setTimeout(() => App.reveal(names[idxAt()], 'Número ' + App.number(w) + ' de la lista'), 350 * App.motion);
      }
    };
    raf = requestAnimationFrame(step);
  }
  // arrastrar / lanzar
  const ang = e => { const r = cv.getBoundingClientRect(); return Math.atan2((e.clientY - r.top) * S / r.height - CY, (e.clientX - r.left) * S / r.width - CX); };
  cv.addEventListener('pointerdown', e => { if (spinning) return; cv.setPointerCapture(e.pointerId); drag = { a: ang(e), t: performance.now(), v: 0, moved: 0 }; cv.style.cursor = 'grabbing'; });
  cv.addEventListener('pointermove', e => {
    if (!drag || spinning) return;
    const a = ang(e), now = performance.now(); let d = a - drag.a; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU;
    rot += d; drag.moved += Math.abs(d); drag.v = d / Math.max(1, now - drag.t); drag.a = a; drag.t = now; draw();
  });
  const end = () => {
    if (!drag) return; const d = drag; drag = null; cv.style.cursor = '';
    if (Math.abs(d.v) > .004 && performance.now() - d.t < 120) spin(Math.min(1, Math.abs(d.v) / .03));
    else if (d.moved < .05) spin(.6); // toque simple
  };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', () => { drag = null; });
  $('#btn-girar').onclick = () => spin(.4 + App.frand() * .5);
  return {
    enter() { if (!spinning) setup(); },
    leave() { cancelAnimationFrame(raf); spinning = false; window.__spinning = false; $('#btn-girar').disabled = false; },
    reset() { if (!spinning) setup(); },
    play() { spin(.4 + App.frand() * .5); },
    key(e) { if (e.code === 'Space' || e.key === 'Enter') { spin(.4 + App.frand() * .5); return true; } }
  };
})();
