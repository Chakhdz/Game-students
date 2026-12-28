'use strict';
const $ = (s, r = document) => r.querySelector(s);
const LS = 'sorteo-alumnos-v3', LS_OLD = 'sorteo-alumnos-v1';
const SAMPLE = ['Ana Sofía','Bruno','Camila','Diego','Elena','Fernando','Gabriela','Héctor','Isabela','Jorge','Karla','Luis Ángel','Mariana','Nicolás','Olivia','Pablo','Regina','Santiago','Tania','Ulises','Valeria','Ximena','Yahir','Zoe','Emiliano'];
// Paleta de feria: rosa mexicano, cempasúchil, verde, añil, rojo chile
const COLORS = ['#E5006E','#FFA41B','#0E8A5F','#2D3FA8','#D7262E'];
const INK = '#1B1512', PAPEL = '#F7EBD3', FD = 'Ultra,Georgia,serif', FT = '"Barlow Condensed","Arial Narrow",system-ui,sans-serif';
const onCol = col => col === '#FFA41B' ? INK : PAPEL;

const Snd = {
  ctx: null,
  init() {
    if (!this.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (C) try { this.ctx = new C(); } catch (e) {} }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  },
  ok() { return App.state.sound && this.ctx && this.ctx.state === 'running'; },
  tone(f, d, type = 'square', v = .12, t0 = 0, f2 = 0) {
    if (!this.ok()) return;
    const c = this.ctx, t = c.currentTime + t0, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + d + .03);
  },
  noise(d, v = .2, t0 = 0, freq = 900, q = 1) {
    if (!this.ok()) return;
    const c = this.ctx, t = c.currentTime + t0, len = Math.max(1, Math.floor(c.sampleRate * d));
    const b = c.createBuffer(1, len, c.sampleRate), ch = b.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = b; fl.type = 'bandpass'; fl.frequency.value = freq; fl.Q.value = q;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d);
    s.connect(fl); fl.connect(g); g.connect(c.destination); s.start(t);
  },
  tick() { this.tone(2200, .03, 'square', .06); this.noise(.02, .1, 0, 3000, 2); },
  clank() { this.noise(.18, .35, 0, 500, 3); this.tone(140, .15, 'square', .08); },
  motor(d) { this.tone(70, d, 'sawtooth', .04); this.tone(105, d, 'sawtooth', .025); },
  bounce() { this.tone(400 + Math.random() * 500, .06, 'sine', .07); },
  pop() { this.tone(500, .12, 'sine', .2, 0, 1400); this.noise(.08, .2, 0, 2000); },
  roll(d) { this.noise(d, .12, 0, 300, .7); },
  fanfare() {
    const n = [[523,0,.14],[659,.14,.14],[784,.28,.14],[1047,.42,.45],[784,.9,.12],[1047,1.02,.7]];
    n.forEach(([f, t, d]) => { this.tone(f, d, 'square', .09, t); this.tone(f / 2, d, 'triangle', .1, t); });
    this.noise(.4, .15, .42, 5000, .5);
  }
};

const TEMAS = ['El ciclo del agua','La Revolución Mexicana','Los volcanes','El sistema solar','Las fracciones','Los ecosistemas','La energía','El cuerpo humano'];
const parseNames = txt => txt.split(/[\n\r,;\t]+/).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
const GAMES = ['ruleta', 'garra', 'tombola', 'botella', 'plinko'];
const GAME_NAME = { ruleta: 'La Ruleta', garra: 'La Garra', tombola: 'La Tómbola', botella: 'La Botella', plinko: 'El Plinko' };

const App = {
  state: null, games: {}, route: 'juego', lastPick: null, reduced: false,
  get motion() { return this.reduced ? .3 : 1; },
  load() {
    let st = null;
    try { st = JSON.parse(localStorage.getItem(LS)); } catch (e) {}
    if (!st) { // migrar v1/v2: los grupos existentes son listas de alumnos
      let old = null; try { old = JSON.parse(localStorage.getItem(LS_OLD)); } catch (e) {}
      st = { groups: {}, types: {}, sound: true };
      if (old && old.groups && Object.keys(old.groups).length) { st.groups = old.groups; st.sound = old.sound !== false; Object.keys(old.groups).forEach(k => st.types[k] = 'alumnos'); st.cur = { alumnos: old.current }; }
      else { st.groups = { 'Grupo 1A': SAMPLE.slice(), 'MediaLab': ['Andrea','Benjamín','Carolina','Daniel','Fátima','Gael'] }; st.types = { 'Grupo 1A': 'alumnos', 'MediaLab': 'alumnos' }; }
    }
    st.groups = st.groups || {}; st.types = st.types || {};
    Object.keys(st.groups).forEach(k => { if (!st.types[k]) st.types[k] = 'alumnos'; });
    if (!this.listsOf('libre', st).length) { st.groups['Temas de exposición'] = TEMAS.slice(); st.types['Temas de exposición'] = 'libre'; }
    if (!this.listsOf('alumnos', st).length) { st.groups['Grupo 1A'] = SAMPLE.slice(); st.types['Grupo 1A'] = 'alumnos'; }
    st.cur = st.cur || {};
    ['libre', 'alumnos'].forEach(t => { if (!st.groups[st.cur[t]] || st.types[st.cur[t]] !== t) st.cur[t] = this.listsOf(t, st)[0]; });
    st.mode = st.mode === 'libre' ? 'libre' : 'alumnos';
    st.game = GAMES.includes(st.game) ? st.game : null;
    st.teamCfg = st.teamCfg || { by: 'n', v: 4 };
    st.target = ['alumnos', 'equipos', 'lista'].includes(st.target) ? st.target : 'alumnos';
    if (!st.groups[st.targetList] || st.types[st.targetList] !== 'libre') st.targetList = this.listsOf('libre', st)[0];
    st.play = st.play && Array.isArray(st.play.items) ? st.play : null;
    if (st.play) { st.play.out = st.play.out || []; st.play.assign = st.play.assign || {}; }
    this.state = st;
  },
  save() { try { localStorage.setItem(LS, JSON.stringify(this.state)); } catch (e) {} },
  listsOf(t, st = this.state) { return Object.keys(st.groups).filter(k => st.types[k] === t); },
  list(t) { return this.state.groups[this.state.cur[t]] || []; },
  /* --- bolsa del juego (lo que usan ruleta, garra y tómbola) --- */
  names() { return this.state.play ? this.state.play.items : []; },
  pool() { const p = this.state.play; return p ? p.items.filter(n => !p.out.includes(n)) : []; },
  rand(n) { // entero uniforme 0..n-1 sin sesgo
    if (n <= 0) return -1;
    const lim = Math.floor(0x100000000 / n) * n, a = new Uint32Array(1);
    do crypto.getRandomValues(a); while (a[0] >= lim);
    return a[0] % n;
  },
  frand() { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 0x100000000; },
  shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = this.rand(i + 1); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; },
  pick() {
    const p = this.pool();
    if (!p.length) { this.toast(this.names().length ? '¡Ya jugaron todos! Presiona Reiniciar.' : 'No hay lista. Ve al paso 2.'); return null; }
    const name = p[this.rand(p.length)];
    this.lastPick = window.__lastPick = name;
    return name;
  },
  number(name) { return this.names().indexOf(name) + 1; },
  toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.remove('on'), 2600); },
  teamOf(student) { const t = this.state.teams; if (!t) return null; return t.list.find(e => e.members.includes(student)) || null; },

  /* ---------- armar la bolsa (botón ¡A jugar!) ---------- */
  buildPlay() {
    const st = this.state, t = st.teams; let items, kind, label, assignTo = null;
    if (st.mode === 'libre') { items = this.list('libre'); kind = 'libre'; label = st.cur.libre; }
    else if (st.target === 'equipos') {
      if (!t || !t.list.length) return this.toast('Primero forma los equipos'), null;
      items = t.list.map(e => e.name); kind = 'equipos'; label = 'Equipos de ' + t.roster;
    } else if (st.target === 'lista') {
      items = st.groups[st.targetList] || []; kind = 'lista'; label = st.targetList;
      if (t && t.list.length) { assignTo = t.list.map(e => e.name); label += ' → equipos'; }
    } else { items = this.list('alumnos'); kind = 'alumnos'; label = st.cur.alumnos; }
    items = [...new Set(items)];
    if (!items.length) return this.toast('La lista está vacía: agrega elementos'), null;
    const old = st.play, same = old && old.kind === kind && old.items.join('\n') === items.join('\n') && String(old.assignTo) === String(assignTo);
    st.play = same ? Object.assign(old, { label }) : { kind, label, items, out: [], assign: {}, assignTo };
    this.save();
    return st.play;
  },

  /* ---------- revelación + ¿Siguiente? ---------- */
  reveal(name, extra = '') {
    const p = this.state.play; let team = '';
    if (p && !p.out.includes(name)) {
      if (p.assignTo && p.assignTo.length) { const who = p.assignTo[p.out.length % p.assignTo.length]; p.assign[name] = who; team = 'Le toca a: ' + who; }
      p.out.push(name);
    }
    if (p && p.kind === 'equipos') { const e = this.state.teams && this.state.teams.list.find(x => x.name === name); if (e) team = e.members.join(' · '); }
    if (p && p.kind === 'alumnos') { const e = this.teamOf(name); if (e) team = e.name; }
    this.save(); this.refresh();
    window.__revealed = name;
    $('#rv-sub').textContent = p && (p.kind === 'libre' || p.kind === 'lista') ? '¡Salió…!' : '¡Le toca a…!';
    $('#rv-name').textContent = name; $('#rv-extra').textContent = extra; $('#rv-team').textContent = team;
    this.sigState();
    $('#reveal').hidden = false; document.body.classList.add('revealing'); this.steps();
    ($('#rv-otra').disabled ? $('#rv-reiniciar') : $('#rv-otra')).focus();
    Snd.fanfare(); Confetti.go();
  },
  sigState() {
    const left = this.pool().length, empty = !left;
    $('#sig-t').textContent = empty ? '¡Ya jugaron todos!' : `¿Siguiente? · quedan ${left}`;
    $('#sig-t').classList.toggle('fin', empty);
    $('#rv-otra').disabled = empty;
    $('#rv-deshacer').disabled = !(this.state.play && this.state.play.out.length);
  },
  closeReveal() {
    if ($('#reveal').hidden) return false;
    $('#reveal').hidden = true; document.body.classList.remove('revealing'); Confetti.stop(); this.steps();
    const g = this.games[this.route]; if (g && g.reset) g.reset(); return true;
  },
  undo() {
    const p = this.state.play; if (!p || !p.out.length) return this.toast('No hay nada que deshacer');
    const n = p.out.pop(); delete p.assign[n]; this.save();
    this.closeReveal(); this.groupChanged(); this.toast('↶ «' + n + '» regresa al juego');
  },
  restart() {
    const p = this.state.play; if (p) { p.out = []; p.assign = {}; }
    this.save(); this.closeReveal(); this.groupChanged(); this.toast('¡Listo! Todos vuelven a participar.');
  },

  /* ---------- UI general ---------- */
  steps() {
    const st = this.route === 'juego' ? 1 : this.route === 'lista' ? 2 : $('#reveal').hidden ? 3 : 4;
    document.querySelectorAll('.paso').forEach(a => {
      const n = +a.dataset.step;
      a.classList.toggle('on', n === st); a.classList.toggle('done', n < st);
      if (n === st) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
      if (n === 3) { const ok = !!(this.state.play && this.state.game); a.classList.toggle('off', !ok); a.setAttribute('aria-disabled', String(!ok)); a.href = ok ? '#' + this.state.game : '#lista'; }
    });
  },
  refresh() {
    const st = this.state, sb = $('#btn-sonido');
    sb.textContent = st.sound ? 'Sonido activado' : 'Sonido apagado'; sb.setAttribute('aria-pressed', String(!!st.sound));
    const n = this.names().length, left = this.pool().length, p = st.play;
    $('#pool-info').textContent = `Quedan ${left} de ${n}`;
    $('#pool-label').textContent = p ? p.label : '';
    $('#btn-deshacer').disabled = !(p && p.out.length);
    $('#menu-info').textContent = st.game ? 'Último juego: ' + GAME_NAME[st.game] : 'Toca un puesto';
    document.querySelectorAll('.card').forEach(c => c.classList.toggle('sel', c.dataset.game === st.game));
    document.querySelectorAll('.ya-n').forEach(e => e.textContent = p ? `${p.out.length}/${n}` : '');
    document.querySelectorAll('.ya-list').forEach(ol => {
      ol.innerHTML = '';
      if (!p) return;
      const order = p.out.slice().reverse().concat(p.items.filter(x => !p.out.includes(x)));
      order.forEach(x => { const li = document.createElement('li'); const out = p.out.includes(x); li.className = out ? 'out' : ''; li.textContent = x + (p.assign[x] ? ' → ' + p.assign[x] : ''); if (out) li.dataset.n = p.out.indexOf(x) + 1; ol.appendChild(li); });
    });
    document.querySelectorAll('.vacio-box').forEach(b => b.hidden = !(n && !left));
    this.steps();
    if (this.route === 'lista') Wizard.render();
  },
  go() {
    let r = (location.hash || '#').slice(1) || 'juego';
    if (r === 'menu') r = 'juego';
    if (r === 'jugar') r = this.state.game || 'juego';
    if (GAMES.includes(r) && !this.state.play) { r = 'lista'; this.toast('Primero ingresa la lista'); }
    const route = ['juego', 'lista', ...GAMES].includes(r) ? r : 'juego';
    if ('#' + route !== location.hash) history.replaceState(null, '', '#' + route);
    const prev = this.games[this.route]; if (prev && prev.leave && route !== this.route) prev.leave();
    this.route = route;
    if (GAMES.includes(route) && this.state.game !== route) { this.state.game = route; this.save(); }
    $('#reveal').hidden = true; document.body.classList.remove('revealing'); Confetti.stop();
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + route));
    document.body.classList.toggle('ingame', !!this.games[route]);
    this.refresh();
    const g = this.games[route]; if (g) g.enter();
    window.scrollTo(0, 0);
  },
  groupChanged() { const g = this.games[this.route]; if (g && g.reset) g.reset(); this.refresh(); },
  start() {
    this.load();
    const mq = matchMedia('(prefers-reduced-motion: reduce)'); this.reduced = mq.matches;
    mq.addEventListener && mq.addEventListener('change', e => this.reduced = e.matches);
    ['pointerdown', 'keydown', 'touchstart'].forEach(ev => document.addEventListener(ev, () => Snd.init(), { passive: true }));
    $('#btn-sonido').onclick = () => { this.state.sound = !this.state.sound; this.save(); this.refresh(); };
    $('#btn-pantalla').onclick = () => {
      const d = document, el = d.documentElement;
      if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
      else { const f = el.requestFullscreen || el.webkitRequestFullscreen; if (f) { const p = f.call(el); p && p.catch && p.catch(() => this.toast('Pantalla completa no disponible')); } else this.toast('Pantalla completa no disponible'); }
    };
    document.querySelectorAll('.card').forEach(c => c.onclick = e => {
      e.preventDefault(); this.state.game = c.dataset.game;
      const swap = this.state.swap && this.state.play; this.state.swap = false; this.save();
      location.hash = swap ? c.dataset.game : 'lista';
    });
    document.querySelectorAll('.paso[data-step="3"]').forEach(a => a.addEventListener('click', e => { if (a.classList.contains('off')) { e.preventDefault(); this.toast('Primero elige juego y lista'); } }));
    document.querySelectorAll('.js-reiniciar').forEach(b => b.onclick = () => this.restart());
    $('#btn-deshacer').onclick = $('#rv-deshacer').onclick = () => this.undo();
    $('#rv-otra').onclick = () => { this.closeReveal(); const g = this.games[this.route]; if (g) setTimeout(() => g.play(), 60); };
    $('#rv-juego').onclick = () => { this.state.swap = true; this.save(); location.hash = 'juego'; };
    $('#rv-lista').onclick = () => { location.hash = 'lista'; };
    document.addEventListener('keydown', e => {
      if (e.target.matches('input,textarea,select')) return;
      if (!$('#reveal').hidden) { if (e.key === 'Escape') this.closeReveal(); return; }
      const g = this.games[this.route]; if (g && g.key && g.key(e)) e.preventDefault();
    });
    Wizard.init();
    window.addEventListener('hashchange', () => this.go());
    this.go();
  }
};

/* ---------- editor de listas (talonario), reutilizable ---------- */
function ListEditor(root, type) {
  const word = type === 'libre' ? ['lista', 'elementos', 'Tema 1&#10;Pregunta 2, Premio 3'] : ['grupo', 'alumnos', 'Ana López&#10;Bruno Díaz, Carla Ruiz'];
  root.innerHTML = `<div class="ed-col">
      <label class="lbl">${type === 'libre' ? 'Lista guardada' : 'Grupo guardado'}: <select class="e-sel"></select></label>
      <div class="row"><input class="e-nuevo" placeholder="Nombre de ${word[0] === 'lista' ? 'la nueva lista' : 'el nuevo grupo'}" maxlength="40" aria-label="Nombre nuevo"><button class="btn e-crear">+ Nuevo ${word[0]}</button></div>
      <div class="row"><button class="btn alt e-ren">Renombrar</button><button class="btn danger e-del">Eliminar ${word[0]}</button></div>
      <label class="lbl">Pega ${word[1]} (uno por línea o separados por comas):<textarea class="e-pegar" rows="5" placeholder="${word[2]}"></textarea></label>
      <div class="row"><button class="btn go e-add">Agregar</button><label class="btn alt file">Importar .txt<input type="file" class="e-imp" accept=".txt,text/plain"></label><button class="btn danger e-vaciar">Vaciar</button></div>
    </div>
    <div class="ed-col libro"><p class="lbl"><b class="e-tit"></b> · <span class="e-cta"></span></p><ol class="lista-nombres"></ol></div>`;
  const q = s => root.querySelector(s), S = () => App.state, cur = () => S().cur[type], arr = () => S().groups[cur()];
  const changed = () => { App.save(); App.refresh(); };
  const add = list => { const a = arr(); let n = 0; list.forEach(x => { if (!a.some(c => c.toLowerCase() === x.toLowerCase())) { a.push(x); n++; } }); changed(); App.toast(n ? `✅ ${n} agregado(s)` : 'No hay elementos nuevos'); };
  q('.e-sel').onchange = e => { S().cur[type] = e.target.value; changed(); };
  q('.e-add').onclick = () => { add(parseNames(q('.e-pegar').value)); q('.e-pegar').value = ''; };
  q('.e-imp').onchange = e => { const f = e.target.files[0]; if (f) f.text().then(t => { add(parseNames(t)); e.target.value = ''; }); };
  q('.e-crear').onclick = () => {
    const n = q('.e-nuevo').value.trim(); if (!n) return App.toast('Escribe un nombre');
    if (S().groups[n]) return App.toast('Ese nombre ya existe');
    S().groups[n] = []; S().types[n] = type; S().cur[type] = n; q('.e-nuevo').value = ''; changed(); App.toast('«' + n + '» creada'); q('.e-pegar').focus();
  };
  q('.e-ren').onclick = () => {
    const old = cur(), n = (prompt('Nuevo nombre:', old) || '').trim();
    if (!n || n === old) return; if (S().groups[n]) return App.toast('Ese nombre ya existe');
    const g = {}; Object.keys(S().groups).forEach(k => g[k === old ? n : k] = S().groups[k]);
    S().groups = g; S().types[n] = type; delete S().types[old]; S().cur[type] = n;
    if (S().targetList === old) S().targetList = n; if (S().teams && S().teams.roster === old) S().teams.roster = n; changed();
  };
  q('.e-del').onclick = () => {
    const k = App.listsOf(type); if (k.length < 2) return App.toast('Debe quedar al menos una');
    if (!confirm('¿Eliminar «' + cur() + '»?')) return;
    const old = cur(); delete S().groups[old]; delete S().types[old]; S().cur[type] = App.listsOf(type)[0];
    if (S().targetList === old) S().targetList = App.listsOf('libre')[0]; changed();
  };
  q('.e-vaciar').onclick = () => { if (!confirm('¿Borrar todos los elementos de «' + cur() + '»?')) return; S().groups[cur()] = []; changed(); };
  return {
    render() {
      const sel = q('.e-sel'); sel.innerHTML = '';
      App.listsOf(type).forEach(k => { const o = document.createElement('option'); o.value = o.textContent = k; sel.appendChild(o); });
      sel.value = cur();
      q('.e-tit').textContent = cur(); q('.e-cta').textContent = arr().length + ' ' + word[1];
      const ol = q('.lista-nombres'); ol.innerHTML = '';
      arr().forEach((name, i) => {
        const li = document.createElement('li');
        const inp = document.createElement('input'); inp.value = name; inp.setAttribute('aria-label', 'Elemento ' + (i + 1));
        inp.onchange = () => { const v = inp.value.replace(/\s+/g, ' ').trim(); if (!v) { inp.value = name; return; } arr()[i] = v; changed(); };
        const del = document.createElement('button'); del.className = 'btn danger'; del.textContent = '✕'; del.setAttribute('aria-label', 'Quitar ' + name);
        del.onclick = () => { arr().splice(i, 1); changed(); };
        li.append(inp, del); ol.appendChild(li);
      });
    }
  };
}

/* ---------- paso 2: asistente ---------- */
const Wizard = {
  init() {
    this.edL = ListEditor($('#ed-libre'), 'libre');
    this.edA = ListEditor($('#ed-alumnos'), 'alumnos');
    document.querySelectorAll('.modo').forEach(b => b.onclick = () => { App.state.mode = b.dataset.mode; App.save(); this.render(); });
    document.querySelectorAll('input[name=por]').forEach(r => r.onchange = () => { App.state.teamCfg.by = r.value; App.save(); this.render(); });
    $('#eq-num').onchange = e => { App.state.teamCfg.v = Math.max(1, Math.min(50, parseInt(e.target.value, 10) || 1)); App.save(); this.render(); };
    $('#btn-equipos').onclick = $('#btn-reequipos').onclick = () => this.makeTeams();
    $('#btn-sinequipos').onclick = () => { App.state.teams = null; if (App.state.target === 'equipos') App.state.target = 'alumnos'; App.save(); this.render(); };
    document.querySelectorAll('input[name=dest]').forEach(r => r.onchange = () => { App.state.target = r.value; App.save(); this.render(); });
    $('#dest-lista').onchange = e => { App.state.targetList = e.target.value; App.state.target = 'lista'; App.save(); this.render(); };
    $('#btn-ajugar').onclick = () => { if (!App.buildPlay()) return; location.hash = App.state.game || 'juego'; if (!App.state.game) { App.state.swap = true; App.toast('Ahora elige el juego'); } };
  },
  makeTeams() {
    const st = App.state, names = App.list('alumnos').slice(), c = st.teamCfg;
    if (names.length < 2) return App.toast('Se necesitan al menos 2 alumnos');
    let k = c.by === 'n' ? c.v : Math.ceil(names.length / c.v);
    k = Math.max(1, Math.min(k, names.length));
    const prev = st.teams && st.teams.list.length === k ? st.teams.list.map(t => t.name) : null;
    App.shuffle(names);
    const list = Array.from({ length: k }, (_, i) => ({ name: prev ? prev[i] : 'Equipo ' + (i + 1), members: [] }));
    names.forEach((n, i) => list[i % k].members.push(n)); // reparto en turno: tamaños difieren a lo más en 1
    st.teams = { roster: st.cur.alumnos, list };
    if (st.target === 'alumnos') st.target = 'equipos';
    App.save(); this.render(); App.toast(`🎟️ ${k} equipos listos`);
  },
  render() {
    const st = App.state;
    document.querySelectorAll('.modo').forEach(b => { const on = b.dataset.mode === st.mode; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
    $('#p-libre').hidden = st.mode !== 'libre'; $('#p-alumnos').hidden = st.mode !== 'alumnos';
    if (st.mode === 'libre') this.edL.render(); else this.edA.render();
    document.querySelectorAll('input[name=por]').forEach(r => r.checked = r.value === st.teamCfg.by);
    $('#eq-num').value = st.teamCfg.v;
    const t = st.teams, wrap = $('#equipos'); wrap.innerHTML = '';
    $('#btn-reequipos').hidden = $('#btn-sinequipos').hidden = !t;
    $('#btn-equipos').hidden = !!t;
    $('#eq-info').textContent = t ? `${t.list.length} equipos con ${t.list.map(e => e.members.length).sort((a, b) => a - b).filter((v, i, a) => a.indexOf(v) === i).join(' o ')} integrantes · de «${t.roster}»` : 'Opcional: arma equipos al azar y equilibrados.';
    if (t) t.list.forEach((e, i) => {
      const card = document.createElement('div'); card.className = 'equipo';
      card.style.setProperty('--c', COLORS[i % COLORS.length]);
      const inp = document.createElement('input'); inp.value = e.name; inp.className = 'eq-nombre'; inp.setAttribute('aria-label', 'Nombre del equipo ' + (i + 1));
      inp.onchange = () => { const v = inp.value.replace(/\s+/g, ' ').trim(); if (!v || t.list.some((x, j) => j !== i && x.name === v)) { inp.value = e.name; return App.toast('Nombre vacío o repetido'); } e.name = v; App.save(); };
      const ul = document.createElement('ul'); e.members.forEach(m => { const li = document.createElement('li'); li.textContent = m; ul.appendChild(li); });
      card.append(inp, ul); wrap.appendChild(card);
    });
    const ds = $('#dest-lista'); ds.innerHTML = '';
    App.listsOf('libre').forEach(k => { const o = document.createElement('option'); o.value = o.textContent = k; ds.appendChild(o); });
    ds.value = st.targetList;
    document.querySelectorAll('input[name=dest]').forEach(r => { r.checked = r.value === st.target; r.disabled = r.value === 'equipos' && !t; r.closest('.destino').classList.toggle('dis', r.disabled); });
    const n = st.mode === 'libre' ? App.list('libre').length : st.target === 'equipos' ? (t ? t.list.length : 0) : st.target === 'lista' ? (st.groups[st.targetList] || []).length : App.list('alumnos').length;
    const what = st.mode === 'libre' ? `«${st.cur.libre}»` : st.target === 'equipos' ? 'los equipos' : st.target === 'lista' ? `«${st.targetList}»${t ? ' para los equipos' : ''}` : `los alumnos de «${st.cur.alumnos}»`;
    $('#resumen').textContent = `Al juego van ${what}: ${n} ${n === 1 ? 'elemento' : 'elementos'}` + (st.game ? ' · ' + GAME_NAME[st.game] : '');
    $('#btn-ajugar').disabled = !n;
  }
};

/* ---------- confeti ---------- */
const Confetti = {
  parts: [], raf: 0,
  go() {
    const cv = $('#confetti'), c = cv.getContext('2d');
    cv.width = innerWidth; cv.height = innerHeight;
    const N = App.reduced ? 60 : 220;
    this.parts = Array.from({ length: N }, () => ({ x: Math.random() * cv.width, y: -20 - Math.random() * cv.height * .6, vx: (Math.random() - .5) * 4, vy: 2 + Math.random() * 5, s: 8 + Math.random() * 10, a: Math.random() * 6, va: (Math.random() - .5) * .3, col: COLORS[Math.floor(Math.random() * COLORS.length)] }));
    cancelAnimationFrame(this.raf);
    const t0 = performance.now();
    const step = t => {
      c.clearRect(0, 0, cv.width, cv.height);
      this.parts.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += .05; p.a += p.va; c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.fillStyle = p.col; c.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); c.restore(); });
      if (t - t0 < 6000) this.raf = requestAnimationFrame(step); else c.clearRect(0, 0, cv.width, cv.height);
    };
    this.raf = requestAnimationFrame(step);
  },
  stop() { cancelAnimationFrame(this.raf); }
};

const easeOut = (t, p = 3) => 1 - Math.pow(1 - t, p);
const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
function fitText(c, txt, maxW, size, min = 10, weight = 800) {
  let s = size; c.font = `${weight} ${s}px ${FT}`;
  while (s > min && c.measureText(txt).width > maxW) { s -= 1; c.font = `${weight} ${s}px ${FT}`; }
  if (c.measureText(txt).width > maxW) { while (txt.length > 2 && c.measureText(txt + '…').width > maxW) txt = txt.slice(0, -1); txt += '…'; }
  return txt;
}
