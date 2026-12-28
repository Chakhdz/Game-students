// Lo que cambia de una escuela o de una persona. Edita este archivo y la app cambia sola.
const TEMA = {
  // Nombre de la escuela o clase que aparece en la portada
  // Nombre de la app que aparece en la portada y en la pestaña del navegador
  nombre: '8bit Coqui',
  // Nombre de la escuela o clase (texto de accesibilidad del logo)
  escuela: 'Mi escuela',
  // Color de fondo del salón y de la app (hexadecimal)
  fondo: '#1F2A44',
  // Color de acento: resaltados, botones y el borde del logo
  acento: '#E1FF7C',
  // Color de muros del salón
  muro: '#36425F',
  // Logo: matriz de '#' (relleno) y '.' (vacío). El borde se dibuja solo.
  // Reemplázala por tu pictograma. Por defecto: libro abierto de pixelarticons (MIT, Gerrit Halfmann).
  logo: [
    '..#########..#########..',
    '..#########..#########..',
    '##.........##.........##',
    '##.........##.........##',
    '##.........##..#####..##',
    '##.........##..#####..##',
    '##.........##.........##',
    '##.........##.........##',
    '##.........##..#####..##',
    '##.........##..#####..##',
    '##.........##.........##',
    '##.........##.........##',
    '##.........##..##.....##',
    '##.........##..##.....##',
    '##.........##.........##',
    '##.........##.........##',
    '########################',
    '########################'
  ],
  // Personaje del profesor en el salón: true = dibujo de fábrica; false = sin personaje
  profesor: false,
  // Escritorio del profesor: 'mac' = laptop con stickers; 'ninguno' = sin laptop
  escritorio: 'mac'
};

// Mezcla un color hexadecimal con negro (q < 0) o blanco (q > 0)
const TEMA_TONO = (hex, q) => { const n = parseInt(hex.slice(1), 16), c = [n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(q < 0 ? v * (1 + q) : v + (255 - v) * q)); return '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''); };

// Aplica los colores de TEMA a las variables CSS de la app
(() => {
  const r = document.documentElement.style, f = TEMA.fondo;
  r.setProperty('--f', f); r.setProperty('--h', TEMA.acento); r.setProperty('--x', '#F7EBD3');
  r.setProperty('--c', TEMA_TONO(f, -.25)); r.setProperty('--p', TEMA_TONO(f, .18)); r.setProperty('--q', TEMA_TONO(f, .08));
  r.setProperty('--m', TEMA_TONO(f, .04)); r.setProperty('--t', TEMA_TONO(f, -.4));
  document.title = TEMA.nombre;
  const tc = document.querySelector('meta[name=theme-color]'); if (tc) tc.content = f;
})();
