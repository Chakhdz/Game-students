// Arma public/: pantallas nuevas (src) + juegos originales (base) con la paleta nueva.
const fs = require('fs');
const N = '#1F2A44', N2 = '#36425F', G = '#9AA3B5', G2 = '#7C879E', G3 = '#465270', L = '#E1FF7C', M = '#4AD1B0', M2 = '#2FA88B', W = '#FFFFFF', O = '#DBDBDB', D = '#17203A', C = '#2E2E2E';
const MAPA = { E5006E: M, F5157F: '#5FE0C0', B00055: M2, FFA41B: L, FFC94D: L, '0E8A5F': M, '2D3FA8': N2, '22307E': '#2B3857', '16205C': N, '0E1440': D, D7262E: N2, F7EBD3: W, EAD9B6: O, FFFBEF: W, B9A27A: G, '9C8662': G, D9A441: G, C9A55A: G, B8862B: G2, '8A5A2B': G3, '7A5418': G3, '8C6020': G3, '5A3D10': N2, B49A6C: G2, E8D9B5: O, F2D27A: L, FFF8E0: W, FFF6DC: W, FFF1C2: '#F3FFCB', FFE3F0: '#DFF8F1', '7A0039': '#1E7B66', '2FBF86': '#7BE3CA', '0B5E40': M2, '063D29': D, '241A12': D, '8D8270': '#5F6675', '5A4A3A': C, '4A3D30': C, '1B1512': N };
const color = s => s.replace(/(?<!%)#([0-9A-Fa-f]{6})/g, (m, h) => MAPA[h.toUpperCase()] || m);
const lee = f => color(fs.readFileSync('base/' + f, 'utf8'));
function cambia(s, pares) { for (const [a, b] of pares) { if (s.split(a).length !== 2) throw Error('No coincide: ' + a.slice(0, 60)); s = s.split(a).join(b); } return s; }

fs.cpSync('src', 'public', { recursive: true });
for (const f of ['js/ruleta.js', 'js/garra.js', 'js/botella.js', 'js/plinko.js', 'css/style.css']) fs.writeFileSync('public/' + f, lee(f));
fs.writeFileSync('public/js/tombola.js', cambia(lee('js/tombola.js'), [["c.fillStyle = PAPEL; c.font = `800 34px ${FT}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic';", "c.fillStyle = INK; c.font = `800 34px ${FT}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic';"]]));

fs.writeFileSync('public/js/app.js', cambia(lee('js/app.js'), [
  ["const COLORS = ['#4AD1B0','#E1FF7C','#4AD1B0','#36425F','#36425F'];", "const COLORS = ['#E1FF7C','#36425F','#4AD1B0','#1F2A44','#FFFFFF'];"],
  ['// Paleta de feria: rosa mexicano, cempasúchil, verde, añil, rojo chile\n', ''],
  ['FD = \'Ultra,Georgia,serif\', FT = \'"Barlow Condensed","Arial Narrow",system-ui,sans-serif\'', 'FD = \'"Inter Tight",system-ui,sans-serif\', FT = FD'],
  ["const onCol = col => col === '#E1FF7C' ? INK : PAPEL;", "const onCol = col => col === '#36425F' || col === '#1F2A44' ? PAPEL : INK;\n// Sorteo abierto desde Clase: { clase, grupo, act }\nlet CLASE = null; try { CLASE = JSON.parse(sessionStorage.getItem('desde-clase')); } catch (e) {}"],
  ["    document.addEventListener('keydown', e => {\n", `    if (CLASE) {
      document.body.classList.add('clase');
      document.querySelector('.brand').href = '/#clase'; $('.brand-t').textContent = 'Clase';
      $('#rv-si').onclick = () => {
        const q = JSON.parse(localStorage.getItem('participaron') || '[]');
        q.push(Object.assign({}, CLASE, { nombre: $('#rv-name').textContent }));
        localStorage.setItem('participaron', JSON.stringify(q)); location.href = '/#clase';
      };
    }
    document.addEventListener('keydown', e => {
`],
  ["($('#rv-otra').disabled ? $('#rv-reiniciar') : $('#rv-otra')).focus();", "(CLASE ? $('#rv-si') : $('#rv-otra').disabled ? $('#rv-reiniciar') : $('#rv-otra')).focus();"],
  ['`✅ ${n} agregado(s)`', '`${n} agregados`'], ['🎟️ ', ''], ["'¡Ya jugaron todos! Presiona Reiniciar.'", "'Ya jugaron todos'"]
]));

fs.writeFileSync('public/juego.html', cambia(lee('index.html'), [
  ['<link rel="stylesheet" href="css/fonts.css">', '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600&display=swap">'],
  ['css/style.css">', 'css/style.css">\n<link rel="stylesheet" href="css/juego.css">'],
  ['<a href="#juego" class="brand" aria-label="Inicio"><span class="brand-k">Feria del salón</span><span class="brand-t">Sorteo de alumnos</span></a>', '<a href="/" class="brand"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg><span class="brand-t">Inicio</span></a>'],
  ['<button id="rv-otra" class="btn big go">Siguiente turno</button>', '<button id="rv-si" class="btn big">Participó</button>\n        <button id="rv-otra" class="btn big go">Otro turno</button>'],
  ['<p class="kicker">Paso 1 · Pasen, pasen</p>', ''], ['🔀 ', '']
]).replace(/\['20px Ultra'.*?\]\.map/, '[\'600 20px "Inter Tight"\'].map'));

fs.mkdirSync('public/img', { recursive: true });
fs.copyFileSync('node_modules/@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2', 'public/img/jersey.woff2');
