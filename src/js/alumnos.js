'use strict';
// App del salón. El profesor guarda y reparte; el alumno solo mira el salón y lo suyo.
const $ = i => document.getElementById(i), app = $('app');
const CACHE = 'alumnos-v1', JUEGO = 'sorteo-alumnos-v3', MIO = 'mi-alumno';
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const limpioT = s => String(s).normalize('NFC').replace(/\s+/g, ' ').trim();
const tiene = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const hoyF = () => iso(new Date());
const lunes = s => { const [y, m, d] = s.split('-').map(Number), x = new Date(y, m - 1, d); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return iso(x); };
const azarHex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => x.toString(16).padStart(2, '0')).join('');
const calmo = matchMedia('(prefers-reduced-motion: reduce)');

let DB = null, etag = null, sucio = false, sesion = false, prof = false, YO = '', TOK = '';
let S = null, m = 'libre', act = '', proy = false, BUZ = [], tBuz = 0;

/* ---------- guardado: al instante en el celular, en grupos a la nube ---------- */
const vacio = () => ({ v: 1, cur: '', grupos: {} }), nuevoGrupo = alumnos => ({ alumnos, clases: [], acts: [] });
function leerJSON(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
function poner(k, x) { try { localStorage.setItem(k, x); } catch (e) {} }
function guardarCache() { poner(CACHE, JSON.stringify({ D: DB, etag, sucio })); }

function importar() {
  const d = vacio(), v = leerJSON(JUEGO), ej = /^(Ana Sofía,Bruno,Camila,Diego,Elena,|Andrea,Benjamín,Carolina,Daniel,Fátima,Gael$)/;
  if (v && v.groups) for (const k of Object.keys(v.groups)) if (v.types && v.types[k] === 'alumnos' && v.groups[k].length && !ej.test(v.groups[k].join(','))) d.grupos[k] = nuevoGrupo(v.groups[k].slice());
  d.cur = Object.keys(d.grupos)[0] || '';
  return d;
}

async function api(ruta, metodo = 'GET', cuerpo, sigue) {
  const txt = cuerpo ? JSON.stringify(cuerpo) : undefined;
  const r = await fetch('/api/' + ruta, { method: metodo, cache: 'no-store', credentials: 'same-origin', keepalive: !!sigue && txt.length < 6e4, headers: cuerpo ? { 'Content-Type': 'application/json' } : {}, body: txt });
  return { st: r.status, j: await r.json().catch(() => ({})) };
}
let reloj = 0, enCurso = null, desde0 = 0;
function guardar() { const t = Date.now(); if (!sucio) desde0 = t; sucio = true; guardarCache(); clearTimeout(reloj); reloj = setTimeout(subir, Math.max(500, Math.min(2e4, desde0 + 9e4 - t))); }
function subir(sigue) {
  clearTimeout(reloj);
  if (enCurso) return enCurso.then(() => sucio ? subir() : undefined);
  if (!sucio) return Promise.resolve(true);
  enCurso = (async () => {
    sucio = false; let bien = false;
    try {
      const env = JSON.stringify(DB), { st, j } = await api('datos', 'PUT', { datos: DB, etag }, sigue === true);
      if (st === 200) { etag = j.etag; bien = true; }
      else if (st === 409 && JSON.stringify(j.datos) === env) { etag = j.etag; bien = true; }
      else if (st === 409) { DB = j.datos; etag = j.etag; sucio = false; decir('Había cambios de otro dispositivo; revisa el último'); refresca(); }
      else if (st === 401) { sucio = true; sesion = false; guardarCache(); entrada(true); }
      else throw 0;
    } catch (e) { sucio = true; decir('Sin conexión. Guardado en este celular'); clearTimeout(reloj); reloj = setTimeout(subir, 3e4); }
    guardarCache(); enCurso = null; return bien;
  })();
  return enCurso;
}
addEventListener('online', () => { if (sucio && sesion) subir(); });
let ocultoEn = 0;
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) { ocultoEn = Date.now(); if (sesion && prof && sucio) subir(true); return; }
  if (Date.now() - ocultoEn < 2e4 || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return;
  if (TOK && !prof) return void verAlumno(true);
  if (!sesion || sucio || enCurso) return;
  try { const { st, j } = await api('datos'); if (st === 200 && j.datos && j.etag !== etag && !sucio) { DB = j.datos; etag = j.etag; guardarCache(); refresca(); } } catch (e) {}
  buzon();
});

/* ---------- cálculo ---------- */
const G = () => DB && DB.grupos[DB.cur];
const claseHoy = g => { const u = g.clases[g.clases.length - 1]; return u && u.fecha === hoyF() ? u : null; };
const veces = (c, a) => c && tiene(c.n, a) ? c.n[a] : 0;
const estaba = (g, a, f) => !(tiene(g.alta, a) && g.alta[a] > f);
const mayoria = (g, c) => { if (typeof c.m === 'boolean' && c.fecha !== hoyF()) return c.m; if (!c) return false; const x = g.alumnos.filter(a => estaba(g, a, c.fecha)); return x.length > 0 && (prof ? x.filter(a => veces(c, a)).length : G().van) > x.length / 2; };
let N = [], D = {}, V = new Set(), SEM = [];
const figOk = f => { if (Number.isInteger(f)) return f >= 0 && f < Salon.FIGS; const O = Salon.OPC, en = (k, q) => O[k].some(x => (Array.isArray(x) ? x[0] : x) === q); return !!f && typeof f === 'object' && en('p', f.p) && en('e', f.e) && en('h', f.h) && en('r', f.r); };
// Deja listo por alumno lo que pintan las pantallas: hoy, semanas, estrellas, personaje.
function deriva() {
  const g = G(); N = []; D = {}; V = new Set(); SEM = []; if (!g) return;
  g.fig = g.fig || {}; N = g.alumnos.slice(); const usados = Object.values(g.fig).filter(Number.isInteger), H = claseHoy(g), W = [...new Set(g.clases.map(c => lunes(c.fecha)).concat(lunes(hoyF())))].sort();
  SEM = W;
  N.forEach(a => {
    if (!figOk(g.fig[a]) || !tiene(g.fig, a)) { let k = 0, x = Infinity; for (let i = 0; i < Salon.FIGS; i++) { const n = usados.filter(u => u === i).length; if (n < x) { x = n; k = i; } } g.fig[a] = k; usados.push(k); }
    const w = W.map(() => 0); let cl = 0, de = 0; g.clases.forEach(c => { const v = veces(c, a); w[W.indexOf(lunes(c.fecha))] += v; if (estaba(g, a, c.fecha)) { de++; if (v) cl++; } });
    D[a] = { f: g.fig[a], hoy: prof ? veces(H, a) : g.hoyL.includes(a) ? 1 : 0, w, cl, de, alta: tiene(g.alta, a) ? g.alta[a] : '', nuevo: tiene(g.alta, a) && lunes(g.alta[a]) === lunes(hoyF()), datos: tiene(g.datos, a) ? g.datos[a] : null };
  });
  N.forEach((a, i) => { if (g.clases.length > 1 && D[a].de && D[a].cl / D[a].de < .5) V.add(i); });
}
const semanas = a => D[a].w.slice(-6), tot = a => D[a].w.filter(x => x).length, sem = a => D[a].w[D[a].w.length - 1], hoy = () => prof ? N.filter(a => D[a].hoy).length : G().van;
const est = n => n + (n === 1 ? ' estrella' : ' estrellas');
const grupal = () => N.length > 0 && hoy() > N.length / 2;
// Una semana con clases y sin participar: globito discreto, solo para el profesor.
const silencio = a => { const w = D[a].w, k = w.length - 2; return k >= 0 && !w[k] && !w[k + 1] && !(D[a].alta && D[a].alta > SEM[k]); };
const racha = () => { const g = G(); let n = grupal() ? 1 : 0; for (let i = g.clases.length - 1; i >= 0; i--) { const c = g.clases[i]; if (c.fecha === hoyF()) continue; if (!mayoria(g, c)) break; n++; } return n; };
function sumar(g, a, d, conAct) {
  let c = claseHoy(g);
  if (!c) { if (d < 0) return; c = { fecha: hoyF(), n: {} }; g.clases.push(c); }
  const v = veces(c, a) + d;
  if (v > 0) c.n[a] = v; else delete c.n[a];
  const ac = conAct && g.acts.find(k => k.nombre === conAct);
  if (ac) { if (d > 0) { if (!ac.hechos.includes(a)) ac.hechos.push(a); } else if (v <= 0) ac.hechos = ac.hechos.filter(k => k !== a); }
  if (!Object.keys(c.n).length) g.clases.pop();
  deriva(); guardar();
}


/* ---------- pizarrón de fechas ---------- */
const NOMF = { in: 'Inicio del semestre', p1: '1er parcial', p2: '2do parcial', or: 'Ordinario', ex: 'Extraordinario' };
const fec = k => { const g = G(); return g && g.fechas && /^\d{4}-\d\d-\d\d$/.test(g.fechas[k] || '') ? g.fechas[k] : ''; };
const DIA = 864e5, fe = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }, cor = s => fe(s).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }).replace('.', ''), falta = s => { const n = Math.ceil((fe(s) - Date.now()) / DIA); return n > 1 ? 'faltan ' + n + ' días' : n === 1 ? 'mañana' : n === 0 ? 'hoy' : 'ya pasó'; };
const dia = k => +fe(fec(k)), pasado = k => Date.now() >= dia(k) + DIA, entre = (a, b) => b <= a ? 100 : Math.max(0, Math.min(100, Math.floor((Date.now() - a) / (b - a) * 100)));
// Cada contador empieza en 0 el día que se desbloquea; ordinario y extra se abren al 70% del 2do parcial.
const inicio = () => fec('in') ? dia('in') : dia('p1') - 60 * DIA;
const abre = () => { const a = fec('p1') ? dia('p1') : fec('in') ? dia('in') : 0; return fec('p2') ? a ? a + .7 * (dia('p2') - a) : dia('p2') : a; };
const desde = k => k === 'p1' ? inicio() : k === 'p2' ? fec('p1') ? dia('p1') : fec('in') ? dia('in') : dia('p2') - 60 * DIA : abre() || dia(k) - 60 * DIA, abierto = k => k === 'p1' || (k === 'p2' ? !fec('p1') || pasado('p1') : Date.now() >= abre());

const barra=(k,p,c)=>`<span class="seg" role="img" aria-label="${NOMF[k]}: ${p} por ciento">${Array.from({length:10},(_,i)=>`<i><b style="width:${Math.max(0,Math.min(10,p-i*10))*10}%;background:${c}"></b></i>`).join('')}</span>`,tono=p=>p>=90?'#FF9A5C':p>=70?'#FFD75E':'#E1FF7C',OK='<svg viewBox="0 0 9 8"><path d="M8 0h1v2H8v1H7v1H6v1H5v1H4v1H3V6H2V5H1V4H0V3h2v1h1v1h1V4h1V3h1V2h1V1h1z"/></svg>';
const grande=k=>{const p=entre(desde(k),dia(k)),c=tono(p);return `<span class="gr"><span class="q"><span class="n1">${NOMF[k]}</span><span>${cor(fec(k))}</span></span><span class="q"><span class="d" style="color:${c}">${p}%</span><span>${falta(fec(k))}</span></span>${barra(k,p,c)}</span>`};
const chico=k=>{if(pasado(k))return `<span class="ch ya"><span class="t">${NOMF[k]}</span><span class="ic">${OK}Listo</span></span>`;if(!abierto(k)||k==='p2')return `<span class="ch"><span class="t">${NOMF[k]}</span><span class="ic">${CAN}${cor(fec(k))}</span></span>`;const p=entre(desde(k),dia(k)),c=tono(p);return `<span class="ch ab"><span class="t">${NOMF[k]}</span><span class="q"><span class="d" style="color:${c}">${p}%</span><span>${cor(fec(k))}</span></span>${barra(k,p,c)}<span>${falta(fec(k))}</span></span>`};

const tablero=()=>{const K=['p1','p2','or','ex'].filter(k=>fec(k));if(!K.length)return prof?'<span class="n1">Pon tus fechas de examen</span>':'<span class="n1">Aún sin fechas de examen</span>';const m=K.find(k=>!pasado(k)&&abierto(k)),R=K.filter(k=>k!==m),par=R.filter(k=>k[0]==='p'),fin=R.filter(k=>k[0]!=='p');return (m?grande(m):'<span class="n1">'+(K.every(pasado)?'Semestre terminado':'Siguiente examen')+'</span>')+(par.length?`<span class="f m">${par.map(chico).join('')}</span>`:'')+(fin.length?`<span class="f m">${fin.map(chico).join('')}</span>`:'')};

const CAN='<svg viewBox="0 0 10 10"><path d="M3 1h4v1h1v3h1v5H1V5h1V2h1zM4 2v3h2V2z" fill-rule="evenodd"/></svg>',EST='<svg viewBox="0 0 9 9"><path d="M4 0h1v2h1v1h3v1H8v1H7v2h1v2H7V8H6V7H3v1H2v1H1V7h1V5H1V4H0V3h3V2h1z"/></svg>',FUE='<svg viewBox="0 0 9 10" style="color:#F0702F"><path d="M4 0h1v2h1v1h1v1h1v2h1v2H8v1H7v1H2V9H1V8H0V5h1V4h1v1h1V2h1z"/></svg>';


/* ---------- frases y golpe ---------- */
let frase='',de='',fi=0;const VA={6:6,7:5,9:4};
const FR=['{n}, te escuchamos','{n}, ¿qué opinas?','{n}, cuéntanos tu idea','{n}, tienes la palabra','{n}, ¿cómo lo ves?','{n}, queremos oírte','{n}, ¿qué agregarías?','{n}, ¿qué se te ocurre?','{n}, el micrófono es tuyo','{n}, ¿nos compartes algo?','{n}, la cámara es tuya'];
// Nombre de pila: el que puso al registrarse, o la primera palabra de la lista.
const corto=a=>D[a]&&D[a].datos&&D[a].datos.di||(D[a]&&D[a].datos&&D[a].datos.no||a).split(' ')[0];
const dime=a=>{if(a!==de){de=a;let f;do f=Math.floor(Math.random()*FR.length);while(f===fi);fi=f;frase=FR[f]}return frase.replace('{n}',corto(a))};

// el panel fijo no debe tapar al alumno elegido
function acomoda(a,modo){if(innerWidth>innerHeight*1.1)return;requestAnimationFrame(()=>{const p=document.querySelector('.preg'),c=$('c');if(!p||!c||!S)return;const r=c.getBoundingClientRect(),libre=innerHeight-p.offsetHeight-(modo==='turno'?20:80);if(modo==='turno')return scrollBy({top:r.top-Math.max(0,(libre-r.height)/2),behavior:calmo.matches?'auto':'smooth'});const y=r.top+S.punto(N.indexOf(a))[1]*r.height;if(y>libre-40)scrollBy({top:y-libre*.62,behavior:calmo.matches?'auto':'smooth'})})}
// la palabra cae sobre el botón y lo hunde; suena más fuerte si va en racha (idea de Loud UI, de Justin Finkelman)
function golpe(a){const p=document.querySelector('.preg');if(!p)return;const r=p.getBoundingClientRect(),h=D[a].hoy+1,mitad=hoy()+(D[a].hoy?0:1)>N.length/2&&hoy()<=N.length/2,W=mitad?'¡BRAVO!':sem(a)+1>=2?'¡PUM!':'¡ZAS!',z=mitad?60:sem(a)+1>=2?72:58,g=document.createElement('div');g.className='golpe';g.setAttribute('aria-hidden','true');g.style.cssText=`left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;const k=p.cloneNode(true);k.querySelectorAll('[id]').forEach(x=>{if(x.id==='si')x.classList.add('gs');x.removeAttribute('id')});g.append(k);const b=k.querySelector('.gs'),w=document.createElement('div');w.className='pal';w.style.fontSize=z+'px';w.innerHTML=[...W].map(x=>`<b>${x}</b>`).join('');b.append(w);document.body.append(g);
if(calmo.matches)return setTimeout(()=>g.remove(),500);[...w.children].forEach((x,i)=>{x.animate([{transform:'translateY(-190px) scale(1.7)',opacity:0},{transform:'translateY(-90px) scale(1.4)',opacity:1,offset:.4},{transform:'none',opacity:1}],{duration:90,delay:i*40,fill:'both',easing:'cubic-bezier(.6,0,1,.6)'});x.animate([{transform:'none',opacity:1},{transform:`translate(${(i-W.length/2)*34}px,-150px) rotate(${(i-W.length/2)*24}deg) scale(.5)`,opacity:0}],{duration:240,delay:470+i*16,fill:'forwards',easing:'ease-in'})});
b.animate([0,1,2,3].flatMap(i=>[{transform:`scale(${1+.02*i},${.86-.05*i}) translateY(${3+i}px)`},{transform:'scale(1,.95)'}]).concat({transform:'none'}),{duration:360,delay:80,easing:'steps(9)'});setTimeout(()=>g.remove(),800)}

/* ---------- avisos ---------- */
let tq=0;
function aviso(txt,fn){let d=$('des');if(!d){d=document.createElement('div');d.id='des';d.setAttribute('role','status');document.body.append(d)}clearTimeout(tq);d.innerHTML=`<span>${esc(txt)}</span>${fn?'<button>Deshacer</button>':''}`;d.classList.toggle('solo',!fn);d.hidden=false;if(fn)d.lastChild.onclick=()=>{d.hidden=true;fn()};tq=setTimeout(()=>{d.hidden=true},fn?6000:4500)}
const decir=t=>aviso(t);
function conteo(){const h=hoy();if($('n')){$('n').textContent=h+' de '+N.length;$('ba').style.width=(N.length?h/N.length*100:0)+'%';const r=racha();$('rt').innerHTML=grupal()?`<b style="display:flex;gap:6px">${FUE}Racha grupal: ${r} ${r===1?'clase':'clases'}</b>`:r?`Racha grupal: ${r} ${r===1?'clase':'clases'}`:'Participaron hoy'}}
function deshacer(a){const k=DB.cur,ac=act;aviso(a+': +1',()=>{const g=DB.grupos[k];if(!g)return;sumar(g,a,-1,ac);conteo();const b=[...document.querySelectorAll('.mas')].find(x=>x.dataset.m===a);if(b)pon1(b,a)})}
const pon1=(b,a)=>{const v=D[a]?D[a].hoy:0;b.textContent=v?'+'+v:'+1';b.classList.toggle('y',v>0)};
// Ventana con un link para compartir. Compartir necesita un toque directo, por eso va en dos pasos.
function comparte(tit,url,nota,cla){const d=document.createElement('dialog');d.innerHTML=`<h2>${esc(tit)}</h2><input readonly aria-label="Link" value="${esc(url)}">${cla?`<div class="cod"><span>o con el código</span><b>${cla}</b></div>`:''}${nota?`<p>${esc(nota)}</p>`:''}<div class="dos"><button data-x>Cerrar</button><button class="y" data-c>${navigator.share?'Compartir':'Copiar'}</button></div>`;document.body.append(d);d.onclose=()=>d.remove();d.querySelector('[data-x]').onclick=()=>d.close();d.querySelector('[data-c]').onclick=()=>{const cop=()=>navigator.clipboard.writeText(url).then(()=>{d.close();decir('Link copiado')},()=>d.querySelector('input').select());if(navigator.share)navigator.share({url}).then(()=>d.close(),e=>{if(e.name!=='AbortError')cop()});else cop()};d.showModal()}

/* ---------- alumnos nuevos ---------- */
const deId=id=>Object.keys(DB.grupos).find(k=>DB.grupos[k].id===id),nomDe=x=>limpioT(x.no+' '+x.ap),altas=()=>BUZ.filter(x=>x.tipo==='alta'&&deId(x.g));
const palabras=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().split(/[^\p{L}]+/u).filter(x=>x.length>1);
// Si ya estaba en la lista (aunque diga "López Pérez Ana"), se une a ese alumno y conserva sus participaciones.
function coincide(g,x){const p=palabras(nomDe(x)),c=g.alumnos.filter(a=>{const q=palabras(a);if(Math.min(p.length,q.length)<2)return false;const[ch,gr]=p.length<=q.length?[p,q]:[q,p];return ch.every(w=>gr.includes(w))&&!(tiene(g.datos,a)&&g.datos[a].cu&&g.datos[a].cu!==x.cu)});return c.length===1?c[0]:''}
function aceptar(x){const k=deId(x.g),g=DB.grupos[k];let a=coincide(g,x),nuevo=!a,ant=null;for(const q of['datos','tok','alta','fig'])g[q]=g[q]||{};
if(nuevo){a=nomDe(x);for(let i=2;g.alumnos.includes(a);i++)a=nomDe(x)+' '+i;g.alumnos.push(a);g.alta[a]=hoyF()}else ant=['datos','tok','fig'].map(q=>[q,g[q][a]]);
g.datos[a]={...g.datos[a],no:x.no,co:x.co,cu:x.cu};g.tok[a]=x.t;g.fig[a]=x.f;deriva();guardar();
return[a,()=>{if(nuevo){g.alumnos=g.alumnos.filter(z=>z!==a);for(const q of['datos','tok','alta','fig'])delete g[q][a]}else for(const[q,v]of ant)if(v===undefined)delete g[q][a];else g[q][a]=v;deriva();guardar()}]}
async function quita(ps){try{if(sucio)await subir();if(!sucio)await api('buzon','POST',{quitar:ps})}catch(e){}}
async function buzon(ya){if(!prof||!sesion||!DB||(!ya&&Date.now()-tBuz<18e4)||!Object.values(DB.grupos).some(g=>g.id))return;tBuz=Date.now();
try{const{st,j}=await api('buzon');if(st!==200)return;const fuera=[],antes=altas().length;let f=0;
BUZ=j.buzon.filter(x=>{const k=deId(x.g),g=k&&DB.grupos[k];if(!g){fuera.push(x.p);return false}const a=Object.keys(g.tok||{}).find(q=>g.tok[q]===x.t);if(x.tipo==='figura'){if(a&&figOk(x.f)){g.fig=g.fig||{};g.fig[a]=x.f;f++}fuera.push(x.p);return false}if(a||!figOk(x.f)){fuera.push(x.p);return false}return true});
if(f){deriva();guardar()}if(fuera.length)quita(fuera);if(f||altas().length!==antes)refresca()}catch(e){}}
const montoncito=()=>{const P=altas();return `<section class="mon" aria-label="Alumnos nuevos" style="--n:${Math.min(2,P.length-1)}">${P.slice(0,3).map((x,i)=>{const k=deId(x.g),ya=coincide(DB.grupos[k],x);return `<article class="avi" style="--i:${i}" ${i?'aria-hidden="true"':''}><canvas width="44" height="56"></canvas><div><b>${esc(nomDe(x))}</b><span>${k!==DB.cur?'A '+esc(k):ya?'Ya está en tu lista':P.length>1&&!i?P.length+' quieren entrar':'Quiere entrar'}</span></div>${i?'':'<button data-ok="0">No</button><button class="y" data-ok="1">Aceptar</button>'}</article>`}).reverse().join('')}</section>${P.filter(x=>deId(x.g)===DB.cur).length>1?'<button id="var" class="g">Ver a los '+P.length+' y aceptar juntos</button>':''}`};
function apila(){if($('var'))$('var').onclick=varios;const mo=document.querySelector('.mon');if(!mo)return;const P=altas();mo.querySelectorAll('.avi').forEach((c,k,L)=>Salon.retrato(c.firstChild,P[L.length-1-k].f));const top=mo.lastElementChild,x=P[0],va=si=>{if(top.dataset.ya)return;top.dataset.ya=1;const fin=()=>{BUZ=BUZ.filter(z=>z!==x);let des=()=>{},a=nomDe(x);if(si)[a,des]=aceptar(x);const t=setTimeout(()=>quita([x.p]),6500);salon();aviso(si?a+' ya está en el salón':a+' no entró',()=>{clearTimeout(t);des();BUZ.unshift(x);salon()})};if(calmo.matches)return fin();mo.classList.add('sube');top.animate([{transform:getComputedStyle(top).transform},{transform:`translateX(${si?115:-115}%) rotate(${si?7:-7}deg)`,opacity:0}],{duration:240,easing:'steps(7)',fill:'forwards'}).onfinish=fin};
top.querySelectorAll('[data-ok]').forEach(b=>b.onclick=()=>va(b.dataset.ok==='1'));let x0=null,dx=0;top.onpointerdown=e=>{if(e.target.closest('button'))return;x0=e.clientX;top.setPointerCapture(e.pointerId)};top.onpointermove=e=>{if(x0===null)return;dx=e.clientX-x0;top.style.transform=`translateX(${dx}px) rotate(${dx/40}deg)`};top.onpointerup=top.onpointercancel=()=>{if(x0===null)return;x0=null;if(Math.abs(dx)>90)va(dx>0);else top.style.transform='';dx=0}}

// Varios a la vez: todos marcados; los que desmarques se quedan esperando.
function varios(){const P=altas().filter(x=>deId(x.g)===DB.cur);if(!P.length)return salon();deja();const no=new Set();app.innerHTML=`<button class="v" id="vol" style="align-self:flex-start">&lt; Salón</button><h1>Quieren entrar</h1><ul class="lis ent2">${P.map((x,i)=>`<li><button class="nom" data-i="${i}" aria-pressed="true"><canvas width="44" height="56"></canvas><span>${esc(nomDe(x))}<small>${esc(x.cu)}</small></span><i></i></button></li>`).join('')}</ul><button class="y" id="ace"></button>`;
const ve=()=>{const n=P.length-no.size;$('ace').textContent=n?'Aceptar '+n:'Elige a quién aceptar';$('ace').disabled=!n};ve();$('vol').onclick=()=>salon();app.querySelectorAll('[data-i]').forEach(b=>{const x=P[b.dataset.i];Salon.retrato(b.firstChild,x.f);b.onclick=()=>{no.has(x)?no.delete(x):no.add(x);b.setAttribute('aria-pressed',!no.has(x));ve()}});
$('ace').onclick=()=>{const si=P.filter(x=>!no.has(x)),des=si.map(x=>aceptar(x)[1]);BUZ=BUZ.filter(x=>!si.includes(x));const t=setTimeout(()=>quita(si.map(x=>x.p)),6500);salon();aviso(si.length===1?nomDe(si[0])+' ya está en el salón':si.length+' ya están en el salón',()=>{clearTimeout(t);des.reverse().forEach(f=>f());BUZ=si.concat(BUZ);salon()})};scrollTo(0,0)}
function invita(){const g=G();cod();subir();comparte('Link de '+DB.cur,location.origin+'/#g-'+g.id,'Cada alumno se registra y tú lo aceptas en el salón')}
// Agregar o editar a un alumno. Al cambiar el nombre se conserva todo su historial.
function ficha(a,atras){deja();if($('des'))$('des').hidden=true;const g=G(),d=a&&g.datos&&g.datos[a]||{};app.innerHTML=`<button class="v" id="vol" style="align-self:flex-start">&lt; ${a?'Perfil':'Atrás'}</button><h1>${a?'Editar alumno':'Agregar alumno'}</h1><form id="ff" class="car" novalidate><label>Nombre completo<input id="f-n" maxlength="80" autocomplete="off" autocapitalize="words" value="${esc(a||'')}"></label><label>Cómo le dices<input id="f-d" maxlength="20" autocomplete="off" autocapitalize="words" placeholder="${a?esc(corto(a)):'Opcional'}" value="${esc(d.di||'')}"></label><label>Correo<input id="f-c" type="email" maxlength="80" autocomplete="off" placeholder="Opcional" value="${esc(d.co||'')}"></label><label>Número de cuenta<input id="f-u" inputmode="numeric" maxlength="8" autocomplete="off" placeholder="Opcional" value="${esc(d.cu||'')}"></label><em id="ef" role="alert"></em><button class="y">Guardar</button></form>${a?'<button id="fq">Quitar de la clase</button>':''}`;
const vol=()=>a?perfil(a,atras):atras?atras():salon();$('vol').onclick=vol;const val=i=>limpioT($(i).value);
$('ff').oninput=()=>{$('ef').textContent=''};$('ff').onsubmit=e=>{e.preventDefault();const n=val('f-n'),x={di:val('f-d'),co:val('f-c'),cu:val('f-u')};if(!n||n==='__proto__')return void($('ef').textContent='Falta el nombre');if(n!==a&&g.alumnos.some(z=>z!==a&&z.toLowerCase()===n.toLowerCase()))return void($('ef').textContent='Ya hay alguien con ese nombre');const rep=x.cu&&g.alumnos.find(z=>z!==a&&g.datos&&g.datos[z]&&g.datos[z].cu===x.cu);if(x.cu&&!/^\d{8}$/.test(x.cu))return void($('ef').textContent='El número de cuenta lleva 8 números');if(rep)return void($('ef').textContent='Ese número de cuenta es de '+rep);
if(!a){g.alumnos.push(n);if(g.clases.length){g.alta=g.alta||{};g.alta[n]=hoyF()}}else if(n!==a){g.alumnos=g.alumnos.map(z=>z===a?n:z);for(const o of[g.datos,g.tok,g.alta,g.fig,g.lug,...g.clases.map(c=>c.n)])if(tiene(o,a)){o[n]=o[a];delete o[a]}g.acts.forEach(k=>k.hechos=k.hechos.map(z=>z===a?n:z))}
if(a||x.di||x.co||x.cu){g.datos=g.datos||{};const q={...g.datos[n],...x};if(!q.di)delete q.di;if(n!==a||!q.no)q.no=a&&q.no&&n.toLowerCase().includes(q.no.toLowerCase())?q.no:n.split(' ')[0];g.datos[n]=q}
if(x.cu){if(!g.id)g.id=azarHex(8);g.tok=g.tok||{};if(!g.tok[n]||g.tok[n].slice(0,16)!==g.id)g.tok[n]=g.id+azarHex(24)}EQ=null;deriva();guardar();if(a)perfil(n,atras);else{(atras||salon)();aviso(n+' ya está en el salón')}};
if($('fq'))$('fq').onclick=()=>{const L=g.alumnos.slice(),q={};for(const o of['datos','tok','alta','fig','lug'])if(tiene(g[o],a)){q[o]=g[o][a];delete g[o][a]}g.alumnos=L.filter(z=>z!==a);EQ=null;deriva();guardar();lista();aviso(a+' salió de la clase',()=>{g.alumnos=L;for(const o in q)g[o][a]=q[o];deriva();guardar();salon()})};scrollTo(0,0)}

/* ---------- salón ---------- */
// Iconos: pixelarticons (MIT, Gerrit Halfmann)
const IM={s:'<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" fill="currentColor" viewBox="0 0 24 24"><path d="M4 6h16v2H4zM2 8h2v4H2zm2 4h16v2H4zm16-4h2v4h-2zM6 4h2v2H6zm2-2h3v2H8zm3 2h2v2h-2zm2-2h3v2h-3zm3 2h2v2h-2zM4 14h2v6H4zm2 6h12v2H6zm12-6h2v6h-2zm-7-6h2v4h-2zm0 6h2v6h-2z"/></svg>',p:'<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" fill="currentColor" viewBox="0 0 24 24"><path d="M4 20h18v2H4zM2 2h2v18H2zm16 11v3h-2v-3zM8 13v3H6v-3zm8-2v2H8v-2zm0 5v2H8v-2zm4-12v3h-2V4zM8 4v3H6V4zm10-2v2H8V2zm0 5v2H8V7z"/></svg>',a:'<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" fill="currentColor" viewBox="0 0 24 24"><path d="M5 2h6v2H5zm10 0h4v2h-4zM5 10h6v2H5zm10 0h4v2h-4zm4-6h2v6h-2zm-8 0h2v6h-2zM3 4h2v6H3zM0 18h2v4H0zm14 0h2v4h-2zm8 0h2v4h-2zM4 14h8v2H4zm12 0h4v2h-4zM2 16h2v2H2zm10 0h2v2h-2zm8 0h2v2h-2z"/></svg>'};
// Tiempo para pensar: primero piensa todo el grupo y después sale un nombre.
let tPen=0;
function pensar(listo){const P=$('pie'),T=30,t0=Date.now();clearInterval(tPen);m='pensar';P.innerHTML=`<div class="preg"><div class="h"><span style="font-size:24px">Piensen su idea</span><b id="seg" style="font-weight:500;font-size:34px">${T}</b></div><div class="pen"><i></i></div><div class="dos"><button id="par">En pareja</button><button class="y" id="ya">Ya</button></div></div>`;$('par').onclick=parejas;const fin=()=>{clearInterval(tPen);m='libre';listo()},ve=()=>{const q=T-(Date.now()-t0)/1000;if(!$('seg'))return clearInterval(tPen);$('seg').textContent=Math.max(0,Math.ceil(q));P.querySelector('.pen i').style.width=Math.max(0,q/T*100)+'%';if(q<=0)fin()};ve();tPen=setInterval(ve,250);$('ya').onclick=fin}
// Frases para arrancar: el alumno lee una y sigue con su idea.
const ARR=['Yo creo que...','Un ejemplo es...','No estoy seguro, pero...','Sumo a lo que dijo...'];
// Primero en pareja: un minuto para contárselo a alguien y después pasa una pareja a compartir.
function parejas(){deja();limpio();const T=60,t0=Date.now(),L=N.map(a=>[Math.random(),a]).sort((x,y)=>x[0]-y[0]).map(x=>x[1]),Q=[];while(L.length)Q.push(L.splice(0,L.length===3?3:2));
app.innerHTML=`<button class="v" id="vol" style="align-self:flex-start">&lt; Salón</button><h1>En pareja</h1><div class="preg"><div class="h"><span style="font-size:24px">Cuéntenselo</span><b id="seg" style="font-weight:500;font-size:34px"></b></div><div class="pen"><i></i></div></div><div class="prj">${Q.map(q=>`<div>${q.map(a=>`<canvas data-c="${esc(a)}" width="16" height="13"></canvas>`).join('')}<span>${q.map(a=>esc(corto(a))).join(', ').replace(/, ([^,]*)$/,' y $1')}</span></div>`).join('')}</div><button class="y" id="com">Pasa una pareja</button>`;
app.querySelectorAll('[data-c]').forEach(v=>cara(lienzo2(v),v.dataset.c,8,6));
const ve=()=>{if(!$('seg'))return clearInterval(tPen);const q=Math.max(0,T-(Date.now()-t0)/1000),c=Math.ceil(q);$('seg').textContent=Math.floor(c/60)+':'+String(c%60).padStart(2,'0');app.querySelector('.pen i').style.width=q/T*100+'%';if(!q)clearInterval(tPen)};ve();tPen=setInterval(ve,250);
$('vol').onclick=()=>salon();$('com').onclick=()=>{const F=new Set(faltanHoy()),c=Q.filter(q=>q.some(a=>F.has(a)));if(!c.length)return decir('Hoy ya participaron todos');const q=c[Math.floor(Math.random()*c.length)];salon();S.sortea(()=>q.filter(a=>!D[a].hoy))};scrollTo(0,0)}
// Mi meta de la semana (empieza en lunes): la elige el alumno y se queda en su celular.
const MET=['Contarle mi idea a alguien','Hacer una pregunta','Dar un ejemplo','Sumar a la idea de otro','Mandar mi idea por escrito'];
function meta(){deja();const K='metas-'+TOK.slice(0,16),lu=new Date();lu.setDate(lu.getDate()-(lu.getDay()+6)%7);const F=iso(lu),L=leerJSON(K)||[],h=L.find(x=>x.f===F),pon=x=>{poner(K,JSON.stringify(x.slice(0,20)));meta()},ant=L.filter(x=>x!==h).slice(0,4);
app.innerHTML=`<button class="v" id="vol" style="align-self:flex-start">&lt; Salón</button><h1>Mi meta de la semana</h1><div class="met">${MET.map((t,i)=>`<button data-m="${i}" class="${h&&h.m===i?'y':''}" aria-pressed="${!!h&&h.m===i}">${t}</button>`).join('')}</div>${h?`<button class="${h.ok?'':'g'}" id="lo">${h.ok?'Lograda':'La logré'}</button>`:''}<p style="text-align:center">Solo la ves tú</p>${ant.length?`<div class="car"><h2>Mis metas</h2>${ant.map(x=>`<div class="h"><span>${MET[x.m]||''}<span style="display:block;font-size:16px;color:#D9A9C6">Semana del ${cor(x.f)}</span></span><span style="color:${x.ok?'#E1FF7C':'#FFD75E'}">${x.ok?'Lograda':'Sigue'}</span></div>`).join('')}</div>`:''}`;
$('vol').onclick=()=>salon();app.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>pon([{f:F,m:+b.dataset.m},...L.filter(x=>x!==h)]));if($('lo'))$('lo').onclick=()=>pon([{...h,ok:!h.ok},...L.filter(x=>x!==h)]);scrollTo(0,0)}
let tVac=0;
function deja(){clearInterval(tPen);clearInterval(tVac);if(S)S.fin();S=null;m='libre';de='';document.body.classList.remove('show');app.className=''}
function refresca(){deriva();if(app.classList.contains('sal')&&m==='libre')salon()}
const titulo=()=>`<button class="tit" id="tit" aria-label="${esc(DB.cur)}: cambiar de clase"><h1>${esc(DB.cur)}</h1><svg viewBox="0 0 9 6" aria-hidden="true"><path d="M0 0h2v1h1v1h1v1h1V2h1V1h1V0h2v2H8v1H7v1H6v1H5v1H4V5H3V4H2V3H1V2H0z"/></svg></button>`;
// Clases del profesor: tocar una la abre; el código es el que usan sus alumnos para unirse.
function clases(){deja();if($('des'))$('des').hidden=true;const K=Object.keys(DB.grupos),c0=DB.cur;K.forEach(k=>{DB.cur=k;cod()});DB.cur=c0;const pide=k=>altas().filter(x=>deId(x.g)===k).length;
app.innerHTML=`<button class="v" id="vol" style="align-self:flex-start">&lt; Salón</button><h1>Mis clases</h1><div class="cls">${K.map((k,i)=>{const g=DB.grupos[k],n=g.alumnos.length,q=pide(k);return `<button data-k="${i}" class="${k===c0?'act':''}"><strong>${esc(k)}</strong><span>${n===1?'1 alumno':n+' alumnos'}</span>${q?`<i>${q===1?'1 quiere entrar':q+' quieren entrar'}</i>`:''}</button>`}).join('')}</div><button class="y" id="ncl">Crear clase</button>`;
$('vol').onclick=()=>salon();$('ncl').onclick=()=>editaLista(true);app.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{DB.cur=K[b.dataset.k];act='';EQ=null;deriva();guardar();salon()});scrollTo(0,0)}
// Clases del alumno: viven en su celular.
const misC=()=>{const l=leerJSON('mis-clases');return Array.isArray(l)?l.filter(x=>x&&/^[0-9a-f]{64}$/.test(x.t)):[]},anota=(t,n)=>{const l=misC(),x=l.find(q=>q.t===t);if(x){if(!n||x.n===n)return;x.n=n}else l.push({t,n:n||'Mi clase'});poner('mis-clases',JSON.stringify(l))},olvida=t=>poner('mis-clases',JSON.stringify(misC().filter(x=>x.t!==t)));
function misClases(){deja();clearTimeout(tEsp);nEsp=0;const L=misC();if(!L.length)return cuenta();app.innerHTML=`<h1>Mis clases</h1><div class="cls">${L.map((x,i)=>`<button data-k="${i}" class="${x.t===TOK?'act':''}"><strong>${esc(x.n)}</strong></button>`).join('')}</div><button class="y" id="uni">Unirme a otra clase</button><button id="nos">No soy yo</button>`;$('nos').onclick=noSoy;
$('uni').onclick=otraClase;app.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{TOK=L[b.dataset.k].t;poner(MIO,TOK);verAlumno()});scrollTo(0,0)}
const faltanHoy=()=>N.filter(x=>!D[x].hoy);
function salon(sel,aco){deja();if(!G())return editaLista(true);app.className=N.length?aco?'sal aco':'sal':'sal vac';if(prof&&!N.length){let k=0;tVac=setInterval(()=>{if(++k>40)return clearInterval(tVac);if(!document.hidden)buzon(true)},15e3)}
app.innerHTML=`${prof&&altas().length&&!proy?montoncito():''}<div class="h cab"><canvas class="logo" width="26" height="20" aria-hidden="true"></canvas>${titulo()}${prof?`<button id="proy" aria-pressed="${proy}" class="${proy?'y':''}">Modo clase</button>`:''}</div>
<button class="piz" id="piz" ${prof?'':'disabled'}>${tablero()}</button>
<div class="rac"><div class="h"><span id="rt"></span><span id="n"></span></div><div class="b"><i id="ba"></i></div></div>
<canvas id="c" role="img" aria-label="Salón con ${N.length} alumnos"></canvas>${prof?`<div class="ley" ${proy?'hidden':''}><span><i style="background:#E1FF7C"></i>Ya participó</span><span><i style="background:#4AD1B0"></i>Rotar la palabra</span><span><i class="pt">...</i>Semana en silencio</span></div>`:''}<div id="pie" aria-live="polite"></div>
${prof?`<nav class="tres" aria-label="Menú"><button id="sor">${IM.s}Sorteos</button><button id="pro">${IM.p}Progreso</button><button id="lis">${IM.a}Alumnos</button></nav>`:''}`;
if(prof){$('lis').onclick=lista;$('sor').onclick=()=>N.length?sorteos():decir('Aún no hay alumnos');$('pro').onclick=()=>progreso();$('piz').onclick=fechas;$('proy').onclick=()=>{proy=!proy;const a=document.querySelector('.mon');if(a)return salon();$('proy').className=proy?'y':'';$('proy').setAttribute('aria-pressed',proy);document.querySelector('.ley').hidden=proy;if($('vo'))$('vo').hidden=proy}}
if($('tit'))$('tit').onclick=()=>prof?clases():misClases();apila();Salon.logo(app.querySelector('.logo'));
S=Salon.montar($('c'),{alumnos:N,lug:G().lug,acomoda:!!aco,mueve(l,antes,a,b){const g=G();g.lug={...g.lug,...l};guardar();aviso(b?a+' y '+b+' cambiaron de lugar':a+' cambió de lugar',()=>{g.lug={...g.lug,...antes};guardar();salon('',true)})},veces:a=>D[a]?D[a].hoy:0,voz:a=>prof&&!proy&&V.has(N.indexOf(a))&&!D[a].hoy,fig:a=>D[a].f,escena:a=>{dime(a);return fi},variante:()=>VA[fi]||0,estrellas:a=>prof?proy?0:tot(a):a===YO?tot(a):0,fuego:a=>(prof?!proy:a===YO)&&sem(a)>=2,pausa:a=>prof&&!proy&&silencio(a)?1:0,grupal,sumar(a){sumar(G(),a,1,act);deshacer(a)},doble:a=>{if(prof||a===YO)perfil(a)},cambio({a,modo,show}){clearInterval(tPen);m=modo;document.body.classList.toggle('show',show);conteo();
const P=$('pie');if(!P)return;if(modo==='acomoda'){P.innerHTML=`<div class="preg"><span style="font-size:24px">${a?'¿A dónde va '+esc(corto(a))+'?':'Arrastra a un alumno'}</span><div class="dos"><button id="rev">Revolver</button><button class="y" id="lis2">Listo</button></div></div>`;$('lis2').onclick=()=>salon();$('rev').onclick=()=>{const g=G(),antes=g.lug,L=N.map(x=>[Math.random(),x]).sort((x,y)=>x[0]-y[0]).map(x=>x[1]),c=Salon.plazas(N,g.lug)[0];g.lug=Object.fromEntries(L.map((x,i)=>[x,c[i]]));guardar();salon('',true);aviso('Lugares revueltos',()=>{if(antes)g.lug=antes;else delete g.lug;guardar();salon('',true)})};return}if(!prof){P.innerHTML=a&&a!==YO?`<div class="preg"><span>${esc(a)}</span></div>`:'<div class="dos"><button id="met">Mi meta</button><button class="y" id="mio">Mi perfil</button></div>';if($('mio')){$('mio').onclick=()=>perfil(YO);$('met').onclick=meta}return}
if(modo==='pregunta'||modo==='turno'){P.innerHTML=`<div class="preg"><span style="font-size:24px">${esc(dime(a))}</span><ul class="arr">${ARR.map(x=>`<li>${x}</li>`).join('')}</ul><div class="dos"><button id="no">Otro día</button><button class="y" id="si">Gracias, ${esc(corto(a))}</button></div>${modo==='pregunta'?'<div class="dos otro"><button id="fr">Pasar al frente</button><button id="pf">Ver perfil</button><button id="mv">Mover</button></div>':''}</div>`;if($('fr')){$('fr').onclick=()=>S.frente(a);$('pf').onclick=()=>perfil(a);$('mv').onclick=()=>salon(a,true)}acomoda(a,modo);$('si').onclick=()=>{golpe(a);S.si()};$('no').onclick=()=>S.no()}
else{if(!N.length){P.innerHTML=altas().length?'':`<div class="preg"><span style="font-size:24px">Tu salón está listo</span><span>Tus alumnos entran con su número de cuenta</span><button class="y" id="inv">Compartir el link</button><button id="agr">Agregar a mano</button></div>`;if($('inv')){$('inv').onclick=invita;$('agr').onclick=()=>ficha('')}return}if(modo==='libre')de='';P.innerHTML=modo==='gira'?'<div style="min-height:48px"></div>':`<div class="dos"><button id="so">Al azar</button><button class="g" id="vo" ${proy?'hidden':''}>Rotar la palabra</button></div>`;if(modo==='gira')return;const va=l=>{if(!l().length)return decir('Hoy ya participaron todos');pensar(()=>S.sortea(l))};$('so').onclick=()=>va(faltanHoy);$('vo').onclick=()=>va(()=>{const x=faltanHoy().filter(y=>V.has(N.indexOf(y)));return x.length?x:faltanHoy()})}}},sel)}

/* ---------- perfil ---------- */
const etiq=i=>{const n=SEM.length,k=Math.max(0,n-6)+i;return k===n-1?'Esta':'S'+(k+1)};
function perfil(a,atras){deja();if(!D[a])return salon();const g=G(),d=D[a],s=sem(a);app.innerHTML=`<button class="v" id="vol" style="align-self:flex-start">&lt; ${atras===progreso?'Progreso':atras===lista?'Alumnos':'Salón'}</button><div class="h" style="justify-content:flex-start;gap:16px"><canvas id="r" width="132" height="168" style="width:110px;height:140px;flex:none;image-rendering:pixelated;background:var(--p);border:3px solid #120D18"></canvas><div><h1 style="overflow-wrap:anywhere">${esc(a)}</h1><p style="display:flex;align-items:center;gap:8px;margin-top:10px;color:#FFD75E" aria-label="${est(tot(a))}">${EST}<span class="num">${tot(a)}</span></p>${s>1?`<p style="display:flex;gap:8px;margin-top:10px">${FUE}En racha</p>`:''}</div></div>
${prof?`<div class="rac" style="flex-direction:row;align-items:center;justify-content:space-between"><span>Hoy</span><div class="h" style="gap:6px"><button id="me" aria-label="Quitar una" ${d.hoy?'':'disabled'}>-</button><span class="num" style="min-width:36px;text-align:center">${d.hoy}</span><button id="ma" aria-label="Sumar una">+</button></div></div>`:''}
<div class="dos"><div class="car"><span class="num">${s}</span>esta semana</div><div class="car"><span class="num">${d.cl} de ${d.de}</span>clases</div></div>
<div class="car"><h2>Semanas</h2><div class="cal">${semanas(a).map((x,i)=>`<div class="${x>1?'d2':x?'s':''}">${etiq(i)}<br><span style="font-size:22px">${x||'·'}</span></div>`).join('')}</div></div>
${g.acts.length?`<div class="car"><h2>Actividades</h2>${g.acts.map(k=>`<div class="h"><span>${esc(k.nombre)}</span><span>${k.hechos.includes(a)?'Sí':'Pendiente'}</span></div>`).join('')}</div>`:''}
${prof&&d.datos?`<div class="car"><h2>Datos</h2><div class="h"><span>Correo</span><span style="overflow-wrap:anywhere">${esc(d.datos.co||'Sin correo')}</span></div><div class="h"><span>Número de cuenta</span><span>${esc(d.datos.cu||'Sin número')}</span></div></div>`:''}${prof?'<div class="dos"><button id="ed">Editar</button><button class="y" id="pre">Preguntar</button></div><div class="dos"><button id="cam">Su personaje</button><button id="lnk">Su link</button></div>':'<button class="y" id="edi">Cambiar mi personaje</button>'}`;
Salon.retrato($('r'),d.f);$('vol').onclick=()=>atras?atras():salon();
if(prof){$('ed').onclick=()=>ficha(a,atras);$('cam').onclick=()=>creador(a);$('pre').onclick=()=>salon(a);const mas=n=>{sumar(G(),a,n,act);const y=scrollY;perfil(a,atras);scrollTo(0,y)};$('me').onclick=()=>mas(-1);$('ma').onclick=()=>mas(1);
$('lnk').onclick=()=>{const q=G();q.id=q.id||azarHex(8);q.tok=q.tok||{};if(!q.tok[a]||q.tok[a].slice(0,16)!==q.id){q.tok[a]=q.id+azarHex(24);guardar()}subir();comparte('Link de '+a,location.origin+'/#a-'+q.tok[a],'Es personal: abre su perfil')}}else $('edi').onclick=()=>creador(a);scrollTo(0,0)}

/* ---------- registro y personaje ---------- */
let DATOS={},GID='',GNOM='',cancelo=null;
function registro(){const md=leerJSON('mis-datos');if(md&&!DATOS.no)DATOS={...md};if($('des'))$('des').hidden=true;deja();const C=[['no','Nombre','text','given-name'],['ap','Apellido','text','family-name'],['co','Correo','email','email'],['cu','Número de cuenta','text','off']];app.innerHTML=`${misC().length?'<button class="v" id="vol" style="align-self:flex-start">&lt; Mis clases</button>':''}<h1>Únete a ${esc(GNOM)}</h1><form id="fo" class="car" novalidate>${C.map(([k,l,ty,ac])=>`<label>${l}<input id="${k}" type="${ty}" autocomplete="${ac}" ${k==='cu'?'inputmode="numeric" maxlength="8"':'maxlength="40"'} value="${esc(DATOS[k]||'')}"><em id="e${k}" role="alert"></em></label>`).join('')}<button class="y">Crear mi personaje</button></form><small>Tu correo y número de cuenta solo los ve tu profesor</small>`;
if($('vol'))$('vol').onclick=misClases;if(DATOS.cu&&!DATOS.no)$('no').focus();$('fo').onsubmit=ev=>{ev.preventDefault();const v=k=>$(k).value.trim().replace(/\s+/g,' '),E={no:NOMB.test(v('no'))?'':'Escribe tu nombre',ap:NOMB.test(v('ap'))?'':'Escribe tu apellido',co:/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v('co'))?'':'Revisa tu correo',cu:/^\d{8}$/.test(v('cu'))?'':'Son 8 números'};let mal='';for(const k in E){$('e'+k).textContent=E[k];$(k).setAttribute('aria-invalid',!!E[k]);if(E[k]&&!mal)mal=k}if(mal)return $(mal).focus();DATOS={no:v('no'),ap:v('ap'),co:v('co'),cu:v('cu')};creador(DATOS.no+' '+DATOS.ap,true)};scrollTo(0,0)}
const NOMB=/^[\p{L}\p{M}][\p{L}\p{M} .'’-]{0,39}$/u;
function creador(a,nuevo){deja();const O=Salon.OPC,X=[['','Nada'],['l','Lentes'],['a','Audífonos'],['m','Mochila']],al=q=>q[Math.floor(Math.random()*q.length)],azar=()=>({p:al(O.p)[0],e:al(O.e),h:al(O.h)[0],r:al(O.r)[0],x:al(X)[0],z:Math.random()<.5?1:0}),T=[['e','Peinado'],['h','Pelo'],['p','Piel'],['r','Ropa'],['x','Extra']];let f=!nuevo&&D[a]&&typeof D[a].f==='object'?{...D[a].f}:azar(),tab='e';
app.innerHTML=`<button class="v" id="vol" style="align-self:flex-start">&lt; Atrás</button><h1>${esc(a)}</h1><div class="esc"><canvas id="r" width="132" height="168" role="img" aria-label="Tu personaje"></canvas></div><div class="tabs" role="tablist">${T.map(([k,l])=>`<button role="tab" data-t="${k}">${l}</button>`).join('')}</div><div id="op"></div><div class="dos"><button id="az">Al azar</button><button class="y" id="ok">Listo</button></div>`;
const pinta=()=>{app.querySelectorAll('[data-t]').forEach(b=>{b.className=b.dataset.t===tab?'y':'';b.setAttribute('aria-selected',b.dataset.t===tab)});const L=tab==='e'?O.e.map(i=>[i,`<canvas data-m="${i}" width="66" height="84"></canvas>`,'Peinado '+(i+1)]):tab==='x'?X.map(([v,l])=>[v,l,l]):O[tab].map(([i,c],n)=>[i,`<i style="background:${c}"></i>`,'Color '+(n+1)]);
$('op').className='op '+(tab==='x'?'tx':tab==='e'?'pe':'co');$('op').innerHTML=L.map(([v,h,l])=>`<button data-v="${v}" aria-label="${l}" aria-pressed="${String(f[tab])===String(v)}">${h}</button>`).join('');$('op').querySelectorAll('[data-m]').forEach(c=>{const e=+c.dataset.m;Salon.retrato(c,()=>({...f,e}))});$('op').querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{f={...f,[tab]:tab==='x'?b.dataset.v:+b.dataset.v};$('op').querySelectorAll('[data-v]').forEach(q=>q.setAttribute('aria-pressed',q===b))})};
Salon.retrato($('r'),()=>f);app.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{tab=b.dataset.t;pinta()});pinta();$('az').onclick=()=>{f=azar();pinta()};$('vol').onclick=()=>nuevo?registro():perfil(a);
$('ok').onclick=async()=>{const b=$('ok');b.disabled=true;
if(nuevo){try{const{st,j}=await api('alumno','POST',{g:GID,registro:{...DATOS,f}});if(st!==200){b.disabled=false;return decir(j.error||'No se pudo enviar')}TOK=j.t;poner(MIO,TOK);anota(TOK,GNOM);poner('mis-datos',JSON.stringify(DATOS));DATOS={};return espera(j.nombre,f)}catch(e){b.disabled=false;return decir('Sin conexión')}}
if(prof){G().fig[a]=f;deriva();guardar();return perfil(a)}
try{const{st,j}=await api('alumno','POST',{t:TOK,f});if(st!==200){b.disabled=false;return decir(j.error||'No se pudo guardar')}poner('mi-figura-'+TOK.slice(0,16),JSON.stringify(f));G().fig[a]=f;deriva();perfil(a);decir('Tu clase lo verá cuando tu profesor abra la app')}catch(e){b.disabled=false;decir('Sin conexión')}};scrollTo(0,0)}

/* ---------- progreso ---------- */
let orden='nombre';
const noEstaba=(a,i)=>{const n=SEM.length,k=Math.max(0,n-6)+i;return D[a].alta&&lunes(D[a].alta)>SEM[k]};
function progreso(){deja();const g=G(),n6=Math.min(6,SEM.length),W=N.map(a=>[a,semanas(a)]),gr=Array.from({length:n6},(_,i)=>{const Q=W.filter(([a])=>!noEstaba(a,i));return Q.length?Q.filter(([,s])=>s[i]).length/Q.length:0}),sum=s=>s.reduce((x,y)=>x+y,0),L=[...W].sort((x,y)=>orden==='nombre'?x[0].localeCompare(y[0],'es'):!!D[x[0]].nuevo-!!D[y[0]].nuevo||sum(x[1])-sum(y[1])||x[0].localeCompare(y[0],'es')),mejor=Math.max(.01,...gr);
app.innerHTML=`<button class="v" id="vol" style="align-self:flex-start">&lt; Salón</button><h1>Progreso</h1><section class="car"><h2>Clase por semana</h2><div class="gsem" style="grid-template-columns:repeat(${n6},1fr)">${gr.map((g,i)=>`<div role="img" aria-label="${etiq(i)}: ${Math.round(g*100)} por ciento de la clase"><span>${Math.round(g*100)}%</span><i>${Array.from({length:10},(_,k)=>`<u class="${10-k<=Math.round(g*10)?(g===mejor?'m':'l'):''}"></u>`).join('')}</i><span>${etiq(i)}</span></div>`).join('')}</div></section><section class="car"><h2>Actividades</h2>${g.acts.map(k=>{const h=k.hechos.filter(x=>N.includes(x)).length;return `<div class="acv"><div class="h"><span>${esc(k.nombre)}</span><span>${h} de ${N.length}</span></div><u><i style="width:${h/N.length*100}%"></i></u></div>`}).join('')}${g.acts.length?`<label>Lo que participen hoy cuenta para<select id="act"><option value="">Ninguna</option>${g.acts.map(k=>`<option${k.nombre===act?' selected':''}>${esc(k.nombre)}</option>`).join('')}</select></label>`:''}<form id="fa" class="h"><input id="an" maxlength="60" aria-label="Actividad nueva" placeholder="Actividad nueva" autocomplete="off" style="flex:1"><button class="y">Agregar</button></form></section>${proy?'<div class="car">En Modo clase solo se ve lo de todos. Apágalo para ver a cada alumno.</div>':`<div class="dos" role="group" aria-label="Ordenar"><button data-or="nombre" class="${orden==='nombre'?'y':''}" aria-pressed="${orden==='nombre'}">Por nombre</button><button data-or="menos" class="${orden==='menos'?'y':''}" aria-pressed="${orden==='menos'}">Quién falta oír</button></div><div class="tabla"><table><thead><tr><th scope="col">Alumno</th>${gr.map((_,i)=>`<th scope="col">${etiq(i)}</th>`).join('')}<th scope="col" aria-label="Estrellas">${EST}</th></tr></thead><tbody>${L.map(([a,s])=>`<tr><th scope="row"><button data-a="${esc(a)}">${esc(a)}</button></th>${s.map((x,i)=>`<td><b class="${noEstaba(a,i)?'no':x>1?'f':x?'l':''}">${x||''}</b></td>`).join('')}<td class="es">${tot(a)}</td></tr>`).join('')}</tbody></table></div><div class="lp"><span><b class="l">1</b>Participó</span><span><b class="f">2</b>Dos o más</span><span><b></b>En silencio</span>${N.some(a=>D[a].alta&&noEstaba(a,0))?'<span><b class="no"></b>Aún no entraba</span>':''}</div>`}`;
$('vol').onclick=()=>salon();if($('act'))$('act').onchange=e=>{act=e.target.value};$('fa').onsubmit=e=>{e.preventDefault();const t=limpioT($('an').value);if(!t)return;if(!g.acts.some(k=>k.nombre===t))g.acts.push({nombre:t,fecha:hoyF(),hechos:[]});act=t;guardar();const y=scrollY;progreso();scrollTo(0,y)};app.querySelectorAll('[data-or]').forEach(b=>b.onclick=()=>{orden=b.dataset.or;const y=scrollY;progreso();scrollTo(0,y)});app.querySelectorAll('.tabla button').forEach(b=>b.onclick=()=>perfil(b.dataset.a,progreso));if(!progreso.y)scrollTo(0,0)}

/* ---------- alumnos ---------- */
function lista(){deja();app.innerHTML=`<button class="v" id="vol" style="align-self:flex-start">&lt; Salón</button><div class="h"><h1>Alumnos</h1><button id="inv" class="y">Invitar</button></div><ul class="lis">${[...N].sort((x,y)=>x.localeCompare(y,'es')).map(a=>`<li><button class="nom" data-a="${esc(a)}"><canvas width="44" height="56"></canvas><span>${esc(a)}</span></button><button class="mas ${D[a].hoy?'y':''}" data-m="${esc(a)}" aria-label="Sumar participación a ${esc(a)}">${D[a].hoy?'+'+D[a].hoy:'+1'}</button></li>`).join('')}</ul><div class="dos"><button id="agr">Agregar alumno</button><button id="aco">Acomodar lugares</button></div><div class="dos"><button id="edl">Editar lista</button><button id="ngr">Mis clases</button></div><button id="con">Conectar otro dispositivo</button><div class="dos"><button id="cla">Clave de profesor</button><button id="sal">Salir</button></div>`;$('cla').onclick=()=>clave('nueva');$('sal').onclick=salir;
$('vol').onclick=()=>salon();app.querySelectorAll('.nom').forEach(b=>{Salon.retrato(b.firstChild,D[b.dataset.a].f);b.onclick=()=>perfil(b.dataset.a,lista)});app.querySelectorAll('.mas').forEach(b=>b.onclick=()=>{const a=b.dataset.m;sumar(G(),a,1,act);deshacer(a);pon1(b,a)});
$('inv').onclick=invita;$('agr').onclick=()=>ficha('',lista);$('aco').onclick=()=>N.length?salon('',true):decir('Aún no hay alumnos');
$('edl').onclick=()=>editaLista();$('ngr').onclick=clases;$('con').onclick=async()=>{const b=$('con');b.disabled=true;try{const{st,j}=await api('acceso','POST',{enlace:true});if(st!==200)throw 0;comparte('Conectar otro dispositivo',location.origin+'/#e-'+j.t,'Da acceso de profesor. Sirve una vez, 15 minutos')}catch(e){decir('Sin conexión')}b.disabled=false};scrollTo(0,0);buzon()}
function editaLista(nuevo){deja();const g=nuevo?null:G(),hay=Object.keys(DB.grupos).length;app.innerHTML=`${hay?'<button class="v" id="vol" style="align-self:flex-start">&lt; Atrás</button>':''}<h1>${g?'Editar lista':'Crear clase'}</h1><form id="fl" class="car" novalidate><label>Nombre de la clase<input id="l-nom" maxlength="40" autocomplete="off" value="${g?esc(DB.cur):''}"></label>${g?'':'<details><summary>Ya tengo mi lista</summary>'}<label>Alumnos, uno por línea<textarea id="l-al" autocapitalize="words" spellcheck="false" placeholder="Ana López&#10;Bruno Díaz">${g?esc(g.alumnos.join('\n')):''}</textarea></label><div class="dos"><span class="arch">Archivo<input type="file" id="l-arch" aria-label="Archivo" accept=".csv,.txt,.xlsx,.xls,text/csv,text/plain"></span><span class="arch">Foto<input type="file" id="l-foto" aria-label="Foto" accept="image/*"></span></div>${g?'':'</details>'}<em id="el" role="alert"></em><button class="y" id="l-ok">Guardar</button></form>${g?'<button id="del">Eliminar clase</button>':''}`;
if($('vol'))$('vol').onclick=()=>g?lista():clases();$('l-al').oninput=contar;contar();for(const[id,fn,ley,mal]of[['l-arch',leerArchivo,'Leyendo archivo','No pude leer el archivo'],['l-foto',leerFoto,'Leyendo foto','No pude leer la foto']])$(id).onchange=async e=>{const f=e.target.files[0];if(!f)return;decir(ley);try{agregar(await fn(f))}catch(x){decir(mal)}e.target.value=''};
$('fl').onsubmit=e=>{e.preventDefault();const nom=limpioT($('l-nom').value),al=nombres($('l-al').value),viejo=g?DB.cur:null,mal=t=>{$('el').textContent=t};if(!nom)return mal('Falta el nombre de la clase');if(g&&g.alumnos.length&&!al.length)return mal('Agrega al menos un alumno');if(nom==='__proto__'||al.includes('__proto__')||nom!==viejo&&tiene(DB.grupos,nom))return mal('Ya tienes una clase con ese nombre');
if(viejo){const k={};for(const x of Object.keys(DB.grupos))k[x===viejo?nom:x]=DB.grupos[x];DB.grupos=k;const q=k[nom],antes=new Set(q.alumnos);if(q.clases.length){q.alta=q.alta||{};al.forEach(a=>{if(!antes.has(a)&&!q.clases.some(c=>veces(c,a)))q.alta[a]=hoyF()})}q.alumnos=al}else{DB.grupos[nom]=nuevoGrupo(al);DB.grupos[nom].id=azarHex(8)}DB.cur=nom;act='';EQ=null;deriva();guardar();salon()};
if($('del'))$('del').onclick=()=>{const k=DB.cur,copia=DB.grupos[k];delete DB.grupos[k];DB.cur=Object.keys(DB.grupos)[0]||'';EQ=null;act='';deriva();guardar();salon();aviso(k+' eliminado',()=>{DB.grupos[k]=copia;DB.cur=k;deriva();guardar();salon()})};scrollTo(0,0)}
const nombres = t => { const v = new Set(); return t.split(/[\n\r;]+/).map(s => limpioT(s.replace(/^\s*\d+\s*[.)\-]*\s+/, ''))).filter(s => s && !v.has(s.toLowerCase()) && v.add(s.toLowerCase())); };
function contar() { const n = nombres($('l-al').value).length; $('l-ok').textContent = n ? `Guardar ${n} ${n === 1 ? 'alumno' : 'alumnos'}` : G() && N.length && $('del') ? 'Guardar' : 'Crear clase'; }
function agregar(xs) { const t = $('l-al'); if (!t) return; t.value = nombres(t.value + '\n' + xs.join('\n')).join('\n'); contar(); decir(xs.length ? 'Revisa los nombres antes de guardar' : 'No encontré nombres'); }
const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
function deTabla(filas) {
  filas = filas.map(f => f.map(c => limpioT(c == null ? '' : c)));
  const clave = /nombre|apellido|alumn|estudiante|paterno|materno/i;
  const i = filas.findIndex(f => f.some(c => clave.test(c)));
  if (i >= 0) { const cols = filas[i].map((c, k) => clave.test(c) ? k : -1).filter(k => k >= 0); return filas.slice(i + 1).map(f => limpioT(cols.map(k => f[k] || '').join(' '))).filter(Boolean); }
  return filas.map(f => f.find(c => /\p{L}{2}/u.test(c)) || '').filter(Boolean);
}
async function leerArchivo(f) {
  if (/\.txt$/i.test(f.name)) return nombres((await f.text()).replace(/[,\t]/g, '\n'));
  if (!window.XLSX) await script('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js');
  const wb = /\.csv$/i.test(f.name) ? XLSX.read(await f.text(), { type: 'string' }) : XLSX.read(await f.arrayBuffer());
  return deTabla(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 }));
}
async function leerFoto(f) {
  if (!window.Tesseract) await script('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js');
  const w = await Tesseract.createWorker('spa');
  try { const { data } = await w.recognize(f); return nombres(data.text).map(s => limpioT(s.replace(/[^\p{L}\s.'-]/gu, ' '))).filter(s => /\p{L}{3}/u.test(s)); } finally { w.terminate(); }
}

/* ---------- fechas ---------- */
function fechas(){deja();const g=G(),q=g.fechas||{};app.innerHTML=`<button class="v" id="vol" style="align-self:flex-start">&lt; Salón</button><h1>Fechas de examen</h1><form id="ff" class="car">${Object.keys(NOMF).map(k=>`<label>${NOMF[k]}<input type="date" id="${k}" value="${esc(q[k]||'')}"></label>`).join('')}<em id="ef" role="alert"></em><button class="y">Guardar</button></form>`;$('vol').onclick=()=>salon();
$('ff').onsubmit=e=>{e.preventDefault();const x={};let ant='',mal='';for(const k in NOMF){const v=$(k).value;if(!v)continue;if(ant&&v<ant&&!mal)mal=NOMF[k]+' va antes que la fecha anterior';x[k]=v;ant=v}if(mal)return void($('ef').textContent=mal);g.fechas=x;guardar();salon()};scrollTo(0,0)}

/* ---------- alumno ---------- */
let tEsp=0,nEsp=0;
function espera(nom,f){deja();clearTimeout(tEsp);app.innerHTML=`<h1>${esc(nom)}</h1><div class="esc"><canvas id="r" width="132" height="168" role="img" aria-label="Tu personaje"></canvas></div><div class="car"><h2>Falta que te acepten</h2><span>Avísale a tu profesor. Al aceptarte entras directo al salón.</span></div><button class="y" id="rev">Ya me aceptaron</button><button id="mcl">Mis clases</button>`;$('mcl').onclick=misClases;Salon.retrato($('r'),figOk(f)?f:0);$('rev').onclick=()=>verAlumno();const T=[2e4,4e4,6e4,12e4,24e4];if(nEsp<T.length)tEsp=setTimeout(()=>{if(!document.hidden&&$('rev'))verAlumno(true)},T[nEsp++]);scrollTo(0,0)}
async function verAlumno(callado){try{const{st,j}=await api('alumno','POST',{t:TOK});
if(st===401){localStorage.removeItem(MIO);olvida(TOK);TOK='';return sinLink(j.error)}if(st!==200)throw 0;anota(TOK,j.grupo);if(j.estado==='espera'){if(!callado&&$('rev'))decir('Todavía no');return espera(j.nombre,j.f)}
clearTimeout(tEsp);YO=j.yo;const mia=leerJSON('mi-figura-'+TOK.slice(0,16));if(mia&&figOk(mia)){if(JSON.stringify(mia)===JSON.stringify(j.fig[YO]))localStorage.removeItem('mi-figura-'+TOK.slice(0,16));else j.fig[YO]=mia}
DB={v:1,cur:j.grupo,grupos:{[j.grupo]:{alumnos:j.alumnos,fig:j.fig,lug:j.lug,fechas:j.fechas,clases:j.clases,acts:j.acts,alta:j.alta?{[YO]:j.alta}:{},hoyL:j.hoy,van:j.van}}};sesion=true;deriva();if(!callado||app.classList.contains('sal')&&m==='libre'||$('rev')||!app.firstChild)salon()}catch(e){if(callado)return;app.innerHTML='<div class="ent"><h1>Sin conexión</h1><button class="y" id="otra">Reintentar</button></div>';$('otra').onclick=()=>iniciar()}}
function sinLink(t){deja();app.innerHTML=`<div class="ent"><h1>${esc(TEMA.nombre)}</h1><p>${esc(t)}</p><button class="y" id="mcl">${misC().length?'Mis clases':'Entrar'}</button></div>`;$('mcl').onclick=misClases}

/* ---------- entrada ---------- */
let HAY=false,CLA=false;
function entrada(hay=HAY){deja();HAY=hay;app.innerHTML=`<div class="ent"><canvas class="logo" width="26" height="20" role="img" aria-label="${esc(TEMA.escuela)}"></canvas><h1>${esc(TEMA.nombre)}</h1><button class="y" id="alu">Soy alumno</button><button id="emp">Soy profesor</button><a href="/juego.html">Solo sortear</a></div>`;Salon.logo(app.querySelector('.logo'));app.querySelector('a').onclick=()=>{try{sessionStorage.removeItem('desde-clase')}catch(e){}};$('alu').onclick=misClases;$('emp').onclick=()=>clave(HAY?'entrar':'crear')}
// Cuatro números: al escribir el último entra solo. Queda abierto en este dispositivo.
function clave(modo){deja();if($('des'))$('des').hidden=true;const en=modo==='entrar',nu=modo==='nueva',pri=modo==='primera';
if(en&&!CLA&&HAY){app.innerHTML=`<button class="v" id="vol" style="align-self:flex-start">&lt; Atrás</button><h1>Profesor</h1><div class="car"><span>Aún no hay clave. Créala desde el celular donde ya entras: Alumnos, Clave de profesor.</span></div>`;$('vol').onclick=()=>entrada();return}
app.innerHTML=`${pri?'':'<button class="v" id="vol" style="align-self:flex-start">&lt; Atrás</button>'}<h1>${en?'Clave de profesor':'Crea tu clave'}</h1><form id="fk" class="car" novalidate><label>4 números<input id="k1" class="pin" ${en?'type="password" autocomplete="current-password"':'type="text" autocomplete="off"'} inputmode="numeric" maxlength="4"></label><em id="ek" role="alert"></em><button class="y" id="kok">${en?'Entrar':'Guardar clave'}</button></form>${en?'':'<p style="text-align:center">Se pide una sola vez en cada celular o computadora</p>'}${pri?'<button id="lue">Después</button>':''}`;
if($('vol'))$('vol').onclick=()=>nu?lista():entrada();if($('lue'))$('lue').onclick=()=>salon();const k=$('k1');let va=false;k.focus();k.oninput=()=>{k.value=k.value.replace(/\D/g,'');$('ek').textContent='';if(en&&k.value.length===4)$('fk').requestSubmit()};
$('fk').onsubmit=async e=>{e.preventDefault();if(va)return;if(k.value.length!==4)return void($('ek').textContent='Faltan números');va=true;$('kok').disabled=true;try{const{st,j}=await api('acceso','POST',{[en?'clave':modo==='crear'?'crear':'nueva']:k.value});if(st===200){HAY=CLA=true;if(nu||pri){nu?lista():salon();return decir('Clave guardada')}return await cargar()}if(st===409&&modo==='crear'){HAY=CLA=true;clave('entrar');return decir(j.error)}if($('ek')){$('ek').textContent=j.error||'No se pudo';k.value='';k.focus()}}catch(x){decir('Sin conexión')}va=false;if($('kok'))$('kok').disabled=false};scrollTo(0,0)}
// El alumno entra con su número de cuenta. Si ya está en una clase pasa directo; si no, elige a cuál unirse.
function cuenta(){deja();clearTimeout(tEsp);app.innerHTML=`<button class="v" id="vol" style="align-self:flex-start">&lt; Atrás</button><h1>Soy alumno</h1><form id="fk" class="car" novalidate><label>Número de cuenta<input id="k1" class="pin" inputmode="numeric" maxlength="8" autocomplete="off"></label><em id="ek" role="alert"></em><button class="y" id="kok">Entrar</button></form>`;
$('vol').onclick=()=>entrada();const k=$('k1');k.focus();k.oninput=()=>{k.value=k.value.replace(/\D/g,'');$('ek').textContent='';if(k.value.length===8&&!$('kok').disabled)$('fk').requestSubmit()};
$('fk').onsubmit=async e=>{e.preventDefault();if(k.value.length!==8)return void($('ek').textContent='Son 8 números');$('kok').disabled=true;const er=await busca(k.value);if(er&&$('ek')){$('ek').textContent=er;$('kok').disabled=false}};scrollTo(0,0)}
async function busca(cu,mas){try{const{st,j}=await api('alumno','POST',{cu});if(st!==200)return j.error||'No se pudo';const md=leerJSON('mis-datos');DATOS=md&&md.cu===cu?{...md}:{cu};poner('mis-datos',JSON.stringify(DATOS));j.mias.forEach(x=>{const v=misC().find(q=>q.t.slice(0,16)===x.t.slice(0,16));if(v&&v.t!==x.t)olvida(v.t);anota(x.t,x.n)});
if(!mas&&j.mias.length){if(j.mias.length>1){TOK='';misClases();return}TOK=j.mias[0].t;poner(MIO,TOK);await verAlumno();return}elige(j.otras.filter(o=>!misC().some(q=>q.t.slice(0,16)===o.g)))}catch(e){return'Sin conexión'}}
function elige(L){deja();app.innerHTML=`<button class="v" id="vol" style="align-self:flex-start">&lt; Atrás</button><h1>¿A qué clase te unes?</h1>${L.length?`<div class="cls">${L.map((x,i)=>`<button data-k="${i}"><strong>${esc(x.n)}</strong></button>`).join('')}</div>`:`<div class="car">${misC().length?'Ya estás en todas las clases':'Tu profesor todavía no crea la clase'}</div>`}`;$('vol').onclick=()=>misC().length?misClases():cuenta();app.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{GID=L[b.dataset.k].g;GNOM=L[b.dataset.k].n;registro()});scrollTo(0,0)}
async function otraClase(){const md=leerJSON('mis-datos');if(!md||!md.cu)return cuenta();$('uni').disabled=true;const er=await busca(md.cu,true);if(er){decir(er);if($('uni'))$('uni').disabled=false}}
function noSoy(){for(const k of[MIO,'mis-clases','mis-datos'])localStorage.removeItem(k);TOK='';DATOS={};cuenta()}
const cod=()=>{const g=G();if(!g.id){g.id=azarHex(8);guardar()}};
async function salir(){if(sucio)await subir();if(sucio)return decir('Espera a tener internet para no perder cambios');try{const{st}=await api('acceso','POST',{salir:true});if(st!==200)throw 0}catch(e){return decir('Sin conexión')}try{localStorage.removeItem(CACHE)}catch(e){}DB=null;etag=null;prof=sesion=false;BUZ=[];HAY=true;entrada()}
async function cargar(){const c=leerJSON(CACHE),{st,j}=await api('datos');if(st===401)return entrada(true);if(st!==200)throw 0;prof=sesion=true;
if(c&&c.D&&c.sucio){DB=c.D;etag=c.etag;sucio=true}else if(j.datos){DB=j.datos;etag=j.etag}else{DB=importar();etag=null;if(DB.cur)sucio=true}
guardarCache();deriva();salon();if(sucio)subir();buzon(true);if(!CLA)clave('primera')}
async function iniciar(){const h=/^#([eag])-([0-9a-f]+)$/.exec(location.hash);if(h)history.replaceState(null,'','/');prof=false;
try{if(h&&h[1]==='g'){GID=h[2];const{st,j}=await api('alumno','POST',{g:GID});if(st!==200)return sinLink(j.error||'Ese link no existe');GNOM=j.grupo;try{TOK=localStorage.getItem(MIO)||''}catch(e){}const ya=misC().find(x=>x.t.slice(0,16)===GID);if(ya){TOK=ya.t;poner(MIO,TOK)}if(TOK.slice(0,16)===GID)return void await verAlumno();return registro()}
if(h&&h[1]==='a'){TOK=h[2];poner(MIO,TOK);return void await verAlumno()}
if(!h&&!leerJSON(CACHE)){try{TOK=localStorage.getItem(MIO)||''}catch(e){}if(TOK)return void await verAlumno()}
if(h){const{st,j}=await api('acceso','POST',{token:h[2]});if(st!==200)decir(j.error||'No se pudo entrar')}
const{st,j}=await api('acceso');if(st!==200)throw 0;HAY=j.configurado;CLA=j.clave;if(j.dentro)return await cargar();try{TOK=localStorage.getItem(MIO)||''}catch(e){}if(TOK)return void await verAlumno();entrada(j.configurado)}
catch(e){const c=leerJSON(CACHE);if(c&&c.D&&!(h&&h[1]!=='e')){DB=c.D;etag=c.etag;sucio=c.sucio;prof=sesion=true;deriva();salon();decir('Sin conexión. Guardado en este celular')}else{app.innerHTML='<div class="ent"><h1>Sin conexión</h1><button class="y" id="otra">Reintentar</button></div>';$('otra').onclick=()=>{if(h)location.hash=h[0];iniciar()}}}}
// El gesto de regresar del celular hace lo mismo que el botón de arriba.
new MutationObserver(()=>{if($('vol')&&!(history.state&&history.state.v))history.pushState({v:1},'')}).observe(app,{childList:true});
addEventListener('popstate',()=>{const b=$('vol');if(b)b.onclick()});
addEventListener('hashchange',()=>{if(/^#[eag]-/.test(location.hash))iniciar()});
addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
matchMedia('(min-aspect-ratio:11/10)').addEventListener('change',()=>{if(app.classList.contains('sal'))scrollTo(0,0)});
document.body.dataset.h=2;iniciar();
