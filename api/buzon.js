const L = require('./_lib.js');
const RUTA = /^buzon\/[0-9a-f]{16}\/(r|f)-[0-9a-f]{64}\.json$/;
// Solo el profesor: ver y quitar solicitudes de alumnos nuevos y cambios de personaje.
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const a = await L.leer('acceso.json');
    if (!L.dentro(req, a && a.datos)) return res.status(401).json({ error: 'Sin acceso' });
    if (req.method === 'GET') {
      const ps = (await L.listar('buzon/')).filter(p => RUTA.test(p)).slice(0, 200);
      const x = await Promise.all(ps.map(async p => { const d = await L.leer(p).catch(() => null); return d && Object.assign({}, d.datos, { p }); }));
      return res.status(200).json({ buzon: x.filter(Boolean).sort((m, n) => m.cuando - n.cuando) });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
    if (!L.esJson(req) || !Array.isArray(req.body.quitar) || req.body.quitar.length > 200 || !req.body.quitar.every(p => RUTA.test(p))) return res.status(400).json({ error: 'Solicitud inválida' });
    await L.quitar(req.body.quitar);
    return res.status(200).json({ ok: true });
  } catch (e) { console.error('buzon', e && e.name, e && e.message); return res.status(500).json({ error: 'No hay conexión con la base' }); }
};
