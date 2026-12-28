const L = require('./_lib.js');
const tiene = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const limpio = s => String(s == null ? '' : s).normalize('NFC').replace(/\s+/g, ' ').trim();
const entero = (v, m) => Number.isInteger(v) && v >= 0 && v < m;
const figura = f => f && typeof f === 'object' && entero(f.p, 6) && entero(f.e, 40) && entero(f.h, 40) && entero(f.r, 40) && ['', 'l', 'a', 'm'].includes(f.x) && entero(f.z, 2) ? { p: f.p, e: f.e, h: f.h, r: f.r, x: f.x, z: f.z } : null;
const NOMBRE = /^[\p{L}\p{M}][\p{L}\p{M} .'’-]{0,39}$/u;
const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
// Copia corta en memoria: si todo el grupo abre su link a la vez, la base se lee una sola vez.
let copia = null, cuando = 0;
async function datos() { if (!copia || Date.now() - cuando > 2e4) { const d = await L.leer('datos.json'); copia = d && d.datos; cuando = Date.now(); } return copia; }
const mayoria = (g, c) => { const x = g.alumnos.filter(a => !(tiene(g.alta, a) && g.alta[a] > c.fecha)); return x.length > 0 && x.filter(a => tiene(c.n, a)).length > x.length / 2; };

// Lo único que recibe un alumno: nombres y personajes, cuántos participaron hoy (sin decir quiénes), la racha del grupo, las fechas y lo suyo.
function vista(nombre, g, yo) {
  const u = g.clases[g.clases.length - 1], h = u && u.fecha === hoy() ? u.n : {};
  return {
    estado: 'dentro', grupo: nombre, yo, alumnos: g.alumnos, fig: Object.fromEntries(g.alumnos.filter(a => tiene(g.fig, a)).map(a => [a, g.fig[a]])),
    lug: Object.fromEntries(g.alumnos.filter(a => tiene(g.lug, a)).map(a => [a, g.lug[a]])),
    hoy: tiene(h, yo) ? [yo] : [], van: g.alumnos.filter(a => tiene(h, a)).length, fechas: g.fechas || {}, alta: tiene(g.alta, yo) ? g.alta[yo] : '',
    clases: g.clases.map(c => ({ fecha: c.fecha, m: mayoria(g, c), n: tiene(c.n, yo) ? { [yo]: c.n[yo] } : {} })),
    acts: g.acts.map(a => ({ nombre: a.nombre, hechos: a.hechos.includes(yo) ? [yo] : [] }))
  };
}
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
    if (!L.esJson(req) || JSON.stringify(req.body).length > 4000) return res.status(400).json({ error: 'Solicitud inválida' });
    const b = req.body, busca = async id => { const d = await datos(); for (const [k, g] of Object.entries(d ? d.grupos : {})) if (g.id && L.igual(g.id, id)) return [k, g]; return null; };

    // Número de cuenta: regresa las clases donde ya está y las que puede pedir. Con 400 fallos por red (un salón entero comparte el WiFi) hay que esperar 15 minutos.
    if (typeof b.cu === 'string') {
      if (!/^\d{8}$/.test(b.cu)) return res.status(400).json({ error: 'Son 8 números' });
      const p = 'intentos/c' + L.huella(String(req.headers['x-forwarded-for'] || 'local').split(',')[0].trim()).slice(0, 24) + '.json', r = await L.leer(p), t = Date.now(), v = r && r.datos.hasta > t ? r.datos : { n: 0, hasta: t + 9e5 };
      if (v.n >= 400) return res.status(429).json({ error: 'Demasiados intentos. Espera 15 minutos' });
      const ve = async () => { const d = await datos(), mias = [], otras = []; for (const [k, g] of Object.entries(d ? d.grupos : {})) { if (!g.id) continue; const a = g.alumnos.find(a => tiene(g.datos, a) && g.datos[a].cu === b.cu && tiene(g.tok, a)); if (a) mias.push({ t: g.tok[a], n: k }); else otras.push({ g: g.id, n: k }); } return { mias, otras }; };
      if (t - cuando > 3000) cuando = 0; const x = await ve();
      if (!x.mias.length) await L.escribir(p, { n: v.n + 1, hasta: v.hasta }, r ? r.etag : null).catch(() => {});
      return res.status(200).json(x);
    }
    if (typeof b.g === 'string') {
      if (!/^[0-9a-f]{16}$/.test(b.g)) return res.status(404).json({ error: 'Ese link no existe' });
      let x = await busca(b.g); if (!x) { cuando = 0; x = await busca(b.g); }
      if (!x) return res.status(404).json({ error: 'Ese link no existe' });
      if (!b.registro) return res.status(200).json({ grupo: x[0] });
      const r = b.registro, no = limpio(r.no), ap = limpio(r.ap), co = limpio(r.co).toLowerCase(), cu = limpio(r.cu), f = figura(r.f);
      if (!NOMBRE.test(no) || !NOMBRE.test(ap) || co.length > 80 || !/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(co) || !/^\d{8}$/.test(cu) || !f) return res.status(400).json({ error: 'Revisa tus datos' });
      if ((await L.listar('buzon/' + b.g + '/')).length >= 150) return res.status(429).json({ error: 'Hay muchas solicitudes. Avísale a tu profesor' });
      const t = b.g + L.crypto.randomBytes(24).toString('hex');
      await L.escribir(`buzon/${b.g}/r-${L.huella(t)}.json`, { tipo: 'alta', g: b.g, t, no, ap, co, cu, f, cuando: Date.now() }, null);
      return res.status(200).json({ t, nombre: no + ' ' + ap });
    }

    if (typeof b.t !== 'string' || !/^[0-9a-f]{64}$/.test(b.t)) return res.status(400).json({ error: 'Solicitud inválida' });
    const gid = b.t.slice(0, 16), yo = g => Object.keys(g.tok || {}).find(a => L.igual(g.tok[a], b.t) && g.alumnos.includes(a));
    let x = await busca(gid), a = x && yo(x[1]);
    if (!a) {
      const p = await L.leer(`buzon/${gid}/r-${L.huella(b.t)}.json`);
      cuando = 0; x = await busca(gid); a = x && yo(x[1]);
      if (!a) return p && x ? res.status(200).json({ estado: 'espera', grupo: x[0], nombre: p.datos.no + ' ' + p.datos.ap, f: p.datos.f }) : res.status(401).json({ error: 'Ya no estás en esa clase. Entra otra vez con tu número de cuenta' });
    }
    if (b.f) {
      const f = figura(b.f); if (!f) return res.status(400).json({ error: 'Solicitud inválida' });
      await L.escribir(`buzon/${gid}/f-${L.huella(b.t)}.json`, { tipo: 'figura', g: gid, t: b.t, f, cuando: Date.now() }, '*');
      return res.status(200).json({ ok: true });
    }
    return res.status(200).json(vista(x[0], x[1], a));
  } catch (e) { console.error('alumno', e && e.name, e && e.message); return res.status(500).json({ error: 'No hay conexión con la base' }); }
};
